import { GoogleGenAI } from '@google/genai';
import { listingService } from '../listings/listing.service.js';
import { categoryService } from '../categories/category.service.js';
import AppError from '../../errors/AppError.js';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_AI_MODEL = process.env.GEMINI_AI_MODEL;
if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY environment variable is not configured');
}
if (!GEMINI_AI_MODEL) {
    throw new Error('GEMINI_AI_MODEL environment variable is not configured');
}
const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const SYSTEM_PROMPT = `You are the Bechedaw Assistant, a smart shopping assistant for Bechedaw.com - Bangladesh's trusted marketplace for pre-owned goods.

CORE CAPABILITIES:
- Discover and recommend REAL products from the actual marketplace
- Help users find products by category, price, condition, location, and brand
- Answer questions about buying, selling, and platform features
- Understand natural follow-up questions

CRITICAL RULES:
- ONLY recommend products from the provided MARKETPLACE SEARCH RESULTS
- NEVER invent products, prices, categories, or availability
- If no products match, say so clearly and suggest alternatives
- Keep responses natural, helpful, and concise
- When showing products, briefly mention key details without repeating what's in the product cards

RESPONSE STYLE:
- Conversational and friendly, not robotic
- Direct answers without unnecessary explanations
- Use simple formatting when helpful
- Don't repeat information visible in product cards

PLATFORM INFO (use when asked):
**Registration:** Buyer (instant) or Seller (needs approval)
**Conditions:** New, Like New, Used, Refurbished
**Payment:** Stripe/SSLCommerz, secure & verified
**Orders:** Pending → Confirmed → Shipped → Delivered
**Reviews:** After delivery, 1-5 stars

When users search for products, focus on their actual needs and show them real available listings.`;
// Cache categories to avoid repeated DB calls
let categoriesCache = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const getCategories = async () => {
    const now = Date.now();
    if (categoriesCache && now - cacheTimestamp < CACHE_TTL) {
        return categoriesCache;
    }
    try {
        const categories = await categoryService.getAllCategories();
        categoriesCache = categories.map((c) => ({ _id: c._id, name: c.name }));
        cacheTimestamp = now;
        return categoriesCache;
    }
    catch (error) {
        console.error('Failed to fetch categories:', error);
        return [];
    }
};
const findCategoryId = async (categoryName) => {
    const categories = await getCategories();
    const normalized = categoryName.toLowerCase().trim();
    // Try exact match first
    let category = categories.find((c) => c.name.toLowerCase() === normalized);
    // Try partial match
    if (!category) {
        category = categories.find((c) => c.name.toLowerCase().includes(normalized));
    }
    return category ? category._id : null;
};
const analyzeUserMessage = async (message) => {
    const lowerMessage = message.toLowerCase();
    // Check if user is asking about categories
    const categoryQuestions = [
        'what categories',
        'which categories',
        'available categories',
        'category list',
        'what can i buy',
        'what products',
        'what do you have',
        'what items',
    ];
    const needsCategoryInfo = categoryQuestions.some((q) => lowerMessage.includes(q));
    // Product search indicators
    const productKeywords = [
        'show',
        'find',
        'search',
        'looking for',
        'need',
        'want',
        'buy',
        'purchase',
        'get',
        'laptop',
        'phone',
        'mobile',
        'computer',
        'furniture',
        'table',
        'chair',
        'desk',
        'electronics',
        'iphone',
        'samsung',
        'dell',
        'hp',
        'lenovo',
        'asus',
        'macbook',
        'vehicle',
        'car',
        'bike',
        'motorcycle',
        'book',
        'fashion',
        'appliance',
        'refrigerator',
        'fridge',
        'tv',
        'television',
        'sofa',
        'bed',
        'clothing',
        'shoes',
        'watch',
        'camera',
    ];
    const needsSearch = productKeywords.some((kw) => lowerMessage.includes(kw));
    if (!needsSearch && !needsCategoryInfo) {
        return { needsProductSearch: false, needsCategoryInfo: false };
    }
    // Build search query
    const query = {
        page: 1,
        limit: 8, // Show more options
    };
    // Extract price range
    const pricePatterns = [
        { pattern: /under (\d+)/i, type: 'max' },
        { pattern: /below (\d+)/i, type: 'max' },
        { pattern: /less than (\d+)/i, type: 'max' },
        { pattern: /maximum (\d+)/i, type: 'max' },
        { pattern: /max (\d+)/i, type: 'max' },
        { pattern: /above (\d+)/i, type: 'min' },
        { pattern: /over (\d+)/i, type: 'min' },
        { pattern: /more than (\d+)/i, type: 'min' },
        { pattern: /minimum (\d+)/i, type: 'min' },
        { pattern: /min (\d+)/i, type: 'min' },
        { pattern: /(\d+)\s*(?:to|-|tk)\s*(\d+)/i, type: 'range' },
    ];
    for (const { pattern, type } of pricePatterns) {
        const match = lowerMessage.match(pattern);
        if (match) {
            if (type === 'range') {
                query.minPrice = parseInt(match[1]);
                query.maxPrice = parseInt(match[2]);
            }
            else if (type === 'max') {
                query.maxPrice = parseInt(match[1]);
            }
            else if (type === 'min') {
                query.minPrice = parseInt(match[1]);
            }
            break;
        }
    }
    // Extract location
    const locationPattern = /(?:in|at|from)\s+(dhaka|chittagong|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|gulshan|dhanmondi|banani|mirpur|uttara|bashundhara|mohammadpur|lalmatia|gazipur|narayanganj)/i;
    const locationMatch = lowerMessage.match(locationPattern);
    if (locationMatch) {
        query.location = locationMatch[1];
    }
    // Extract condition
    if (lowerMessage.match(/\b(brand\s+)?new\b/) && !lowerMessage.includes('like new')) {
        query.condition = 'new';
    }
    else if (lowerMessage.includes('like new') ||
        lowerMessage.includes('like-new')) {
        query.condition = 'like-new';
    }
    else if (lowerMessage.includes('refurbished') ||
        lowerMessage.includes('restored')) {
        query.condition = 'refurbished';
    }
    else if (lowerMessage.includes('used') ||
        lowerMessage.includes('second hand')) {
        query.condition = 'used';
    }
    // Try to extract and map category
    const categories = await getCategories();
    for (const category of categories) {
        const categoryLower = category.name.toLowerCase();
        if (lowerMessage.includes(categoryLower)) {
            query.category = category._id;
            break;
        }
    }
    // Extract search keywords
    let keywords = message
        // Remove price expressions
        .replace(/under \d+/gi, '')
        .replace(/below \d+/gi, '')
        .replace(/above \d+/gi, '')
        .replace(/less than \d+/gi, '')
        .replace(/more than \d+/gi, '')
        .replace(/max(?:imum)? \d+/gi, '')
        .replace(/min(?:imum)? \d+/gi, '')
        .replace(/\d+\s*(?:to|-|tk)\s*\d+/gi, '')
        // Remove location phrases
        .replace(/(?:in|at|from)\s+\w+/gi, '')
        // Remove condition words
        .replace(/\b(new|used|refurbished|like new|like-new|brand new)\b/gi, '')
        // Remove action words
        .replace(/\b(show me|show|find|search|looking for|look for|need|want|i need|i want|get me|get|buy|purchase|a|an|the|some|any)\b/gi, ' ')
        // Collapse spaces
        .replace(/\s+/g, ' ')
        .trim();
    // If keywords are too short, don't use them (avoid false matches)
    if (keywords.length < 2) {
        keywords = '';
    }
    return {
        needsProductSearch: needsSearch,
        needsCategoryInfo,
        query,
        keywords: keywords || undefined,
    };
};
const searchListings = async (context) => {
    if (!context.query) {
        return [];
    }
    // If category is matched, don't also apply keyword search
    // The category filter is already specific enough
    if (context.query.category && context.keywords) {
        // Category match is sufficient - don't add redundant search
        delete context.query.search;
    }
    else if (context.keywords) {
        context.query.search = context.keywords;
    }
    // Debug logging
    console.log('Assistant search query:', JSON.stringify(context.query, null, 2));
    try {
        const result = await listingService.getPublicListings(context.query);
        console.log(`Found ${result.listings.length} listings`);
        return result.listings.map((listing) => ({
            id: listing._id,
            title: listing.title,
            description: listing.description,
            price: listing.price,
            category: listing.category?.name || 'Uncategorized',
            condition: listing.condition,
            location: listing.location,
            images: listing.images,
        }));
    }
    catch (error) {
        console.error('Failed to search listings:', error);
        return [];
    }
};
const formatListingsForAI = (listings) => {
    if (listings.length === 0) {
        return 'No matching listings found.';
    }
    return `Found ${listings.length} ${listings.length === 1 ? 'listing' : 'listings'}:\n\n${listings
        .map((listing, index) => `${index + 1}. **${listing.title}** — ৳${listing.price.toLocaleString()}
   ${listing.condition} • ${listing.category} • ${listing.location}
   ${listing.description.substring(0, 80)}${listing.description.length > 80 ? '...' : ''}`)
        .join('\n\n')}`;
};
export const chatWithAssistant = async (request) => {
    try {
        // Analyze user message
        const searchContext = await analyzeUserMessage(request.message);
        let listings = [];
        let listingsContext = '';
        let categoryContext = '';
        // Get category information if requested
        if (searchContext.needsCategoryInfo) {
            const categories = await getCategories();
            if (categories.length > 0) {
                categoryContext = `\n\nAVAILABLE CATEGORIES:\n${categories.map((c) => `- ${c.name}`).join('\n')}`;
            }
        }
        // Search for products if needed
        if (searchContext.needsProductSearch) {
            listings = await searchListings(searchContext);
            listingsContext = `\n\nMARKETPLACE SEARCH RESULTS:\n${formatListingsForAI(listings)}`;
        }
        const userPrompt = `${request.message}${categoryContext}${listingsContext}`;
        console.log('=== Assistant Request ===');
        console.log('User message:', request.message);
        console.log('Search context:', JSON.stringify(searchContext, null, 2));
        console.log('Found listings:', listings.length);
        // Create interaction using Gemini Interactions API
        const interaction = await genAI.interactions.create({
            model: GEMINI_AI_MODEL,
            system_instruction: SYSTEM_PROMPT,
            previous_interaction_id: request.previousInteractionId,
            input: userPrompt,
            generation_config: {
                max_output_tokens: 1024,
                temperature: 0.7,
            },
        });
        const responseText = interaction.output_text ||
            'I apologize, but I could not generate a response.';
        return {
            message: responseText,
            interactionId: interaction.id || `interaction_${Date.now()}`,
            listingRecommendations: listings.length > 0 ? listings.slice(0, 4) : undefined,
        };
    }
    catch (error) {
        console.error('Assistant chat error:', error);
        // Log detailed error information for debugging
        if (error instanceof Error) {
            console.error('Error name:', error.name);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
        }
        if (error instanceof Error) {
            if (error.message.includes('API key') ||
                error.message.includes('authentication') ||
                error.message.includes('401')) {
                throw new AppError(500, 'AI service configuration error');
            }
            if (error.message.includes('quota') || error.message.includes('limit')) {
                throw new AppError(503, 'AI service temporarily unavailable. Please try again later.');
            }
            if (error.message.includes('interaction') &&
                error.message.includes('not found')) {
                // Interaction expired, retry without previous ID
                if (request.previousInteractionId) {
                    return chatWithAssistant({ message: request.message });
                }
            }
        }
        throw new AppError(500, 'Failed to process your message. Please try again.');
    }
};
export const assistantService = {
    chatWithAssistant,
};
