import mongoose from 'mongoose';
import AppError from '../../errors/AppError.js';
import { Order } from '../orders/order.model.js';
import { Review } from '../reviews/review.model.js';
import { User } from '../users/user.model.js';
import { Listing } from '../listings/listing.model.js';
import { SellerApplication } from '../seller-applications/sellerApplication.model.js';
const getUserDashboardOverview = async (userId) => {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError(401, 'Invalid authenticated user ID');
    }
    const userObjectId = new mongoose.Types.ObjectId(userId);
    // Get total orders placed, completed orders, and total amount spent
    const orderStats = await Order.aggregate([
        {
            $match: {
                buyerId: userObjectId,
            },
        },
        {
            $group: {
                _id: null,
                totalOrdersPlaced: { $sum: 1 },
                completedOrdersCount: {
                    $sum: {
                        $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0],
                    },
                },
                totalAmountSpent: {
                    $sum: {
                        $cond: [
                            { $eq: ['$paymentStatus', 'paid'] },
                            '$amount',
                            0,
                        ],
                    },
                },
            },
        },
    ]);
    const totalOrdersPlaced = orderStats[0]?.totalOrdersPlaced ?? 0;
    const completedOrdersCount = orderStats[0]?.completedOrdersCount ?? 0;
    const totalAmountSpent = orderStats[0]?.totalAmountSpent ?? 0;
    // Order status distribution across all buyer orders
    const statusDistributionRaw = await Order.aggregate([
        {
            $match: {
                buyerId: userObjectId,
            },
        },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 },
            },
        },
        {
            $project: {
                _id: 0,
                status: '$_id',
                count: 1,
            },
        },
        {
            $sort: { count: -1, status: 1 },
        },
    ]);
    const orderStatusDistribution = statusDistributionRaw.map((entry) => ({
        status: String(entry.status),
        count: Number(entry.count),
    }));
    // Monthly spending trend based on paid orders
    const monthlySpendingRaw = await Order.aggregate([
        {
            $match: {
                buyerId: userObjectId,
                paymentStatus: 'paid',
            },
        },
        {
            $group: {
                _id: {
                    $dateToString: {
                        format: '%Y-%m',
                        date: '$createdAt',
                    },
                },
                amount: { $sum: '$amount' },
                orders: { $sum: 1 },
            },
        },
        {
            $project: {
                _id: 0,
                month: '$_id',
                amount: 1,
                orders: 1,
            },
        },
        {
            $sort: { month: 1 },
        },
    ]);
    const monthlySpendingTrend = monthlySpendingRaw.map((entry) => ({
        month: String(entry.month),
        amount: Number(entry.amount),
        orders: Number(entry.orders),
    }));
    // Get wishlist count directly from user document
    const user = await User.findById(userObjectId).select('wishlist').lean();
    const wishlistCount = user?.wishlist?.length ?? 0;
    // Get recent orders (limit 5, sorted by newest first)
    const recentOrdersRaw = await Order.aggregate([
        {
            $match: {
                buyerId: userObjectId,
            },
        },
        {
            $lookup: {
                from: 'listings',
                localField: 'listingId',
                foreignField: '_id',
                as: 'listingData',
            },
        },
        {
            $unwind: {
                path: '$listingData',
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $project: {
                _id: 1,
                listingTitle: { $ifNull: ['$listingData.title', 'Listing not found'] },
                amount: 1,
                status: 1,
                paymentStatus: 1,
                createdAt: 1,
            },
        },
        {
            $sort: { createdAt: -1 },
        },
        {
            $limit: 5,
        },
    ]);
    const recentOrders = recentOrdersRaw.map((order) => ({
        _id: order._id.toString(),
        listingTitle: order.listingTitle,
        amount: order.amount,
        status: order.status,
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt instanceof Date
            ? order.createdAt.toISOString()
            : new Date(order.createdAt).toISOString(),
    }));
    // Get recent reviews submitted by the user (limit 5, sorted by newest first)
    const recentReviewsRaw = await Review.aggregate([
        {
            $match: {
                reviewerId: userObjectId,
            },
        },
        {
            $lookup: {
                from: 'listings',
                localField: 'listingId',
                foreignField: '_id',
                as: 'listingData',
            },
        },
        {
            $unwind: {
                path: '$listingData',
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $project: {
                _id: 1,
                rating: 1,
                comment: 1,
                listingTitle: { $ifNull: ['$listingData.title', 'Listing not found'] },
                createdAt: 1,
            },
        },
        {
            $sort: { createdAt: -1 },
        },
        {
            $limit: 5,
        },
    ]);
    const recentReviews = recentReviewsRaw.map((review) => ({
        _id: review._id.toString(),
        rating: review.rating,
        comment: review.comment,
        listingTitle: review.listingTitle,
        createdAt: review.createdAt instanceof Date
            ? review.createdAt.toISOString()
            : new Date(review.createdAt).toISOString(),
    }));
    return {
        totalOrdersPlaced,
        totalAmountSpent,
        wishlistCount,
        completedOrdersCount,
        orderStatusDistribution,
        monthlySpendingTrend,
        recentOrders,
        recentReviews,
    };
};
const SELLER_RECENT_ORDERS_LIMIT = 5;
const getSellerDashboardOverview = async (sellerId) => {
    if (!mongoose.Types.ObjectId.isValid(sellerId)) {
        throw new AppError(401, 'Invalid authenticated user ID');
    }
    const sellerObjectId = new mongoose.Types.ObjectId(sellerId);
    const [listingStatsRaw, orderStatsRaw, monthlyRevenueRaw, recentOrdersRaw,] = await Promise.all([
        // Total listings by status (active includes both 'active' and 'approved' per marketplace visibility rules)
        Listing.aggregate([
            {
                $match: {
                    sellerId: sellerObjectId,
                },
            },
            {
                $group: {
                    _id: null,
                    active: {
                        $sum: {
                            $cond: [{ $in: ['$status', ['active', 'approved']] }, 1, 0],
                        },
                    },
                    pending: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'pending'] }, 1, 0],
                        },
                    },
                    sold: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'sold'] }, 1, 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    active: 1,
                    pending: 1,
                    sold: 1,
                },
            },
        ]),
        // Total orders received, total revenue (paid orders only), and pending shipments (status === 'confirmed')
        Order.aggregate([
            {
                $match: {
                    sellerId: sellerObjectId,
                },
            },
            {
                $group: {
                    _id: null,
                    totalOrdersReceived: { $sum: 1 },
                    totalRevenue: {
                        $sum: {
                            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
                        },
                    },
                    pendingShipments: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalOrdersReceived: 1,
                    totalRevenue: 1,
                    pendingShipments: 1,
                },
            },
        ]),
        // Monthly revenue trend based on paid orders for this seller
        Order.aggregate([
            {
                $match: {
                    sellerId: sellerObjectId,
                    paymentStatus: 'paid',
                },
            },
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m',
                            date: '$createdAt',
                        },
                    },
                    revenue: { $sum: '$amount' },
                    orders: { $sum: 1 },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id',
                    revenue: 1,
                    orders: 1,
                },
            },
            {
                $sort: { month: 1 },
            },
        ]),
        // Recent orders received by this seller (newest first, limited to 5)
        Order.aggregate([
            {
                $match: {
                    sellerId: sellerObjectId,
                },
            },
            {
                $sort: { createdAt: -1 },
            },
            {
                $limit: SELLER_RECENT_ORDERS_LIMIT,
            },
            {
                $project: {
                    _id: 1,
                    listingId: 1,
                    amount: 1,
                    status: 1,
                    createdAt: 1,
                },
            },
        ]),
    ]);
    const totalListings = {
        active: listingStatsRaw[0]?.active ?? 0,
        pending: listingStatsRaw[0]?.pending ?? 0,
        sold: listingStatsRaw[0]?.sold ?? 0,
    };
    const totalOrdersReceived = orderStatsRaw[0]?.totalOrdersReceived ?? 0;
    const totalRevenue = orderStatsRaw[0]?.totalRevenue ?? 0;
    const pendingShipments = orderStatsRaw[0]?.pendingShipments ?? 0;
    const monthlyRevenueTrend = monthlyRevenueRaw.map((entry) => ({
        month: String(entry.month),
        revenue: Number(entry.revenue),
        orders: Number(entry.orders),
    }));
    const recentOrders = recentOrdersRaw.map((order) => ({
        _id: order._id.toString(),
        listingId: order.listingId.toString(),
        amount: order.amount,
        status: order.status,
        createdAt: order.createdAt instanceof Date
            ? order.createdAt.toISOString()
            : new Date(order.createdAt).toISOString(),
    }));
    return {
        totalListings,
        totalOrdersReceived,
        totalRevenue,
        pendingShipments,
        monthlyRevenueTrend,
        recentOrders,
    };
};
const ADMIN_POPULAR_CATEGORIES_LIMIT = 10;
const getAdminDashboardOverview = async () => {
    const [userStatsRaw, listingStatsRaw, orderStatsRaw, monthlyListingRaw, monthlyOrderRaw, popularCategoriesRaw, pendingApplicationRaw, monthlyApplicationRaw,] = await Promise.all([
        // Total users (role === 'user') and total sellers by sellerStatus
        User.aggregate([
            {
                $group: {
                    _id: null,
                    totalUsers: {
                        $sum: {
                            $cond: [{ $eq: ['$role', 'user'] }, 1, 0],
                        },
                    },
                    pendingSellers: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$role', 'seller'] },
                                        { $eq: ['$sellerStatus', 'pending'] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    approvedSellers: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$role', 'seller'] },
                                        { $eq: ['$sellerStatus', 'approved'] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                    rejectedSellers: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ['$role', 'seller'] },
                                        { $eq: ['$sellerStatus', 'rejected'] },
                                    ],
                                },
                                1,
                                0,
                            ],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalUsers: 1,
                    pendingSellers: 1,
                    approvedSellers: 1,
                    rejectedSellers: 1,
                },
            },
        ]),
        // Total listings by status (active includes 'active' and 'approved')
        Listing.aggregate([
            {
                $group: {
                    _id: null,
                    active: {
                        $sum: {
                            $cond: [{ $in: ['$status', ['active', 'approved']] }, 1, 0],
                        },
                    },
                    pending: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'pending'] }, 1, 0],
                        },
                    },
                    sold: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'sold'] }, 1, 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    active: 1,
                    pending: 1,
                    sold: 1,
                },
            },
        ]),
        // Total orders and total platform revenue (paid orders only)
        Order.aggregate([
            {
                $group: {
                    _id: null,
                    totalOrders: { $sum: 1 },
                    totalRevenue: {
                        $sum: {
                            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalOrders: 1,
                    totalRevenue: 1,
                },
            },
        ]),
        // Monthly listing creation trend
        Listing.aggregate([
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m',
                            date: '$createdAt',
                        },
                    },
                    count: { $sum: 1 },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id',
                    count: 1,
                },
            },
            {
                $sort: { month: 1 },
            },
        ]),
        // Monthly order trend (total order count and paid revenue per month)
        Order.aggregate([
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m',
                            date: '$createdAt',
                        },
                    },
                    count: { $sum: 1 },
                    revenue: {
                        $sum: {
                            $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id',
                    count: 1,
                    revenue: 1,
                },
            },
            {
                $sort: { month: 1 },
            },
        ]),
        // Popular categories ranked by listing count
        Listing.aggregate([
            {
                $group: {
                    _id: '$categoryId',
                    listingCount: { $sum: 1 },
                },
            },
            {
                $lookup: {
                    from: 'categories',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'categoryData',
                },
            },
            {
                $unwind: {
                    path: '$categoryData',
                    preserveNullAndEmptyArrays: true,
                },
            },
            {
                $project: {
                    _id: 0,
                    category: { $ifNull: ['$categoryData.name', 'Uncategorized'] },
                    listingCount: 1,
                },
            },
            {
                $sort: { listingCount: -1, category: 1 },
            },
            {
                $limit: ADMIN_POPULAR_CATEGORIES_LIMIT,
            },
        ]),
        // Pending seller application count
        SellerApplication.aggregate([
            {
                $match: {
                    status: 'pending',
                },
            },
            {
                $group: {
                    _id: null,
                    pendingApplicationCount: { $sum: 1 },
                },
            },
            {
                $project: {
                    _id: 0,
                    pendingApplicationCount: 1,
                },
            },
        ]),
        // Monthly seller application trend (submitted, approved, rejected)
        SellerApplication.aggregate([
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m',
                            date: '$createdAt',
                        },
                    },
                    submitted: { $sum: 1 },
                    approved: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'approved'] }, 1, 0],
                        },
                    },
                    rejected: {
                        $sum: {
                            $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id',
                    submitted: 1,
                    approved: 1,
                    rejected: 1,
                },
            },
            {
                $sort: { month: 1 },
            },
        ]),
    ]);
    const totalUsers = userStatsRaw[0]?.totalUsers ?? 0;
    const totalSellers = {
        pending: userStatsRaw[0]?.pendingSellers ?? 0,
        approved: userStatsRaw[0]?.approvedSellers ?? 0,
        rejected: userStatsRaw[0]?.rejectedSellers ?? 0,
    };
    const totalListings = {
        active: listingStatsRaw[0]?.active ?? 0,
        pending: listingStatsRaw[0]?.pending ?? 0,
        sold: listingStatsRaw[0]?.sold ?? 0,
    };
    const totalOrders = orderStatsRaw[0]?.totalOrders ?? 0;
    const totalRevenue = orderStatsRaw[0]?.totalRevenue ?? 0;
    const monthlyListingTrend = monthlyListingRaw.map((entry) => ({
        month: String(entry.month),
        count: Number(entry.count),
    }));
    const monthlyOrderTrend = monthlyOrderRaw.map((entry) => ({
        month: String(entry.month),
        count: Number(entry.count),
        revenue: Number(entry.revenue),
    }));
    const popularCategories = popularCategoriesRaw.map((entry) => ({
        category: String(entry.category),
        listingCount: Number(entry.listingCount),
    }));
    const pendingApplicationCount = pendingApplicationRaw[0]?.pendingApplicationCount ?? 0;
    const monthlyApplicationTrend = monthlyApplicationRaw.map((entry) => ({
        month: String(entry.month),
        submitted: Number(entry.submitted),
        approved: Number(entry.approved),
        rejected: Number(entry.rejected),
    }));
    return {
        totalUsers,
        totalSellers,
        totalListings,
        totalOrders,
        totalRevenue,
        monthlyListingTrend,
        monthlyOrderTrend,
        popularCategories,
        pendingApplicationCount,
        monthlyApplicationTrend,
    };
};
export const analyticsService = {
    getUserDashboardOverview,
    getSellerDashboardOverview,
    getAdminDashboardOverview,
};
