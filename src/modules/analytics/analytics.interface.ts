export interface RecentOrder {
  _id: string;
  listingTitle: string;
  amount: number;
  status: string;
  paymentStatus: string;
  createdAt: string;
}

export interface RecentReview {
  _id: string;
  rating: number;
  comment: string;
  listingTitle: string;
  createdAt: string;
}

export interface OrderStatusCount {
  status: string;
  count: number;
}

export interface MonthlySpendingPoint {
  month: string;
  amount: number;
  orders: number;
}

export interface UserDashboardOverview {
  totalOrdersPlaced: number;
  totalAmountSpent: number;
  wishlistCount: number;
  completedOrdersCount: number;
  orderStatusDistribution: OrderStatusCount[];
  monthlySpendingTrend: MonthlySpendingPoint[];
  recentOrders: RecentOrder[];
  recentReviews: RecentReview[];
}

export interface SellerListingStatusTotals {
  active: number;
  pending: number;
  sold: number;
}

export interface SellerMonthlyRevenuePoint {
  month: string;
  revenue: number;
  orders: number;
}

export interface SellerRecentOrder {
  _id: string;
  listingId: string;
  amount: number;
  status: string;
  createdAt: string;
}

export interface SellerDashboardOverview {
  totalListings: SellerListingStatusTotals;
  totalOrdersReceived: number;
  totalRevenue: number;
  pendingShipments: number;
  monthlyRevenueTrend: SellerMonthlyRevenuePoint[];
  recentOrders: SellerRecentOrder[];
}

export interface AdminSellerStatusTotals {
  pending: number;
  approved: number;
  rejected: number;
}

export interface AdminListingStatusTotals {
  active: number;
  pending: number;
  sold: number;
}

export interface AdminMonthlyListingPoint {
  month: string;
  count: number;
}

export interface AdminMonthlyOrderPoint {
  month: string;
  count: number;
  revenue: number;
}

export interface AdminPopularCategoryPoint {
  category: string;
  listingCount: number;
}

export interface AdminMonthlyApplicationPoint {
  month: string;
  submitted: number;
  approved: number;
  rejected: number;
}

export interface AdminDashboardOverview {
  totalUsers: number;
  totalSellers: AdminSellerStatusTotals;
  totalListings: AdminListingStatusTotals;
  totalOrders: number;
  totalRevenue: number;
  monthlyListingTrend: AdminMonthlyListingPoint[];
  monthlyOrderTrend: AdminMonthlyOrderPoint[];
  popularCategories: AdminPopularCategoryPoint[];
  pendingApplicationCount: number;
  monthlyApplicationTrend: AdminMonthlyApplicationPoint[];
}
