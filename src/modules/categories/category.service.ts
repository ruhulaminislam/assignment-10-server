import { Category } from './category.model.js';
import type { ICategory, PublicCategory } from './category.interface.js';

const toPublicCategory = (doc: ICategory): PublicCategory => ({
  _id: doc._id.toString(),
  name: doc.name,
  description: doc.description,
  image: doc.image,
  isActive: Boolean(doc.isActive),
});

const getActiveCategories = async (): Promise<PublicCategory[]> => {
  const docs = await Category.find({ isActive: true }).lean<ICategory[]>();
  return docs.map(toPublicCategory);
};

export const categoryService = {
  getActiveCategories,
};
