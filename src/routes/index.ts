import { Router } from 'express';
import { ItemRoutes } from '../modules/item/item.route.js';

const router = Router();
const moduleRoutes = [
  {
    path: '/items',
    route: ItemRoutes,
  },
];
moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
});
export default router;