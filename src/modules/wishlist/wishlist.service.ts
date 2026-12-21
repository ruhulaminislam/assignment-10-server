import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import '../categories/category.model.js';
import { Listing } from '../listings/listing.model.js';
import { User } from '../users/user.model.js';
import type { IListing } from '../listings/listing.interface.js';
import type {
  WishlistListingItem,
  WishlistResult,
} from './wishlist.interface.js';

const toWishlistItem = (listing: IListing): WishlistListingItem => {
  const category = listing.categoryId as
    | { _id: mongoose.Types.ObjectId; name?: string }
    | mongoose.Types.ObjectId
    | null;
  const categoryName =
    category && typeof category === 'object' && 'name' in category
      ? typeof category.name === 'string'
        ? category.name
        : null
      : null;

  return {
    _id: listing._id.toString(),
    title: listing.title,
    price: listing.price,
    images: listing.images,
    condition: listing.condition,
    location: listing.location,
    status: listing.status,
    category: categoryName,
  };
};

const getWishlist = async (userId: string): Promise<WishlistResult> => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const user = await User.findById(userId).select('wishlist').lean();
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const wishlistIds = (user.wishlist ?? []).map((id) => id.toString());
  if (wishlistIds.length === 0) {
    return { wishlist: [] };
  }

  const objectIds = wishlistIds.map((id) => new mongoose.Types.ObjectId(id));
  const listings = await Listing.find({ _id: { $in: objectIds } })
    .select('title price images condition location status categoryId')
    .populate('categoryId', 'name')
    .lean<IListing[]>();

  const byId = new Map(listings.map((listing) => [listing._id.toString(), listing]));

  // Preserve the stored wishlist order; listings that no longer exist are omitted.
  const wishlist = wishlistIds
    .map((id) => byId.get(id))
    .filter((listing): listing is IListing => Boolean(listing))
    .map(toWishlistItem);

  return { wishlist };
};

const addToWishlist = async (
  userId: string,
  listingId: string,
): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const listing = await Listing.findById(listingId).select('_id').lean();
  if (!listing) {
    throw new AppError(404, 'Listing not found');
  }

  const user = await User.findById(userId).select('wishlist').lean();
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const alreadyWishlisted = (user.wishlist ?? []).some(
    (id) => id.toString() === listingId,
  );
  if (alreadyWishlisted) {
    throw new AppError(409, 'Listing already in wishlist');
  }

  await User.updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $addToSet: { wishlist: new mongoose.Types.ObjectId(listingId) } },
  );
};

const removeFromWishlist = async (
  userId: string,
  listingId: string,
): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(listingId)) {
    throw new AppError(400, 'Invalid listing ID');
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(401, 'Invalid authenticated user ID');
  }

  const user = await User.findById(userId).select('wishlist').lean();
  if (!user) {
    throw new AppError(404, 'User not found');
  }

  const isWishlisted = (user.wishlist ?? []).some(
    (id) => id.toString() === listingId,
  );
  if (!isWishlisted) {
    throw new AppError(404, 'Listing is not in the wishlist');
  }

  await User.updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $pull: { wishlist: new mongoose.Types.ObjectId(listingId) } },
  );
};

export const wishlistService = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
