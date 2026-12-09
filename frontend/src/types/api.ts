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

export type Role = 'ADMIN_BQT' | 'STAFF_BQT' | 'RESIDENT';

export interface UserProfile {
  id: number;
  username: string;
  fullName: string;
  phone: string;
  role: Role;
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
  phone: string;
  role?: Role;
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
