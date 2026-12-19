import { Router } from 'express';
import { TestRoutes } from '../modules/test/test.routes.js';
import { ListingRoutes } from '../modules/listings/listing.routes.js';
import { CategoryRoutes } from '../modules/categories/category.routes.js';
import { UserRoutes } from '../modules/users/user.routes.js';
const router = Router();
const moduleRoutes = [
    {
        path: '/test',
        route: TestRoutes,
    },
    {
        path: '/listings',
        route: ListingRoutes,
    },
    {
        path: '/categories',
        route: CategoryRoutes,
    },
    {
        path: '/users',
        route: UserRoutes,
    },
];
moduleRoutes.forEach((route) => {
    router.use(route.path, route.route);
});
export default router;
