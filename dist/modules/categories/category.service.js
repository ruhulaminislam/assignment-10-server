import { Category } from './category.model.js';
const toPublicCategory = (doc) => ({
    _id: doc._id.toString(),
    name: doc.name,
    description: doc.description,
    image: doc.image,
    isActive: Boolean(doc.isActive),
});
const getActiveCategories = async () => {
    const docs = await Category.find({ isActive: true }).lean();
    return docs.map(toPublicCategory);
};
export const categoryService = {
    getActiveCategories,
};
