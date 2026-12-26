import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import { notificationService } from './notification.service.js';
const getMyNotifications = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const result = await notificationService.getMyNotifications(userId);
    res.status(200).json({
        success: true,
        message: 'Notifications retrieved successfully',
        data: result,
    });
});
const markNotificationAsRead = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const notificationId = req.params.id;
    if (typeof notificationId !== 'string' || notificationId.trim() === '') {
        throw new AppError(400, 'Invalid notification ID');
    }
    const notification = await notificationService.markNotificationAsRead(userId, notificationId.trim());
    res.status(200).json({
        success: true,
        message: 'Notification marked as read',
        data: { notification },
    });
});
const markAllNotificationsAsRead = catchAsync(async (req, res) => {
    const userId = req.user?.id;
    if (!userId) {
        throw new AppError(401, 'Authentication required');
    }
    const result = await notificationService.markAllNotificationsAsRead(userId);
    res.status(200).json({
        success: true,
        message: 'All notifications marked as read',
        data: result,
    });
});
export const notificationController = {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
};
