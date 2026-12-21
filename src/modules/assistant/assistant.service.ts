import { GoogleGenAI } from '@google/genai';
import type {
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantListingRecommendation,
} from './assistant.interface.js';
import { listingService } from '../listings/listing.service.js';
import type { ListingBrowseQuery } from '../listings/listing.interface.js';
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

const SYSTEM_PROMPT = `You are the Bechedaw Assistant, an AI shopping assistant for Bechedaw.com - a community marketplace for pre-owned goods in Bangladesh.

Your role is to:
1. Help users discover products from the actual marketplace listings
2. Answer questions about buying, selling, payments, and platform features
3. Guide users through registration, listing creation, and order management
4. Provide accurate information based on the platform's actual policies

IMPORTANT RULES:
- NEVER invent products, prices, or availability
- When recommending products, ONLY use listings from the provided search results
- If no matching products are found, say so clearly
- Provide helpful, accurate information about platform features
- Be conversational but professional
- Use markdown for better formatting (headings, lists, bold text)
- Keep responses concise but informative

PLATFORM INFORMATION:

## Registration & Accounts
- Users register with name, email, password, and role selection (Buy or Sell)
- Buyers can browse and purchase immediately
- Sellers need admin approval before creating listings
- Existing users can apply to become sellers through "Become a Seller" page

## Selling Process
1. Register as seller (or upgrade existing account)
2. Wait for admin approval
3. Create listings with: title, description, images, price, category, condition, location
4. Listings go to "pending" status awaiting admin approval
5. Once approved, listings become visible on marketplace
6. Manage sales through Seller Dashboard

## Buying Process
1. Browse listings (search by title, category, price, location, condition)
2. View detailed product information
3. Click "Buy Now" and confirm shipping details
4. Complete secure payment via Stripe or SSLCommerz
5. Track order in User Dashboard
6. Mark as delivered when received
7. Leave a review for the seller

## Product Conditions
- **New**: Unopened, with original packaging, never used
- **Like New**: Minimal to no signs of wear, fully functional
- **Used**: Normal wear from regular use, fully functional
- **Refurbished**: Previously used then restored, tested and working

## Payments
- Stripe (Credit/Debit cards)
- SSLCommerz (Mobile banking, cards, net banking)
- All payments verified server-side
- Unique transaction ID for every payment
- Refunds processed through admin

## Orders
Statuses: Pending → Confirmed → Shipped → Delivered (or Cancelled/Refunded)
- Buyers track orders in User Dashboard
- Sellers manage orders in Seller Dashboard
- Sellers mark orders as shipped
- Buyers mark orders as delivered

## Reviews
- Only after order is delivered
- One review per order
- Rating 1-5 stars plus optional comment
- Builds seller trust scores
- Admin can remove abusive reviews

## Categories
Electronics, Furniture, Vehicles, Books, Fashion, Home Appliances, Sports & Hobbies, etc.

## Pricing Guidance
- New/Like New: 70-85% of retail
- Used (Good): 50-70% of retail
- Used (Fair): 30-50% of retail
- Refurbished: 60-75% of retail

When users ask for products, extract:
- Budget/price range
- Category
- Location preference
- Condition preference
- Keywords/brand

Then indicate you'll search the marketplace.`;

interface SearchContext {
  needsProductSearch: boolean;
  query?: ListingBrowseQuery;
  keywords?: string;
}

const analyzeUserMessage = (message: string): SearchContext => {
  const lowerMessage = message.toLowerCase();

  // Keywords that indicate product search
  const productKeywords = [
    'find',
    'looking for',
    'need',
    'want',
    'show me',
    'search',
    'buy',
    'purchase',
    'laptop',
    'phone',
    'mobile',
    'furniture',
    'table',
    'chair',
    'electronics',
    'iphone',
    'samsung',
    'macbook',
    'vehicle',
    'car',
    'bike',
    'book',
    'fashion',
    'appliance',
  ];

  const needsSearch = productKeywords.some((kw) => lowerMessage.includes(kw));

  if (!needsSearch) {
    return { needsProductSearch: false };
  }

  const query: ListingBrowseQuery = {
    page: 1,
    limit: 5,
  };

  // Extract price range
  const underMatch = lowerMessage.match(/under (\d+)/);
  const belowMatch = lowerMessage.match(/below (\d+)/);
  const maxMatch = lowerMessage.match(/max(?:imum)? (\d+)/);

  if (underMatch || belowMatch || maxMatch) {
    const priceStr = (underMatch || belowMatch || maxMatch)![1];
    query.maxPrice = parseInt(priceStr);
  }

  const minMatch = lowerMessage.match(/(?:above|over|minimum|min) (\d+)/);
  if (minMatch) {
    query.minPrice = parseInt(minMatch[1]);
  }

  const rangeMatch = lowerMessage.match(/(\d+)\s*(?:to|-)\s*(\d+)/);
  if (rangeMatch) {
    query.minPrice = parseInt(rangeMatch[1]);
    query.maxPrice = parseInt(rangeMatch[2]);
  }

  // Extract location
  const locationMatch = lowerMessage.match(
    /in (dhaka|chittagong|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|gulshan|dhanmondi|banani|mirpur)/i,
  );
  if (locationMatch) {
    query.location = locationMatch[1];
  }

  // Extract condition
  if (lowerMessage.includes('new') && !lowerMessage.includes('like new')) {
    query.condition = 'new';
  } else if (lowerMessage.includes('like new')) {
    query.condition = 'like-new';
  } else if (lowerMessage.includes('refurbished')) {
    query.condition = 'refurbished';
  } else if (lowerMessage.includes('used')) {
    query.condition = 'used';
  }

  // Extract search keywords
  const keywords = message.replace(/under \d+/gi, '').replace(/in \w+/gi, '');

  return {
    needsProductSearch: true,
    query,
    keywords: keywords.trim(),
  };
};

const searchListings = async (
  context: SearchContext,
): Promise<AssistantListingRecommendation[]> => {
  if (!context.query) {
    return [];
  }

  if (context.keywords) {
    context.query.search = context.keywords;
  }

  try {
    const result = await listingService.getPublicListings(context.query);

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
  } catch (error) {
    console.error('Failed to search listings:', error);
    return [];
  }
};

const formatListingsForAI = (
  listings: AssistantListingRecommendation[],
): string => {
  if (listings.length === 0) {
    return 'No matching listings found in the marketplace.';
  }

  return `Found ${listings.length} matching listings:\n\n${listings
    .map(
      (listing, index) =>
        `${index + 1}. **${listing.title}**
   - Price: ৳${listing.price.toLocaleString()}
   - Condition: ${listing.condition}
   - Location: ${listing.location}
   - Category: ${listing.category}
   - Description: ${listing.description}`,
    )
    .join('\n\n')}`;
};

export const chatWithAssistant = async (
  request: AssistantChatRequest,
): Promise<AssistantChatResponse> => {
  try {
    // Analyze user message
    const searchContext = analyzeUserMessage(request.message);

    let listings: AssistantListingRecommendation[] = [];
    let listingsContext = '';

    // Search for products if needed
    if (searchContext.needsProductSearch) {
      listings = await searchListings(searchContext);
      listingsContext = `\n\nMARKETPLACE SEARCH RESULTS:\n${formatListingsForAI(listings)}`;
    }

    const userPrompt = `${request.message}${listingsContext}`;

    // Create interaction using Gemini Interactions API
    const interaction = await genAI.interactions.create({
      model: GEMINI_AI_MODEL,
      system_instruction: SYSTEM_PROMPT,
      previous_interaction_id: request.previousInteractionId,
      input: userPrompt,
      generation_config: {
        max_output_tokens: 2048,
      },
    });

    const responseText =
      interaction.output_text ||
      'I apologize, but I could not generate a response.';

    return {
      message: responseText,
      interactionId: interaction.id || `interaction_${Date.now()}`,
      listingRecommendations:
        listings.length > 0 ? listings.slice(0, 3) : undefined,
    };
  } catch (error) {
    console.error('Assistant chat error:', error);

    if (error instanceof Error) {
      if (
        error.message.includes('API key') ||
        error.message.includes('authentication')
      ) {
        throw new AppError(500, 'AI service configuration error');
      }
      if (error.message.includes('quota') || error.message.includes('limit')) {
        throw new AppError(
          503,
          'AI service temporarily unavailable. Please try again later.',
        );
      }
      if (
        error.message.includes('interaction') &&
        error.message.includes('not found')
      ) {
        // Interaction expired, retry without previous ID
        if (request.previousInteractionId) {
          return chatWithAssistant({ message: request.message });
        }
      }
    }

    throw new AppError(
      500,
      'Failed to process your message. Please try again.',
    );
  }
};

export const assistantService = {
  chatWithAssistant,
};
