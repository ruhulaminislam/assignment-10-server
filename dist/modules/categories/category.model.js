import mongoose, { Schema } from 'mongoose';
const categorySchema = new Schema({
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });
const Category = mongoose.models.Category ??
    mongoose.model('Category', categorySchema);
export { Category };
