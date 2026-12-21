export interface WishlistListingItem {
  _id: string;
  title: string;
  price: number;
  images: string[];
  condition: string;
  location: string;
  status: string;
  category: string | null;
}

export interface WishlistResult {
  wishlist: WishlistListingItem[];
}
