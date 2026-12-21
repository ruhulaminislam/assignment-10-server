export interface AssistantChatRequest {
  message: string;
  previousInteractionId?: string;
}

export interface AssistantChatResponse {
  message: string;
  interactionId: string;
  listingRecommendations?: AssistantListingRecommendation[];
}

export interface AssistantListingRecommendation {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  condition: string;
  location: string;
  images: string[];
}
