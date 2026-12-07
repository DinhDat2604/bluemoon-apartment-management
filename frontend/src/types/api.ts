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

export type FeeType = 'PHI_DICH_VU' | 'PHI_QUAN_LY' | 'QUY_TU_NGUYEN';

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
