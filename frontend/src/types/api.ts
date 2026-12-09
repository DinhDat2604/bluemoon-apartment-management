export interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedData<T> {
  items: T[];
  meta: PaginationMeta;
}

export type Role = 'ADMIN_BQT' | 'STAFF_BQT' | 'TENANT';

export interface UserProfile {
  id: number;
  username: string;
  fullName: string;
  phone: string | null;
  role: Role;
  isActive?: boolean;
  tenantId?: number | null;
  createdAt?: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface LoginResponse {
  accessToken: string;
  user: UserProfile;
}

export interface UpdateProfilePayload {
  fullName?: string;
  phone?: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export interface PostChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

// FT-01 & FT-12: Rooms
export type RoomStatus = 'CON_TRONG' | 'DA_CHO_THUE';

export interface RoomPrimaryTenant {
  id: number;
  fullName: string;
  phone: string;
  cccd: string;
}

export interface RoomActiveTenantItem {
  id: number;
  fullName: string;
  phone: string;
  backupPhone: string | null;
  cccd: string;
  permanentAddress: string;
  isPrimary: boolean;
  startDate: string;
}

export interface Room {
  id: number;
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number | string;
  status: RoomStatus;
  createdAt: string;
  updatedAt: string;
  primaryTenant?: RoomPrimaryTenant | null;
  activeTenantsCount?: number;
  activeTenants?: RoomActiveTenantItem[];
}

export interface CreateRoomPayload {
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number;
  status?: RoomStatus;
}

export type UpdateRoomPayload = Partial<CreateRoomPayload>;

export interface QueryRoomParams {
  page?: number;
  limit?: number;
  keyword?: string;
  status?: RoomStatus;
}

export interface RoomListResponse extends PaginatedData<Room> {
  total: number;
  page: number;
  limit: number;
  totalRooms: number;
  availableCount: number;
  rentedCount: number;
}

export interface QueryVisualMapParams {
  address?: string;
  status?: RoomStatus;
}

export interface VisualMapRoomItem {
  id: number;
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number;
  status: RoomStatus;
  latestBillStatus: string | null;
  activeTenantsCount: number;
  primaryTenant: RoomPrimaryTenant | null;
  tenants: RoomActiveTenantItem[];
}

export interface VisualMapFloorGroup {
  floor: number;
  rooms: VisualMapRoomItem[];
}

export interface VisualMapAddressBlock {
  address: string;
  totalRooms: number;
  availableCount: number;
  rentedCount: number;
  floors: VisualMapFloorGroup[];
}

// FT-02: FeeConfigs
export interface FeeConfig {
  id: number;
  code: string;
  name: string;
  unit: string;
  unitPrice: number | string;
  isFixedMonthly: boolean;
  updatedAt: string;
}

export interface CreateFeeConfigPayload {
  code: string;
  name: string;
  unit: string;
  unitPrice: number;
  isFixedMonthly?: boolean;
}

export type UpdateFeeConfigPayload = Partial<CreateFeeConfigPayload>;

// FT-03 & FT-13: Tenants
export interface TenantRoomInfo {
  id: number;
  roomCode: string;
  address: string;
  floor: number;
  status: RoomStatus;
}

export interface Tenant {
  id: number;
  roomId: number;
  fullName: string;
  cccd: string;
  phone: string;
  backupPhone: string | null;
  permanentAddress: string;
  startDate: string;
  isPrimary: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  room?: TenantRoomInfo;
}

export interface CreateTenantPayload {
  roomId: number;
  fullName: string;
  cccd: string;
  phone: string;
  backupPhone?: string | null;
  permanentAddress: string;
  startDate: string;
  isPrimary?: boolean;
  isActive?: boolean;
}

export type UpdateTenantPayload = Partial<CreateTenantPayload>;

export interface QueryTenantParams {
  page?: number;
  limit?: number;
  keyword?: string;
  roomId?: number;
  isActive?: boolean;
  isPrimary?: boolean;
}

export interface TempResidenceWarning {
  tenantId: number;
  fullName: string;
  roomCode: string;
  address: string;
  missingFields: string[];
}

export interface TempResidenceItem {
  id: number;
  fullName: string;
  cccd: string;
  phone: string;
  backupPhone: string | null;
  permanentAddress: string;
  isPrimary: boolean;
  startDate: string;
  roomId: number;
  roomCode: string;
  address: string;
  floor: number;
  isValid: boolean;
  missingFields: string[];
}

export interface TempResidencePreviewResponse {
  totalChecked: number;
  validCount: number;
  warningCount: number;
  warnings: TempResidenceWarning[];
  items: TempResidenceItem[];
}

// Statistics & Audit Logs
export interface OverviewStatistics {
  totalRooms: number;
  availableRooms: number;
  rentedRooms: number;
  totalActiveTenants: number;
  availableRoomList: Room[];
}

export interface AuditLogItem {
  id: number;
  userId: number;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string;
  createdAt: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    role: Role;
  };
}

export interface QueryAuditLogsParams {
  page?: number;
  limit?: number;
  keyword?: string;
  action?: string;
  userId?: number;
}

// FT-04 & FT-05: Invoices & Receipts
export type InvoiceStatus = 'CHUA_THANH_TOAN' | 'DA_THANH_TOAN';
export type PaymentMethod = 'TIEN_MAT' | 'CHUYEN_KHOAN';

export interface InvoiceFixedFeeItem {
  code: string;
  name: string;
  unit: string;
  unitPrice: number;
}

export interface InvoiceRoomInfo {
  id: number;
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number;
  status: RoomStatus;
}

export interface Invoice {
  id: number;
  invoiceCode: string;
  roomId: number;
  month: number;
  year: number;
  roomPrice: number | string;
  electricOld: number;
  electricNew: number;
  electricUsage: number;
  electricUnitPrice: number | string;
  electricTotal: number | string;
  waterOld: number;
  waterNew: number;
  waterUsage: number;
  waterUnitPrice: number | string;
  waterTotal: number | string;
  fixedFeeTotal: number | string;
  fixedFeeDetails: string | null;
  totalAmount: number | string;
  dueDate: string;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  createdAt: string;
  room: InvoiceRoomInfo;
  primaryTenant: RoomPrimaryTenant | null;
  fixedFeeItems: InvoiceFixedFeeItem[];
}

export interface InvoiceListSummary {
  totalInvoices: number;
  paidCount: number;
  unpaidCount: number;
  totalExpected: number;
  totalCollected: number;
  totalDebt: number;
}

export interface InvoiceListResponse extends PaginatedData<Invoice> {
  summary: InvoiceListSummary;
}

export interface QueryInvoicesParams {
  page?: number;
  limit?: number;
  keyword?: string;
  month?: number;
  year?: number;
  status?: InvoiceStatus;
  roomId?: number;
}

export interface PrepareInvoiceParams {
  roomId: number;
  month: number;
  year: number;
}

export interface PrepareInvoiceResponse {
  room: InvoiceRoomInfo;
  month: number;
  year: number;
  alreadyExists: boolean;
  existingInvoiceId: number | null;
  existingInvoiceCode: string | null;
  previousPeriod: { month: number; year: number } | null;
  electricOld: number;
  waterOld: number;
  electricUnitPrice: number;
  waterUnitPrice: number;
  fixedFeeTotal: number;
  fixedFees: InvoiceFixedFeeItem[];
}

export interface CreateInvoicePayload {
  roomId: number;
  month: number;
  year: number;
  electricOld: number;
  electricNew: number;
  waterOld: number;
  waterNew: number;
  dueDate: string;
}

export interface UpdateInvoicePayload {
  electricOld?: number;
  electricNew?: number;
  waterOld?: number;
  waterNew?: number;
  dueDate?: string;
}

export interface PayInvoicePayload {
  paymentMethod: PaymentMethod;
}

// FT-11: Users Management
export interface UserAccountTenantInfo {
  id: number;
  fullName: string;
  cccd: string;
  phone: string;
  room?: {
    id: number;
    roomCode: string;
    address: string;
    floor: number;
  };
}

export interface UserAccountItem {
  id: number;
  username: string;
  fullName: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  tenantId: number | null;
  createdAt: string;
  tenant?: UserAccountTenantInfo | null;
}

export interface QueryUsersParams {
  page?: number;
  limit?: number;
  keyword?: string;
  role?: Role;
  isActive?: boolean;
}

export interface AssignUserPayload {
  tenantId: number;
  userId?: number;
  username?: string;
  password?: string;
  fullName?: string;
  phone?: string;
}

// FT-06 & FT-07: Tenant Portal
export interface TenantPortalRoommate {
  id: number;
  fullName: string;
  phone: string;
  isPrimary: boolean;
  startDate: string;
}

export interface TenantPortalRoomResponse {
  linked: boolean;
  message: string | null;
  tenant: {
    id: number;
    roomId: number;
    fullName: string;
    cccd: string;
    phone: string;
    backupPhone: string | null;
    permanentAddress: string;
    startDate: string;
    isPrimary: boolean;
    isActive: boolean;
  } | null;
  room: {
    id: number;
    roomCode: string;
    address: string;
    floor: number;
    basePrice: number;
    status: RoomStatus;
  } | null;
  roommates: TenantPortalRoommate[];
}

export interface TenantPortalInvoiceItem {
  id: number;
  invoiceCode: string;
  roomId: number;
  month: number;
  year: number;
  roomPrice: number | string;
  electricOld: number;
  electricNew: number;
  electricUsage: number;
  electricUnitPrice: number | string;
  electricTotal: number | string;
  waterOld: number;
  waterNew: number;
  waterUsage: number;
  waterUnitPrice: number | string;
  waterTotal: number | string;
  fixedFeeTotal: number | string;
  fixedFeeDetails: string | null;
  fixedFeeItems: InvoiceFixedFeeItem[];
  totalAmount: number | string;
  dueDate: string;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  createdAt: string;
  room: {
    id: number;
    roomCode: string;
    address: string;
    floor: number;
  };
}

export interface TenantPortalInvoicesResponse {
  linked: boolean;
  message: string | null;
  items: TenantPortalInvoiceItem[];
}

export interface QueryTenantPortalInvoicesParams {
  year?: number;
  status?: InvoiceStatus;
}

// FT-08: Reports & Overdue Debt
export interface ReportPeriodParams {
  month?: number;
  year?: number;
}

export interface ReportOverviewResponse {
  month: number;
  year: number;
  expectedRevenue: number;
  actualRevenue: number;
  debtAmount: number;
  totalInvoices: number;
  paidCount: number;
  unpaidCount: number;
}

export interface MonthlyChartPoint {
  month: number;
  label: string;
  expectedRevenue: number;
  actualRevenue: number;
  debtAmount: number;
}

export interface OverdueTenantContact {
  id: number;
  fullName: string;
  cccd: string;
  phone: string;
  backupPhone: string | null;
  isPrimary: boolean;
  startDate: string;
}

export interface OverdueInvoiceItem {
  id: number;
  invoiceCode: string;
  roomId: number;
  month: number;
  year: number;
  roomPrice: number | string;
  electricOld: number;
  electricNew: number;
  electricUsage: number;
  electricUnitPrice: number | string;
  electricTotal: number | string;
  waterOld: number;
  waterNew: number;
  waterUsage: number;
  waterUnitPrice: number | string;
  waterTotal: number | string;
  fixedFeeTotal: number | string;
  totalAmount: number | string;
  dueDate: string;
  status: InvoiceStatus;
  createdAt: string;
  overdueDays: number;
  isOverdue: boolean;
  room: {
    id: number;
    roomCode: string;
    address: string;
    floor: number;
    basePrice: number | string;
    status: RoomStatus;
  };
  tenants: OverdueTenantContact[];
  primaryTenant: OverdueTenantContact | null;
}

export interface OverdueListResponse {
  totalUnpaid: number;
  overdueCount: number;
  totalDebtAmount: number;
  items: OverdueInvoiceItem[];
}

export interface ReportRoomBreakdownItem {
  invoiceId: number;
  invoiceCode: string;
  roomId: number;
  roomCode: string;
  address: string;
  floor: number;
  primaryTenantName: string | null;
  roomPrice: number | string;
  electricTotal: number | string;
  waterTotal: number | string;
  fixedFeeTotal: number | string;
  totalAmount: number | string;
  paidAmount: number | string;
  debtAmount: number | string;
  status: InvoiceStatus;
}

export interface ReportTenantBreakdownItem {
  invoiceId: number;
  invoiceCode: string;
  roomId: number;
  tenantId: number;
  fullName: string;
  cccd: string;
  phone: string;
  roomCode: string;
  occupantsCount: number;
  totalAmount: number | string;
  paidAmount: number | string;
  debtAmount: number | string;
  status: InvoiceStatus;
}

export interface ReportBreakdownResponse {
  month: number;
  year: number;
  summary: {
    roomCount: number;
    tenantCount: number;
    expectedRevenue: number;
    actualRevenue: number;
    debtAmount: number;
  };
  byRoom: ReportRoomBreakdownItem[];
  byTenant: ReportTenantBreakdownItem[];
}
