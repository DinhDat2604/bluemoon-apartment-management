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

export type Role = 'ADMIN_BQT' | 'STAFF_BQT';

export type ResidentStatus =
  | 'THUONG_TRU'
  | 'TAM_TRU'
  | 'TAM_VANG'
  | 'CHUYEN_DI';

export type FeeType =
  | 'PHI_DICH_VU'
  | 'PHI_QUAN_LY'
  | 'QUY_TU_NGUYEN'
  | 'PHI_GUI_XE'
  | 'TIEN_DIEN'
  | 'TIEN_NUOC'
  | 'TIEN_INTERNET';

export type VehicleType = 'XE_MAY' | 'O_TO';

export type PaymentStatus = 'CHUA_DONG' | 'DA_DONG';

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

export interface OverviewRecentCampaignItem extends CampaignItem {
  enteredBillsCount: number;
  totalRecordsCount: number;
}

export interface ExpiringTempResidentItem {
  id: number;
  householdId: number;
  fullName: string;
  dob: string;
  cccd: string | null;
  gender: string;
  relationship: string;
  status: ResidentStatus;
  note: string | null;
  tempResidenceEndDate: string | null;
  updatedAt: string;
  household: {
    id: number;
    apartmentCode: string;
    ownerName: string;
  };
}

export interface OverviewStatistics {
  thuongTruCount: number;
  tamTruCount: number;
  tamVangCount: number;
  chuyenDiCount: number;
  totalHouseholds: number;
  totalResidents: number;
  totalMandatoryCollected: number;
  totalMandatoryPending: number;
  totalVoluntaryCollected: number;
  motorbikeCount?: number;
  carCount?: number;
  totalActiveVehicles?: number;
  totalParkingCollected?: number;
  totalUtilityCollected?: number;
  parkingDebt?: number;
  utilityDebt?: number;
  overdueDebt?: number;
  recentCampaigns?: OverviewRecentCampaignItem[];
  expiringTempResidents?: ExpiringTempResidentItem[];
}

export interface CampaignItem {
  id: number;
  title: string;
  feeType: FeeType;
  unitPrice: number | string;
  isMandatory: boolean;
  startDate: string;
  dueDate: string;
  createdById: number;
  createdAt: string;
  createdBy?: {
    id: number;
    username: string;
    fullName: string;
  };
  totalHouseholds: number;
  paidHouseholds: number;
  totalExpectedAmount: number;
  totalCollectedAmount: number;
}

export interface VoluntarySummaryItem {
  id: number;
  title: string;
  startDate: string;
  dueDate: string;
  totalHouseholds: number;
  participatedHouseholds: number;
  totalCollectedAmount: number;
}

export interface ResidentItem {
  id: number;
  householdId: number;
  fullName: string;
  dob: string;
  cccd: string | null;
  gender: string;
  relationship: string;
  status: ResidentStatus;
  note: string | null;
  updatedAt: string;
  household?: {
    id: number;
    apartmentCode: string;
    floor: number;
    ownerName: string;
  };
}

export interface HouseholdItem {
  id: number;
  apartmentCode: string;
  floor: number;
  areaM2: number | string;
  ownerName: string;
  phone: string;
  createdAt: string;
  _count?: {
    residents: number;
  };
}

export interface HouseholdDetail extends HouseholdItem {
  residents: ResidentItem[];
  unpaidAmount: number;
}

export interface PaymentHistoryItem {
  id: number;
  householdId: number;
  campaignId: number;
  amountDue: number | string;
  amountPaid: number | string;
  status: PaymentStatus;
  paidAt: string | null;
  collectorId: number | null;
  campaign: {
    id: number;
    title: string;
    feeType: FeeType;
  };
  collector: {
    id: number;
    fullName: string;
  } | null;
}

export interface CreateHouseholdPayload {
  apartmentCode: string;
  floor: number;
  areaM2: number;
  ownerName: string;
  phone: string;
}

export type UpdateHouseholdPayload = Partial<CreateHouseholdPayload>;

export interface QueryHouseholdParams {
  page?: number;
  limit?: number;
  keyword?: string;
  floor?: number;
}

export interface CreateResidentPayload {
  householdId: number;
  fullName: string;
  dob: string;
  cccd: string;
  gender: 'Nam' | 'Nữ';
  relationship: string;
  status?: ResidentStatus;
  note?: string;
}

export type UpdateResidentPayload = Partial<CreateResidentPayload>;

export interface UpdateResidentStatusPayload {
  status: ResidentStatus;
  note?: string;
}

export interface QueryResidentParams {
  page?: number;
  limit?: number;
  keyword?: string;
  status?: ResidentStatus;
  floor?: number;
  householdId?: number;
}

export interface CreateCampaignPayload {
  title: string;
  feeType: FeeType;
  unitPrice: number;
  startDate: string;
  dueDate: string;
}

export interface QueryCampaignParams {
  page?: number;
  limit?: number;
  keyword?: string;
  feeType?: FeeType;
}

export interface FeeRecordItem {
  id: number;
  householdId: number;
  campaignId: number;
  amountDue: number | string;
  amountPaid: number | string;
  status: PaymentStatus;
  paidAt: string | null;
  collectorId: number | null;
  note?: string | null;
  household: {
    id: number;
    apartmentCode: string;
    floor: number;
    ownerName: string;
    areaM2: number | string;
  };
  collector: {
    id: number;
    fullName: string;
  } | null;
}

export interface QueryCampaignRecordsParams {
  page?: number;
  limit?: number;
  keyword?: string;
  status?: PaymentStatus;
}

export interface PayBatchItemPayload {
  recordId: number;
  amountPaid: number;
}

export interface PayBatchPayload {
  items: PayBatchItemPayload[];
}

export interface PayBatchResult {
  paidCount: number;
  totalPaid: number;
  paidAt: string;
  records: FeeRecordItem[];
}

export interface ReceiptDetail {
  receiptCode: string;
  apartmentName: string;
  apartmentCode: string;
  ownerName: string;
  campaignTitle: string;
  feeType: FeeType;
  amountPaid: number;
  paidAt: string | null;
  collectorName: string | null;
  note?: string | null;
}

export interface UpdateAmountDuePayload {
  amountDue: number;
  note?: string;
}

export interface ImportBillsResult {
  updatedCount: number;
  skippedCount: number;
  errors: string[];
}

export type FeeRecord = FeeRecordItem;

export interface VehicleItem {
  id: number;
  householdId: number;
  vehicleType: VehicleType;
  licensePlate: string;
  brand: string | null;
  isActive: boolean;
  registeredAt: string;
  monthlyFee: number;
  household?: {
    id: number;
    apartmentCode: string;
    floor: number;
    ownerName: string;
  };
}

export type Vehicle = VehicleItem;

export interface HouseholdVehiclesResponse {
  household: {
    id: number;
    apartmentCode: string;
    floor: number;
    ownerName: string;
  };
  vehicles: VehicleItem[];
  totalMonthlyFee: number;
}

export interface CreateVehiclePayload {
  householdId: number;
  vehicleType: VehicleType;
  licensePlate: string;
  brand?: string;
}

export interface UpdateVehiclePayload extends Partial<CreateVehiclePayload> {
  isActive?: boolean;
}

export interface QueryVehicleParams {
  page?: number;
  limit?: number;
  keyword?: string;
  vehicleType?: VehicleType;
  householdId?: number;
  isActive?: boolean;
}

export interface FeeNoticeVehicleItem {
  id: number;
  vehicleType: VehicleType;
  licensePlate: string;
  brand: string | null;
  monthlyFee: number;
}

export interface FeeNoticeUnpaidItem {
  recordId: number;
  campaignId: number;
  campaignTitle: string;
  feeType: FeeType;
  startDate: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  remainingAmount: number;
  note: string | null;
}

export interface HouseholdFeeNotice {
  household: {
    id: number;
    apartmentCode: string;
    floor: number;
    areaM2: number;
    ownerName: string;
    phone: string;
  };
  vehicles: FeeNoticeVehicleItem[];
  unpaidItems: FeeNoticeUnpaidItem[];
  totalRemainingAmount: number;
}

export interface QueryFeeNoticesParams {
  householdId?: number;
  campaignId?: number;
  month?: number;
  year?: number;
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

export type RoomStatus = 'CON_TRONG' | 'DA_CHO_THUE';

export interface Room {
  id: number;
  roomCode: string;
  address: string;
  floor: number;
  basePrice: number | string;
  status: RoomStatus;
  createdAt: string;
  updatedAt: string;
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
