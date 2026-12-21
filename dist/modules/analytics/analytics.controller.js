import catchAsync from '../../utils/catchAsync.js';
import { analyticsService } from './analytics.service.js';
const getUserDashboardOverview = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
    }
    const overview = await analyticsService.getUserDashboardOverview(userId);
    res.status(200).json({
        success: true,
        data: overview,
    });
});
const getSellerDashboardOverview = catchAsync(async (req, res) => {
    const sellerId = req.user?.id;
    if (!sellerId) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
    }
    const overview = await analyticsService.getSellerDashboardOverview(sellerId);
    res.status(200).json({
        success: true,
        data: overview,
    });
});
const getAdminDashboardOverview = catchAsync(async (_req, res) => {
    const overview = await analyticsService.getAdminDashboardOverview();
    res.status(200).json({
        success: true,
        data: overview,
    });
});
export const AnalyticsController = {
    getUserDashboardOverview,
    getSellerDashboardOverview,
    getAdminDashboardOverview,
};
