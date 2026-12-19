import type { RequestHandler } from 'express';
import catchAsync from '../../utils/catchAsync.js';
import { sellerApplicationService } from './sellerApplication.service.js';
import AppError from '../../errors/AppError.js';
import type {
  CreateSellerApplicationPayload,
  ReviewSellerApplicationPayload,
  SellerApplicationsListQuery,
} from './sellerApplication.interface.js';
import { SELLER_APPLICATION_STATUSES } from './sellerApplication.interface.js';

/**
 * Parse and validate create application payload
 */
const parseCreatePayload = (
  body: unknown,
): CreateSellerApplicationPayload => {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'Request body is required');
  }

  const data = body as Record<string, unknown>;

  // Validate businessName
  if (
    !data.businessName ||
    typeof data.businessName !== 'string' ||
    data.businessName.trim().length === 0
  ) {
    throw new AppError(400, 'Business name is required');
  }

  if (data.businessName.trim().length > 200) {
    throw new AppError(400, 'Business name must be less than 200 characters');
  }

  // Validate businessDescription
  if (
    !data.businessDescription ||
    typeof data.businessDescription !== 'string' ||
    data.businessDescription.trim().length === 0
  ) {
    throw new AppError(400, 'Business description is required');
  }

  if (data.businessDescription.trim().length > 1000) {
    throw new AppError(
      400,
      'Business description must be less than 1000 characters',
    );
  }

  // Validate nidOrDocument
  if (
    !data.nidOrDocument ||
    typeof data.nidOrDocument !== 'string' ||
    data.nidOrDocument.trim().length === 0
  ) {
    throw new AppError(400, 'NID or business document URL is required');
  }

  return {
    businessName: data.businessName.trim(),
    businessDescription: data.businessDescription.trim(),
    nidOrDocument: data.nidOrDocument.trim(),
  };
};

/**
 * Parse and validate review application payload
 */
const parseReviewPayload = (
  body: unknown,
): ReviewSellerApplicationPayload => {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'Request body is required');
  }

  const data = body as Record<string, unknown>;

  // Validate status
  if (!data.status || typeof data.status !== 'string') {
    throw new AppError(400, 'Status is required');
  }

  if (data.status !== 'approved' && data.status !== 'rejected') {
    throw new AppError(400, 'Status must be either "approved" or "rejected"');
  }

  return {
    status: data.status,
  };
};

/**
 * Parse and validate list query parameters
 */
const parseListQuery = (query: unknown): SellerApplicationsListQuery => {
  const params = (query as Record<string, unknown>) || {};

  // Parse status filter
  let status: SellerApplicationsListQuery['status'];
  if (params.status) {
    if (typeof params.status !== 'string') {
      throw new AppError(400, 'Invalid status parameter');
    }
    if (!SELLER_APPLICATION_STATUSES.includes(params.status as never)) {
      throw new AppError(
        400,
        `Status must be one of: ${SELLER_APPLICATION_STATUSES.join(', ')}`,
      );
    }
    status = params.status as SellerApplicationsListQuery['status'];
  }

  // Parse page
  let page = 1;
  if (params.page) {
    const parsed = Number(params.page);
    if (!Number.isNaN(parsed) && parsed > 0) {
      page = Math.floor(parsed);
    }
  }

  // Parse limit
  let limit = 20;
  if (params.limit) {
    const parsed = Number(params.limit);
    if (!Number.isNaN(parsed) && parsed > 0) {
      limit = Math.min(100, Math.floor(parsed));
    }
  }

  return {
    status,
    page,
    limit,
  };
};

/**
 * POST /api/v1/seller-applications
 * Create a new seller application
 * Requires authentication (user role)
 */
export const createApplication: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    // Only users (not sellers or admins) can submit applications
    if (req.user.role !== 'user') {
      throw new AppError(
        403,
        'Only regular users can submit seller applications',
      );
    }

    const payload = parseCreatePayload(req.body);

    const application = await sellerApplicationService.createApplication(
      req.user.id,
      payload,
    );

    res.status(201).json({
      success: true,
      message: 'Seller application submitted successfully',
      data: application,
    });
  },
);

/**
 * GET /api/v1/seller-applications/my
 * Get the current user's application status
 * Requires authentication
 */
export const getMyApplication: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    const application = await sellerApplicationService.getMyApplication(
      req.user.id,
    );

    if (!application) {
      res.status(404).json({
        success: false,
        message: 'No application found',
        data: null,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Application retrieved successfully',
      data: application,
    });
  },
);

/**
 * GET /api/v1/seller-applications
 * Get all seller applications with filtering (Admin only)
 * Requires authentication (admin role)
 */
export const getApplicationsList: RequestHandler = catchAsync(
  async (req, res) => {
    const query = parseListQuery(req.query);

    const result = await sellerApplicationService.getApplicationsList(query);

    res.status(200).json({
      success: true,
      message: 'Applications retrieved successfully',
      data: result,
    });
  },
);

/**
 * PATCH /api/v1/seller-applications/:id/review
 * Review a seller application (approve or reject)
 * Requires authentication (admin role)
 */
export const reviewApplication: RequestHandler = catchAsync(
  async (req, res) => {
    if (!req.user) {
      throw new AppError(401, 'Not authenticated');
    }

    const applicationId = req.params.id;
    if (typeof applicationId !== 'string') {
      throw new AppError(400, 'Invalid application ID');
    }

    const payload = parseReviewPayload(req.body);

    const application = await sellerApplicationService.reviewApplication(
      applicationId,
      req.user.id,
      payload.status,
    );

    res.status(200).json({
      success: true,
      message: `Application ${payload.status} successfully`,
      data: application,
    });
  },
);
