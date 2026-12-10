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
  phone: string | null;
  role: Role;
  isActive?: boolean;
  residentId?: number | null;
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

// ==========================================
// APARTMENTS (BlueMoon Tower 30 tầng)
// ==========================================
export type ApartmentStatus = 'TRONG' | 'CHINH_CHU' | 'CHO_THUE';
export type HouseholdType = 'CHINH_CHU' | 'THUE_NHA';
export type ResidenceType = 'THUONG_TRU' | 'TAM_TRU';

export interface ApartmentResidentSummary {
  id: number;
  fullName: string;
  cccd: string;
  phone: string | null;
  relationship: string;
  residenceType: ResidenceType;
  isHead: boolean;
  startDate: string;
}

export interface ApartmentHouseholdSummary {
  id: number;
  householdCode: string;
  headName: string;
  phone: string;
  type: HouseholdType;
  moveInDate: string;
  isActive: boolean;
  residents: ApartmentResidentSummary[];
}

export interface Apartment {
  id: number;
  apartmentCode: string;
  floor: number;
  area: number | string;
  status: ApartmentStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  household: ApartmentHouseholdSummary | null;
  activeResidentsCount: number;
  latestInvoiceStatus: InvoiceStatus | null;
}

export interface ApartmentRecentInvoiceItem {
  id: number;
  invoiceCode: string;
  month: number;
  year: number;
  totalAmount: number | string;
  dueDate: string;
  status: InvoiceStatus;
  paidAt: string | null;
}

export interface ApartmentDetail extends Apartment {
  recentInvoices: ApartmentRecentInvoiceItem[];
}

export interface CreateApartmentPayload {
  apartmentCode: string;
  floor: number;
  area: number;
  status?: ApartmentStatus;
  note?: string;
}

export type UpdateApartmentPayload = Partial<CreateApartmentPayload>;

export interface QueryApartmentParams {
  page?: number;
  limit?: number;
  keyword?: string;
  floor?: number;
  status?: ApartmentStatus;
}

export interface ApartmentListResponse extends PaginatedData<Apartment> {
  totalApartments: number;
  emptyCount: number;
  ownerOccupiedCount: number;
  rentedCount: number;
}

export interface QueryApartmentVisualMapParams {
  floorFrom?: number;
  floorTo?: number;
  status?: ApartmentStatus;
  keyword?: string;
}

export interface VisualMapFloorGroup {
  floor: number;
  totalApartments: number;
  emptyCount: number;
  ownerOccupiedCount: number;
  rentedCount: number;
  apartments: Apartment[];
}

export interface VisualMapResponse {
  buildingName: string;
  totalFloors: number;
  floorFrom: number;
  floorTo: number;
  totalApartments: number;
  emptyCount: number;
  ownerOccupiedCount: number;
  rentedCount: number;
  floors: VisualMapFloorGroup[];
}

// ==========================================
// HOUSEHOLDS (Quản lý Hộ gia đình)
// ==========================================
export interface HouseholdApartmentInfo {
  id: number;
  apartmentCode: string;
  floor: number;
  area: number | string;
  status: ApartmentStatus;
}

export interface HouseholdResidentItem {
  id: number;
  householdId?: number;
  fullName: string;
  dob?: string | null;
  gender?: string | null;
  cccd: string;
  phone: string | null;
  backupPhone?: string | null;
  permanentAddress?: string;
  relationship: string;
  residenceType: ResidenceType;
  isHead: boolean;
  isActive: boolean;
  startDate: string;
}

export interface Household {
  id: number;
  householdCode: string;
  apartmentId: number;
  headName: string;
  phone: string;
  type: HouseholdType;
  moveInDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  apartment: HouseholdApartmentInfo;
  residents: HouseholdResidentItem[];
  activeResidentsCount: number;
}

export interface HouseholdDetail extends Household {
  recentInvoices: ApartmentRecentInvoiceItem[];
}

export interface CreateHouseholdPayload {
  householdCode?: string;
  apartmentId: number;
  headName: string;
  phone: string;
  type?: HouseholdType;
  moveInDate: string;
  headCccd?: string;
  headPermanentAddress?: string;
  headDob?: string;
  headGender?: string;
  headResidenceType?: ResidenceType;
  headBackupPhone?: string | null;
}

export interface UpdateHouseholdPayload extends Partial<CreateHouseholdPayload> {
  isActive?: boolean;
}

export interface QueryHouseholdParams {
  page?: number;
  limit?: number;
  keyword?: string;
  type?: HouseholdType;
  floor?: number;
  isActive?: boolean;
}

export interface HouseholdListResponse extends PaginatedData<Household> {
  totalHouseholds: number;
  ownerCount: number;
  renterCount: number;
}

// ==========================================
// RESIDENTS (Hồ sơ Cư dân & Khai báo Tạm trú)
// ==========================================
export interface ResidentHouseholdInfo {
  id: number;
  householdCode: string;
  headName: string;
  phone: string;
  type: HouseholdType;
  apartment: HouseholdApartmentInfo;
}

export interface Resident {
  id: number;
  householdId: number;
  fullName: string;
  dob: string | null;
  gender: string | null;
  cccd: string;
  phone: string | null;
  backupPhone: string | null;
  permanentAddress: string;
  relationship: string;
  residenceType: ResidenceType;
  startDate: string;
  isHead: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  household: ResidentHouseholdInfo;
}

export interface CreateResidentPayload {
  householdId: number;
  fullName: string;
  dob?: string | null;
  gender?: string | null;
  cccd: string;
  phone?: string | null;
  backupPhone?: string | null;
  permanentAddress: string;
  relationship?: string;
  residenceType?: ResidenceType;
  startDate: string;
  isHead?: boolean;
  isActive?: boolean;
}

export type UpdateResidentPayload = Partial<CreateResidentPayload>;

export interface QueryResidentParams {
  page?: number;
  limit?: number;
  keyword?: string;
  householdId?: number;
  floor?: number;
  residenceType?: ResidenceType;
  isHead?: boolean;
  isActive?: boolean;
}

export interface TempResidenceWarning {
  residentId: number;
  fullName: string;
  apartmentCode: string;
  householdCode: string;
  missingFields: string[];
}

export interface TempResidenceItem {
  id: number;
  fullName: string;
  dob: string | null;
  gender: string | null;
  cccd: string;
  phone: string | null;
  backupPhone: string | null;
  permanentAddress: string;
  relationship: string;
  residenceType: ResidenceType;
  isHead: boolean;
  startDate: string;
  householdId: number;
  householdCode: string;
  apartmentId: number;
  apartmentCode: string;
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

// ==========================================
// FEE CONFIGS
// ==========================================
export type FeeCalcType = 'PER_M2' | 'METER' | 'FIXED';

export interface FeeConfig {
  id: number;
  code: string;
  name: string;
  unit: string;
  unitPrice: number | string;
  calcType: FeeCalcType;
  isFixedMonthly: boolean;
  updatedAt: string;
}

export interface CreateFeeConfigPayload {
  code: string;
  name: string;
  unit: string;
  unitPrice: number;
  calcType?: FeeCalcType;
  isFixedMonthly?: boolean;
}

export type UpdateFeeConfigPayload = Partial<CreateFeeConfigPayload>;

// ==========================================
// STATISTICS & AUDIT LOGS
// ==========================================
export interface OverviewStatistics {
  totalApartments: number;
  emptyApartments: number;
  ownerOccupiedApartments: number;
  rentedApartments: number;
  totalHouseholds: number;
  totalResidents: number;
  totalActiveHouseholds?: number;
  totalActiveResidents?: number;
  emptyApartmentList: Array<{
    id: number;
    apartmentCode: string;
    floor: number;
    area: number | string;
    status: ApartmentStatus;
    note: string | null;
  }>;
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

// ==========================================
// INVOICES & RECEIPTS
// ==========================================
export type InvoiceStatus = 'CHUA_THANH_TOAN' | 'DA_THANH_TOAN';
export type PaymentMethod = 'TIEN_MAT' | 'CHUYEN_KHOAN';

export interface InvoiceFixedFeeItem {
  code: string;
  name: string;
  unit: string;
  unitPrice: number;
  calcType?: string;
  amount?: number;
}

export interface InvoiceHouseholdInfo {
  id: number;
  householdCode: string;
  headName: string;
  phone: string;
  type: HouseholdType;
}

export interface InvoiceHeadResident {
  id: number;
  fullName: string;
  phone: string | null;
  cccd: string;
}

export interface Invoice {
  id: number;
  invoiceCode: string;
  apartmentId: number;
  householdId: number | null;
  month: number;
  year: number;
  managementFee: number | string;
  areaSnapshot: number | string;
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
  apartment: HouseholdApartmentInfo;
  household: InvoiceHouseholdInfo | null;
  headResident: InvoiceHeadResident | null;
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
  apartmentId?: number;
  householdId?: number;
}

export interface PrepareInvoiceParams {
  apartmentId: number;
  month: number;
  year: number;
}

export interface PrepareInvoiceResponse {
  apartment: HouseholdApartmentInfo;
  household: InvoiceHouseholdInfo | null;
  areaSnapshot: number;
  managementUnitPrice: number;
  managementFee: number;
  perM2Fees?: InvoiceFixedFeeItem[];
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
  apartmentId: number;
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

// ==========================================
// USERS MANAGEMENT
// ==========================================
export interface UserAccountResidentInfo {
  id: number;
  fullName: string;
  cccd: string;
  phone: string | null;
  householdId: number;
  household?: {
    id: number;
    householdCode: string;
    apartment?: {
      id: number;
      apartmentCode: string;
      floor: number;
      area: number | string;
    };
  };
}

export interface UserAccountItem {
  id: number;
  username: string;
  fullName: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  residentId: number | null;
  createdAt: string;
  resident?: UserAccountResidentInfo | null;
}

export interface QueryUsersParams {
  page?: number;
  limit?: number;
  keyword?: string;
  role?: Role;
  isActive?: boolean;
}

export interface AssignUserPayload {
  residentId: number;
  userId?: number;
  username?: string;
  password?: string;
  fullName?: string;
  phone?: string;
}

// ==========================================
// RESIDENT PORTAL
// ==========================================
export interface PortalHouseholdMember {
  id: number;
  fullName: string;
  phone: string | null;
  relationship: string;
  residenceType: ResidenceType;
  isHead: boolean;
  startDate: string;
}

export interface ResidentPortalApartmentResponse {
  linked: boolean;
  message: string | null;
  resident: {
    id: number;
    householdId: number;
    fullName: string;
    dob: string | null;
    gender: string | null;
    cccd: string;
    phone: string | null;
    backupPhone: string | null;
    permanentAddress: string;
    relationship: string;
    residenceType: ResidenceType;
    startDate: string;
    isHead: boolean;
    isActive: boolean;
  } | null;
  household: {
    id: number;
    householdCode: string;
    apartmentId: number;
    headName: string;
    phone: string;
    type: HouseholdType;
    moveInDate: string;
    isActive: boolean;
  } | null;
  apartment: HouseholdApartmentInfo | null;
  members: PortalHouseholdMember[];
}

export interface ResidentPortalInvoiceItem {
  id: number;
  invoiceCode: string;
  apartmentId: number;
  householdId: number | null;
  month: number;
  year: number;
  managementFee: number | string;
  areaSnapshot: number | string;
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
  apartment: {
    id: number;
    apartmentCode: string;
    floor: number;
    area: number | string;
  };
  household?: InvoiceHouseholdInfo | null;
}

export interface ResidentPortalInvoicesResponse {
  linked: boolean;
  message: string | null;
  items: ResidentPortalInvoiceItem[];
}

export interface QueryResidentPortalInvoicesParams {
  year?: number;
  status?: InvoiceStatus;
}

// ==========================================
// REPORTS & OVERDUE DEBT
// ==========================================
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

export interface OverdueResidentContact {
  id: number;
  fullName: string;
  cccd: string;
  phone: string | null;
  backupPhone: string | null;
  isHead: boolean;
  startDate: string;
}

export interface OverdueInvoiceItem {
  id: number;
  invoiceCode: string;
  apartmentId: number;
  householdId: number | null;
  month: number;
  year: number;
  managementFee: number | string;
  areaSnapshot: number | string;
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
  headName?: string | null;
  phone?: string | null;
  apartment: HouseholdApartmentInfo;
  household: InvoiceHouseholdInfo | null;
  residents: OverdueResidentContact[];
  headResident: OverdueResidentContact | null;
}

export interface OverdueListResponse {
  totalUnpaid: number;
  overdueCount: number;
  totalDebtAmount: number;
  items: OverdueInvoiceItem[];
}

export interface ReportApartmentBreakdownItem {
  invoiceId: number;
  invoiceCode: string;
  apartmentId: number;
  apartmentCode: string;
  floor: number;
  areaSnapshot: number | string;
  householdCode: string | null;
  headName: string | null;
  managementFee: number | string;
  electricTotal: number | string;
  waterTotal: number | string;
  fixedFeeTotal: number | string;
  totalAmount: number | string;
  paidAmount: number | string;
  debtAmount: number | string;
  status: InvoiceStatus;
}

export interface ReportHouseholdBreakdownItem {
  invoiceId: number;
  invoiceCode: string;
  apartmentId: number;
  apartmentCode: string;
  householdId: number;
  householdCode: string;
  headName: string;
  cccd: string | null;
  phone: string;
  residentsCount: number;
  totalAmount: number | string;
  paidAmount: number | string;
  debtAmount: number | string;
  status: InvoiceStatus;
}

export interface ReportBreakdownResponse {
  month: number;
  year: number;
  summary: {
    apartmentCount: number;
    householdCount: number;
    expectedRevenue: number;
    actualRevenue: number;
    debtAmount: number;
  };
  byApartment: ReportApartmentBreakdownItem[];
  byHousehold: ReportHouseholdBreakdownItem[];
}

// ==========================================
// VOLUNTARY CONTRIBUTIONS (Quỹ tự nguyện)
// ==========================================
export type CampaignStatus = 'DANG_MO' | 'DA_DONG';

export interface ContributionCampaignSummary {
  id: number;
  code: string;
  title: string;
  organizer: string;
  description: string | null;
  suggestedAmount: number | string | null;
  startDate: string;
  endDate: string | null;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
  totalAmount: number;
  totalRecords: number;
  participatingHouseholdsCount: number;
}

export interface ContributionCampaignListResponse
  extends PaginatedData<ContributionCampaignSummary> {
  summary: {
    totalCampaigns: number;
    openCount: number;
    closedCount: number;
    grandTotalAmount: number;
    grandTotalRecords: number;
    totalActiveHouseholds: number;
  };
}

export interface ContributionRecordItem {
  id: number;
  campaignId: number;
  householdId: number | null;
  residentId: number | null;
  apartmentCode: string | null;
  householdCode: string | null;
  contributorName: string;
  relationship: string | null;
  amount: number | string;
  paymentMethod: PaymentMethod;
  contributedAt: string;
  note: string | null;
  createdAt: string;
  household?: {
    id: number;
    householdCode: string;
    headName: string;
    phone: string;
    apartment: {
      id: number;
      apartmentCode: string;
      floor: number;
    };
  } | null;
  resident?: {
    id: number;
    fullName: string;
    cccd: string;
    phone: string | null;
    relationship: string;
  } | null;
}

export interface ContributionCampaignStatistics {
  totalAmount: number;
  totalRecords: number;
  participatingHouseholdsCount: number;
  totalActiveHouseholds: number;
  participationRate: number;
  cashAmount: number;
  cashCount: number;
  transferAmount: number;
  transferCount: number;
  filteredCount: number;
  filteredTotalAmount: number;
}

export interface ContributionCampaignDetailResponse
  extends ContributionCampaignSummary {
  statistics: ContributionCampaignStatistics;
  records: ContributionRecordItem[];
}

export interface QueryContributionCampaignsParams {
  page?: number;
  limit?: number;
  keyword?: string;
  status?: CampaignStatus;
}

export interface QueryContributionDetailParams {
  keyword?: string;
  paymentMethod?: PaymentMethod;
}

export interface CreateContributionCampaignPayload {
  code?: string;
  title: string;
  organizer?: string;
  description?: string | null;
  suggestedAmount?: number | null;
  startDate: string;
  endDate?: string | null;
  status?: CampaignStatus;
}

export type UpdateContributionCampaignPayload =
  Partial<CreateContributionCampaignPayload>;

export interface CreateContributionRecordPayload {
  householdId?: number | null;
  residentId?: number | null;
  apartmentCode?: string;
  householdCode?: string;
  contributorName?: string;
  relationship?: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  contributedAt?: string;
  note?: string | null;
}

export type UpdateContributionRecordPayload =
  Partial<CreateContributionRecordPayload>;

export interface CreateContributionBatchPayload {
  items: CreateContributionRecordPayload[];
}

export interface CreateContributionBatchResponse {
  campaignId: number;
  createdCount: number;
  totalAmount: number;
  items: ContributionRecordItem[];
}

export interface ResidentPortalContributionCampaign {
  id: number;
  code: string;
  title: string;
  organizer: string;
  description: string | null;
  suggestedAmount: number | string | null;
  startDate: string;
  endDate: string | null;
  status: CampaignStatus;
  totalAmount: number;
  totalRecords: number;
  participatingHouseholdsCount: number;
  totalActiveHouseholds: number;
  myHouseholdTotal: number;
  myHouseholdRecordsCount: number;
}

export interface ResidentPortalContributionRecord {
  id: number;
  campaignId: number;
  householdId: number | null;
  residentId: number | null;
  apartmentCode: string | null;
  householdCode: string | null;
  contributorName: string;
  relationship: string | null;
  amount: number | string;
  paymentMethod: PaymentMethod;
  contributedAt: string;
  note: string | null;
  campaign: {
    id: number;
    code: string;
    title: string;
    organizer: string;
    status: CampaignStatus;
    startDate: string;
    endDate: string | null;
  };
  resident: {
    id: number;
    fullName: string;
    relationship: string;
  } | null;
}

export interface ResidentPortalContributionsResponse {
  linked: boolean;
  message: string | null;
  household: {
    id: number;
    householdCode: string;
    headName: string;
    apartment: {
      id: number;
      apartmentCode: string;
      floor: number;
    };
  } | null;
  campaigns: ResidentPortalContributionCampaign[];
  myContributions: ResidentPortalContributionRecord[];
}
