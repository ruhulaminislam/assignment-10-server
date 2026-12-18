import { Router } from 'express';
import { TestRoutes } from '../modules/test/test.routes.js';
import { ListingRoutes } from '../modules/listings/listing.routes.js';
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
];
moduleRoutes.forEach((route) => {
    router.use(route.path, route.route);
});
export default router;
