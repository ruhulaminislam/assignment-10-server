import { Router } from 'express';
import { TestRoutes } from '../modules/test/test.routes.js';
import { ListingRoutes } from '../modules/listings/listing.routes.js';
import { CategoryRoutes } from '../modules/categories/category.routes.js';
import { UserRoutes } from '../modules/users/user.routes.js';
import { SellerApplicationRoutes } from '../modules/seller-applications/sellerApplication.routes.js';
import { OrderRoutes } from '../modules/orders/order.routes.js';
import { PaymentRoutes } from '../modules/payments/payment.routes.js';
import { ReviewRoutes } from '../modules/reviews/review.routes.js';
import { WishlistRoutes } from '../modules/wishlist/wishlist.routes.js';
import { AssistantRoutes } from '../modules/assistant/assistant.routes.js';
import { AnalyticsRoutes } from '../modules/analytics/analytics.routes.js';
import { NotificationRoutes } from '../modules/notifications/notification.routes.js';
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
    {
        path: '/seller-applications',
        route: SellerApplicationRoutes,
    },
    {
        path: '/orders',
        route: OrderRoutes,
    },
    {
        path: '/payments',
        route: PaymentRoutes,
    },
    {
        path: '/reviews',
        route: ReviewRoutes,
    },
    {
        path: '/wishlist',
        route: WishlistRoutes,
    },
    {
        path: '/assistant',
        route: AssistantRoutes,
    },
    {
        path: '/analytics',
        route: AnalyticsRoutes,
    },
    {
        path: '/notifications',
        route: NotificationRoutes,
    },
];
moduleRoutes.forEach((route) => {
    router.use(route.path, route.route);
});
export default router;
