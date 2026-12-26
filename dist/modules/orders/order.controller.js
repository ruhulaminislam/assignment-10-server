import AppError from '../../errors/AppError.js';
import catchAsync from '../../utils/catchAsync.js';
import { orderService } from './order.service.js';
function parseShippingAddress(raw) {
    if (!raw || typeof raw !== 'object') {
        throw new AppError(400, 'shippingAddress is required');
    }
    const candidate = raw;
    const line1 = typeof candidate.line1 === 'string' ? candidate.line1.trim() : '';
    const city = typeof candidate.city === 'string' ? candidate.city.trim() : '';
    const country = typeof candidate.country === 'string' ? candidate.country.trim() : '';
    if (!line1 || !city || !country) {
        throw new AppError(400, 'Shipping address requires line1, city, and country');
    }
    return { line1, city, country };
}
function parseOptionalNumber(raw) {
    if (typeof raw !== 'string' || !raw.trim()) {
        return undefined;
    }
    const num = Number(raw);
    return Number.isFinite(num) ? num : undefined;
}
const createOrder = catchAsync(async (req, res) => {
    const buyerId = req.user?.id;
    if (!buyerId) {
        throw new AppError(401, 'Authentication required');
    }
    const body = (req.body ?? {});
    const listingId = typeof body.listingId === 'string' ? body.listingId.trim() : '';
    if (!listingId) {
        throw new AppError(400, 'listingId is required');
    }
    const shippingAddress = parseShippingAddress(body.shippingAddress);
    const order = await orderService.createOrder(buyerId, {
        listingId,
        shippingAddress,
    });
    res.status(201).json({
        success: true,
        message: 'Order created',
        data: order,
    });
});
const getAllOrders = catchAsync(async (req, res) => {
    const result = await orderService.getAllOrders({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string'
            ? req.query.status
            : undefined,
        paymentStatus: typeof req.query.paymentStatus === 'string'
            ? req.query.paymentStatus
            : undefined,
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        page: parseOptionalNumber(req.query.page),
        limit: parseOptionalNumber(req.query.limit),
    });
    res.status(200).json({
        success: true,
        data: result,
    });
});
const getMyOrders = catchAsync(async (req, res) => {
    const buyerId = req.user?.id;
    if (!buyerId) {
        throw new AppError(401, 'Authentication required');
    }
    const result = await orderService.getMyOrders(buyerId, {
        status: typeof req.query.status === 'string'
            ? req.query.status
            : undefined,
        page: parseOptionalNumber(req.query.page),
        limit: parseOptionalNumber(req.query.limit),
    });
    res.status(200).json({
        success: true,
        data: result,
    });
});
const getSellerOrders = catchAsync(async (req, res) => {
    const sellerId = req.user?.id;
    if (!sellerId) {
        throw new AppError(401, 'Authentication required');
    }
    const result = await orderService.getSellerOrders(sellerId, {
        status: typeof req.query.status === 'string'
            ? req.query.status
            : undefined,
        page: parseOptionalNumber(req.query.page),
        limit: parseOptionalNumber(req.query.limit),
    });
    res.status(200).json({
        success: true,
        data: result,
    });
});
const getSellerSales = catchAsync(async (req, res) => {
    const sellerId = req.params.sellerId;
    if (!sellerId || typeof sellerId !== 'string') {
        throw new AppError(400, 'Invalid seller ID');
    }
    const result = await orderService.getSellerSales(sellerId, {
        status: typeof req.query.status === 'string'
            ? req.query.status
            : undefined,
        page: parseOptionalNumber(req.query.page),
        limit: parseOptionalNumber(req.query.limit),
    });
    res.status(200).json({
        success: true,
        data: result,
    });
});
const getOrderById = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Authentication required');
    }
    const orderId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const order = await orderService.getOrderById(orderId, req.user);
    res.status(200).json({
        success: true,
        data: order,
    });
});
const updateOrderStatus = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError(401, 'Authentication required');
    }
    const orderId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rawStatus = req.body?.status;
    if (rawStatus !== 'shipped' &&
        rawStatus !== 'delivered' &&
        rawStatus !== 'cancelled') {
        throw new AppError(400, 'status must be one of: shipped, delivered, cancelled');
    }
    const order = await orderService.updateOrderStatus(orderId, req.user, rawStatus);
    res.status(200).json({
        success: true,
        message: 'Order status updated',
        data: order,
    });
});
export const orderController = {
    createOrder,
    getAllOrders,
    getMyOrders,
    getSellerOrders,
    getSellerSales,
    getOrderById,
    updateOrderStatus,
};
