import mongoose, { Schema } from 'mongoose';
const reviewSchema = new Schema({
    orderId: {
        type: Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
        unique: true,
    },
    reviewerId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    sellerId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    listingId: {
        type: Schema.Types.ObjectId,
        ref: 'Listing',
        required: true,
        index: true,
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
    },
    comment: {
        type: String,
        required: true,
        trim: true,
    },
}, {
    timestamps: { createdAt: true, updatedAt: false },
});
const Review = mongoose.models.Review ??
    mongoose.model('Review', reviewSchema);
export { Review };
