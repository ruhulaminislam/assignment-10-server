import mongoose from 'mongoose';
import { SellerApplication } from './sellerApplication.model.js';
import AppError from '../../errors/AppError.js';
import { notificationService } from '../notifications/notification.service.js';
const toPublicSellerApplication = (doc) => ({
    _id: doc._id.toString(),
    userId: doc.userId.toString(),
    businessName: doc.businessName,
    businessDescription: doc.businessDescription,
    nidOrDocument: doc.nidOrDocument,
    status: doc.status,
    reviewedBy: doc.reviewedBy ? doc.reviewedBy.toString() : null,
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
});
/**
 * Create a new seller application
 * Prevents duplicate applications from the same user
 */
const createApplication = async (userId, payload) => {
    // Validate userId format
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError(400, 'Invalid user ID');
    }
    // Check if user already has a pending application
    const existingPending = await SellerApplication.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        status: 'pending',
    }).lean();
    if (existingPending) {
        throw new AppError(409, 'You already have a pending application. Please wait for admin review.');
    }
    // Check if user has an approved application (should not happen if role is correctly managed)
    const existingApproved = await SellerApplication.findOne({
        userId: new mongoose.Types.ObjectId(userId),
        status: 'approved',
    }).lean();
    if (existingApproved) {
        throw new AppError(409, 'You already have an approved seller application.');
    }
    // Create the application
    const application = await SellerApplication.create({
        userId: new mongoose.Types.ObjectId(userId),
        businessName: payload.businessName,
        businessDescription: payload.businessDescription,
        nidOrDocument: payload.nidOrDocument,
        status: 'pending',
    });
    return toPublicSellerApplication(application.toObject());
};
/**
 * Get the current user's application status
 * Returns the most recent application for the user
 */
const getMyApplication = async (userId) => {
    // Validate userId format
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new AppError(400, 'Invalid user ID');
    }
    const application = await SellerApplication.findOne({
        userId: new mongoose.Types.ObjectId(userId),
    })
        .sort({ createdAt: -1 })
        .lean();
    if (!application) {
        return null;
    }
    return toPublicSellerApplication(application);
};
/**
 * Get all seller applications with filtering and pagination (Admin only)
 * Includes applicant information via lookup
 */
const getApplicationsList = async (query) => {
    const page = Math.max(1, query.page);
    const limit = Math.max(1, Math.min(100, query.limit));
    const skip = (page - 1) * limit;
    // Build match stage
    const matchStage = {};
    if (query.status) {
        matchStage.status = query.status;
    }
    // Count total matching documents
    const total = await SellerApplication.countDocuments(matchStage);
    const totalPages = Math.ceil(total / limit);
    // Aggregation pipeline with applicant lookup
    const pipeline = [
        { $match: matchStage },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
            $lookup: {
                from: 'user',
                localField: 'userId',
                foreignField: '_id',
                as: 'applicant',
            },
        },
        {
            $project: {
                _id: 1,
                userId: 1,
                businessName: 1,
                businessDescription: 1,
                nidOrDocument: 1,
                status: 1,
                reviewedBy: 1,
                reviewedAt: 1,
                createdAt: 1,
                updatedAt: 1,
                applicant: {
                    $arrayElemAt: [
                        {
                            $map: {
                                input: '$applicant',
                                as: 'user',
                                in: {
                                    _id: '$$user._id',
                                    name: '$$user.name',
                                    email: '$$user.email',
                                    isBanned: '$$user.isBanned',
                                },
                            },
                        },
                        0,
                    ],
                },
            },
        },
    ];
    const results = await SellerApplication.aggregate(pipeline);
    const applications = results.map((doc) => ({
        _id: doc._id.toString(),
        userId: doc.userId.toString(),
        businessName: doc.businessName,
        businessDescription: doc.businessDescription,
        nidOrDocument: doc.nidOrDocument,
        status: doc.status,
        reviewedBy: doc.reviewedBy ? doc.reviewedBy.toString() : null,
        reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
        createdAt: doc.createdAt.toISOString(),
        updatedAt: doc.updatedAt.toISOString(),
        applicant: {
            _id: doc.applicant._id.toString(),
            name: doc.applicant.name,
            email: doc.applicant.email,
            isBanned: Boolean(doc.applicant.isBanned),
        },
    }));
    return {
        applications,
        total,
        page,
        totalPages,
    };
};
/**
 * Review a seller application (approve or reject)
 * Supports changing a previous decision.
 * On approval: updates user's role to seller and sellerStatus to approved
 * On rejection: updates user's role to user and sellerStatus to null
 */
const reviewApplication = async (applicationId, adminId, status) => {
    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
        throw new AppError(400, 'Invalid application ID');
    }
    if (!mongoose.Types.ObjectId.isValid(adminId)) {
        throw new AppError(400, 'Invalid admin ID');
    }
    // Find the application
    const application = await SellerApplication.findById(applicationId);
    if (!application) {
        throw new AppError(404, 'Application not found');
    }
    const previousStatus = application.status;
    // Start a session for transaction
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
        // Update application status
        application.status = status;
        application.reviewedBy = new mongoose.Types.ObjectId(adminId);
        application.reviewedAt = new Date();
        await application.save({ session });
        // Keep the user document synchronized with the application decision
        const userUpdate = status === 'approved'
            ? {
                $set: {
                    role: 'seller',
                    sellerStatus: 'approved',
                    businessName: application.businessName,
                    businessDescription: application.businessDescription,
                },
            }
            : {
                $set: {
                    role: 'user',
                    sellerStatus: null,
                },
            };
        const updateResult = await mongoose.connection
            .collection('user')
            .updateOne({ _id: application.userId }, userUpdate, { session });
        if (updateResult.matchedCount === 0) {
            throw new AppError(404, 'User not found');
        }
        await session.commitTransaction();
        // Skip duplicate notifications when the application status did not change.
        if (previousStatus !== status) {
            const isApproved = status === 'approved';
            await notificationService.safeCreateNotification({
                recipientId: application.userId.toString(),
                type: isApproved
                    ? 'seller_application_approved'
                    : 'seller_application_rejected',
                title: isApproved
                    ? 'Seller application approved'
                    : 'Seller application rejected',
                message: isApproved
                    ? 'Your seller application has been approved. You can now start selling on Bechedaw.'
                    : 'Your seller application has been rejected.',
                metadata: {
                    applicationId: application._id.toString(),
                    status,
                },
            });
        }
        return toPublicSellerApplication(application.toObject());
    }
    catch (error) {
        await session.abortTransaction();
        throw error;
    }
    finally {
        await session.endSession();
    }
};
export const sellerApplicationService = {
    createApplication,
    getMyApplication,
    getApplicationsList,
    reviewApplication,
};
