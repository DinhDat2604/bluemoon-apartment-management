import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as bcrypt from 'bcrypt';
import {
  ApartmentStatus,
  CampaignStatus,
  HouseholdType,
  InvoiceStatus,
  PaymentMethod,
  PrismaClient,
  ResidenceType,
  Role,
} from '../generated/prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

function getPreviousPeriod(month: number, year: number) {
  if (month === 1) return { month: 12, year: year - 1 };
  return { month: month - 1, year };
}

function formatApartmentCode(floor: number, unitIndex: number): string {
  return `P${String(floor).padStart(2, '0')}0${unitIndex}`;
}

async function main() {
  console.log('🌱 Bắt đầu nạp dữ liệu mẫu Khu chung cư BlueMoon 30 tầng...');

  // 1. Tài khoản Quản trị & Nhân viên BQT
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const staffPasswordHash = await bcrypt.hash('123456', 10);
  const residentPasswordHash = await bcrypt.hash('Resident@123', 10);

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      passwordHash: adminPasswordHash,
      fullName: 'Nguyễn Minh Tuấn',
      phone: '0901234567',
      role: Role.ADMIN_BQT,
      isActive: true,
    },
    create: {
      username: 'admin',
      passwordHash: adminPasswordHash,
      fullName: 'Nguyễn Minh Tuấn',
      phone: '0901234567',
      role: Role.ADMIN_BQT,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: 'staff' },
    update: {
      passwordHash: staffPasswordHash,
      fullName: 'Trần Văn Nhân Viên',
      phone: '0912345679',
      role: Role.STAFF_BQT,
      isActive: true,
    },
    create: {
      username: 'staff',
      passwordHash: staffPasswordHash,
      fullName: 'Trần Văn Nhân Viên',
      phone: '0912345679',
      role: Role.STAFF_BQT,
      isActive: true,
    },
  });

  // 2. 60 Căn hộ trải đều trên đủ 30 tầng (mỗi tầng 2 căn mẫu)
  const apartmentMap = new Map<
    string,
    { id: number; apartmentCode: string; floor: number; area: number }
  >();

  for (let floor = 1; floor <= 30; floor += 1) {
    const unitAreas =
      floor <= 10
        ? [65.5, 72.0]
        : floor <= 20
          ? [78.5, 86.0]
          : floor <= 28
            ? [92.0, 98.5]
            : [108.0, 120.0];

    for (let unitIdx = 1; unitIdx <= 2; unitIdx += 1) {
      const apartmentCode = formatApartmentCode(floor, unitIdx);
      const area = unitAreas[unitIdx - 1];
      const note =
        floor >= 29
          ? 'Căn hộ Penthouse tầng cao'
          : floor <= 5
            ? 'Căn hộ khối đế tiện ích'
            : 'Căn hộ tiêu chuẩn BlueMoon';

      const apt = await prisma.apartment.upsert({
        where: { apartmentCode },
        update: {
          floor,
          area,
          note,
        },
        create: {
          apartmentCode,
          floor,
          area,
          status: ApartmentStatus.TRONG,
          note,
        },
      });

      apartmentMap.set(apartmentCode, {
        id: apt.id,
        apartmentCode: apt.apartmentCode,
        floor: apt.floor,
        area: Number(apt.area),
      });
    }
  }

  // 3. 5 Danh mục đơn giá chuẩn chung cư
  const feeConfigsData = [
    {
      code: 'PHI_QUAN_LY',
      name: 'Phí quản lý chung cư',
      unit: 'm²/tháng',
      unitPrice: 7000,
      calcType: 'PER_M2',
      isFixedMonthly: true,
    },
    {
      code: 'PHI_DICH_VU',
      name: 'Phí dịch vụ chung cư',
      unit: 'm²/tháng',
      unitPrice: 3000,
      calcType: 'PER_M2',
      isFixedMonthly: true,
    },
    {
      code: 'DIEN',
      name: 'Tiền điện sinh hoạt',
      unit: 'kWh',
      unitPrice: 3500,
      calcType: 'METER',
      isFixedMonthly: false,
    },
    {
      code: 'NUOC',
      name: 'Tiền nước sạch',
      unit: 'm³',
      unitPrice: 15000,
      calcType: 'METER',
      isFixedMonthly: false,
    },
    {
      code: 'GUI_XE',
      name: 'Phí gửi xe',
      unit: 'hộ/tháng',
      unitPrice: 120000,
      calcType: 'FIXED',
      isFixedMonthly: true,
    },
  ];

  for (const cfg of feeConfigsData) {
    await prisma.feeConfig.upsert({
      where: { code: cfg.code },
      update: {
        name: cfg.name,
        unit: cfg.unit,
        unitPrice: cfg.unitPrice,
        calcType: cfg.calcType,
        isFixedMonthly: cfg.isFixedMonthly,
      },
      create: cfg,
    });
  }

  // 4. 15 Hộ gia đình mẫu (CHINH_CHU & THUE_NHA) + đồng bộ Apartment.status
  const householdsSpec: Array<{
    householdCode: string;
    apartmentCode: string;
    headName: string;
    phone: string;
    type: HouseholdType;
    moveInDate: string;
  }> = [
    {
      householdCode: 'HH-0101',
      apartmentCode: 'P0101',
      headName: 'Nguyễn Văn Hùng',
      phone: '0912001101',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-03-15',
    },
    {
      householdCode: 'HH-0102',
      apartmentCode: 'P0102',
      headName: 'Trần Thị Mai Lan',
      phone: '0912001102',
      type: HouseholdType.THUE_NHA,
      moveInDate: '2025-08-01',
    },
    {
      householdCode: 'HH-0201',
      apartmentCode: 'P0201',
      headName: 'Lê Hoàng Nam',
      phone: '0912002201',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-05-20',
    },
    {
      householdCode: 'HH-0302',
      apartmentCode: 'P0302',
      headName: 'Phạm Minh Đức',
      phone: '0912003302',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-06-10',
    },
    {
      householdCode: 'HH-0501',
      apartmentCode: 'P0501',
      headName: 'Vũ Thị Thu Hà',
      phone: '0912005501',
      type: HouseholdType.THUE_NHA,
      moveInDate: '2025-11-12',
    },
    {
      householdCode: 'HH-0702',
      apartmentCode: 'P0702',
      headName: 'Đặng Quốc Bảo',
      phone: '0912007702',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-08-18',
    },
    {
      householdCode: 'HH-1001',
      apartmentCode: 'P1001',
      headName: 'Bùi Thị Ngọc Ánh',
      phone: '0912010001',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-09-01',
    },
    {
      householdCode: 'HH-1202',
      apartmentCode: 'P1202',
      headName: 'Hoàng Văn Khánh',
      phone: '0912012002',
      type: HouseholdType.THUE_NHA,
      moveInDate: '2026-01-10',
    },
    {
      householdCode: 'HH-1501',
      apartmentCode: 'P1501',
      headName: 'Ngô Thanh Tùng',
      phone: '0912015001',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-11-05',
    },
    {
      householdCode: 'HH-1802',
      apartmentCode: 'P1802',
      headName: 'Đỗ Thị Kim Oanh',
      phone: '0912018002',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2025-01-22',
    },
    {
      householdCode: 'HH-2001',
      apartmentCode: 'P2001',
      headName: 'Phan Anh Dũng',
      phone: '0912020001',
      type: HouseholdType.THUE_NHA,
      moveInDate: '2026-02-15',
    },
    {
      householdCode: 'HH-2202',
      apartmentCode: 'P2202',
      headName: 'Lý Thị Hương Giang',
      phone: '0912022002',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2025-03-14',
    },
    {
      householdCode: 'HH-2501',
      apartmentCode: 'P2501',
      headName: 'Nguyễn Quang Huy',
      phone: '0912025001',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2025-04-09',
    },
    {
      householdCode: 'HH-2802',
      apartmentCode: 'P2802',
      headName: 'Trịnh Bảo Ngọc',
      phone: '0912028002',
      type: HouseholdType.THUE_NHA,
      moveInDate: '2026-03-01',
    },
    {
      householdCode: 'HH-3001',
      apartmentCode: 'P3001',
      headName: 'Vương Đình Long',
      phone: '0912030001',
      type: HouseholdType.CHINH_CHU,
      moveInDate: '2024-01-20',
    },
  ];

  const householdMap = new Map<
    string,
    { id: number; householdCode: string; apartmentId: number; apartmentCode: string; area: number }
  >();

  for (const spec of householdsSpec) {
    const apt = apartmentMap.get(spec.apartmentCode);
    if (!apt) continue;

    const hh = await prisma.household.upsert({
      where: { householdCode: spec.householdCode },
      update: {
        apartmentId: apt.id,
        headName: spec.headName,
        phone: spec.phone,
        type: spec.type,
        moveInDate: new Date(spec.moveInDate),
        isActive: true,
      },
      create: {
        householdCode: spec.householdCode,
        apartmentId: apt.id,
        headName: spec.headName,
        phone: spec.phone,
        type: spec.type,
        moveInDate: new Date(spec.moveInDate),
        isActive: true,
      },
    });

    await prisma.apartment.update({
      where: { id: apt.id },
      data: {
        status:
          spec.type === HouseholdType.CHINH_CHU
            ? ApartmentStatus.CHINH_CHU
            : ApartmentStatus.CHO_THUE,
      },
    });

    householdMap.set(spec.householdCode, {
      id: hh.id,
      householdCode: hh.householdCode,
      apartmentId: apt.id,
      apartmentCode: apt.apartmentCode,
      area: apt.area,
    });
  }

  // 5. 35 Cư dân phân bổ vào 15 hộ gia đình (15 Chủ hộ + 20 Thành viên)
  const residentsSpec: Array<{
    householdCode: string;
    fullName: string;
    dob: string;
    gender: string;
    cccd: string;
    phone: string | null;
    backupPhone?: string | null;
    permanentAddress: string;
    relationship: string;
    residenceType: ResidenceType;
    startDate: string;
    isHead: boolean;
  }> = [
    // HH-0101 (3 người - CHINH_CHU)
    {
      householdCode: 'HH-0101',
      fullName: 'Nguyễn Văn Hùng',
      dob: '1985-04-12',
      gender: 'Nam',
      cccd: '001085001101',
      phone: '0912001101',
      backupPhone: '0988001101',
      permanentAddress: 'P0101 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-03-15',
      isHead: true,
    },
    {
      householdCode: 'HH-0101',
      fullName: 'Phạm Thị Lan Hương',
      dob: '1987-09-21',
      gender: 'Nữ',
      cccd: '001187001102',
      phone: '0913001102',
      permanentAddress: 'P0101 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-03-15',
      isHead: false,
    },
    {
      householdCode: 'HH-0101',
      fullName: 'Nguyễn Minh Quân',
      dob: '2012-06-05',
      gender: 'Nam',
      cccd: '001212001103',
      phone: null,
      permanentAddress: 'P0101 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-03-15',
      isHead: false,
    },
    // HH-0102 (2 người - THUE_NHA)
    {
      householdCode: 'HH-0102',
      fullName: 'Trần Thị Mai Lan',
      dob: '1995-11-18',
      gender: 'Nữ',
      cccd: '034195001102',
      phone: '0912001102',
      backupPhone: '0987001102',
      permanentAddress: 'Phường Tiền Phong, TP. Thái Bình, Thái Bình',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2025-08-01',
      isHead: true,
    },
    {
      householdCode: 'HH-0102',
      fullName: 'Trần Thị Thùy Linh',
      dob: '1999-02-14',
      gender: 'Nữ',
      cccd: '034199001103',
      phone: '0914001103',
      permanentAddress: 'Phường Tiền Phong, TP. Thái Bình, Thái Bình',
      relationship: 'Người thuê',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2025-08-01',
      isHead: false,
    },
    // HH-0201 (3 người)
    {
      householdCode: 'HH-0201',
      fullName: 'Lê Hoàng Nam',
      dob: '1982-08-03',
      gender: 'Nam',
      cccd: '001082002201',
      phone: '0912002201',
      permanentAddress: 'P0201 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-05-20',
      isHead: true,
    },
    {
      householdCode: 'HH-0201',
      fullName: 'Nguyễn Thị Kim Dung',
      dob: '1985-12-11',
      gender: 'Nữ',
      cccd: '001185002202',
      phone: '0915002202',
      permanentAddress: 'P0201 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-05-20',
      isHead: false,
    },
    {
      householdCode: 'HH-0201',
      fullName: 'Lê Bảo An',
      dob: '2015-03-27',
      gender: 'Nữ',
      cccd: '001315002203',
      phone: null,
      permanentAddress: 'P0201 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-05-20',
      isHead: false,
    },
    // HH-0302 (2 người)
    {
      householdCode: 'HH-0302',
      fullName: 'Phạm Minh Đức',
      dob: '1990-01-19',
      gender: 'Nam',
      cccd: '001090003302',
      phone: '0912003302',
      permanentAddress: 'P0302 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-06-10',
      isHead: true,
    },
    {
      householdCode: 'HH-0302',
      fullName: 'Vũ Ngọc Diệp',
      dob: '1992-07-08',
      gender: 'Nữ',
      cccd: '001192003303',
      phone: '0916003303',
      permanentAddress: 'P0302 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-06-10',
      isHead: false,
    },
    // HH-0501 (2 người - THUE_NHA)
    {
      householdCode: 'HH-0501',
      fullName: 'Vũ Thị Thu Hà',
      dob: '1993-05-16',
      gender: 'Nữ',
      cccd: '036193005501',
      phone: '0912005501',
      permanentAddress: 'Xã Hải Bắc, Hải Hậu, Nam Định',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2025-11-12',
      isHead: true,
    },
    {
      householdCode: 'HH-0501',
      fullName: 'Nguyễn Thành Đạt',
      dob: '1992-10-25',
      gender: 'Nam',
      cccd: '036092005502',
      phone: '0917005502',
      permanentAddress: 'Xã Hải Bắc, Hải Hậu, Nam Định',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2025-11-12',
      isHead: false,
    },
    // HH-0702 (3 người)
    {
      householdCode: 'HH-0702',
      fullName: 'Đặng Quốc Bảo',
      dob: '1979-03-30',
      gender: 'Nam',
      cccd: '001079007702',
      phone: '0912007702',
      permanentAddress: 'P0702 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-08-18',
      isHead: true,
    },
    {
      householdCode: 'HH-0702',
      fullName: 'Lê Thị Thanh Tâm',
      dob: '1983-06-14',
      gender: 'Nữ',
      cccd: '001183007703',
      phone: '0918007703',
      permanentAddress: 'P0702 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-08-18',
      isHead: false,
    },
    {
      householdCode: 'HH-0702',
      fullName: 'Đặng Thị Minh Châu',
      dob: '2009-11-02',
      gender: 'Nữ',
      cccd: '001309007704',
      phone: null,
      permanentAddress: 'P0702 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-08-18',
      isHead: false,
    },
    // HH-1001 (2 người)
    {
      householdCode: 'HH-1001',
      fullName: 'Bùi Thị Ngọc Ánh',
      dob: '1988-09-09',
      gender: 'Nữ',
      cccd: '001188010001',
      phone: '0912010001',
      permanentAddress: 'P1001 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-09-01',
      isHead: true,
    },
    {
      householdCode: 'HH-1001',
      fullName: 'Bùi Văn Hải',
      dob: '1960-02-15',
      gender: 'Nam',
      cccd: '001060010002',
      phone: '0919010002',
      permanentAddress: 'P1001 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Bố/Mẹ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-09-01',
      isHead: false,
    },
    // HH-1202 (2 người - THUE_NHA)
    {
      householdCode: 'HH-1202',
      fullName: 'Hoàng Văn Khánh',
      dob: '1996-07-22',
      gender: 'Nam',
      cccd: '030096012002',
      phone: '0912012002',
      permanentAddress: 'Phường Lê Thanh Nghị, TP. Hải Dương',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-01-10',
      isHead: true,
    },
    {
      householdCode: 'HH-1202',
      fullName: 'Phạm Tiến Dũng',
      dob: '1996-12-03',
      gender: 'Nam',
      cccd: '030096012003',
      phone: '0911012003',
      permanentAddress: 'Huyện Kinh Môn, Hải Dương',
      relationship: 'Người thuê',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-01-10',
      isHead: false,
    },
    // HH-1501 (3 người)
    {
      householdCode: 'HH-1501',
      fullName: 'Ngô Thanh Tùng',
      dob: '1986-04-04',
      gender: 'Nam',
      cccd: '001086015001',
      phone: '0912015001',
      permanentAddress: 'P1501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-11-05',
      isHead: true,
    },
    {
      householdCode: 'HH-1501',
      fullName: 'Trần Thu Trang',
      dob: '1989-08-19',
      gender: 'Nữ',
      cccd: '001189015002',
      phone: '0921015002',
      permanentAddress: 'P1501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-11-05',
      isHead: false,
    },
    {
      householdCode: 'HH-1501',
      fullName: 'Ngô Gia Bảo',
      dob: '2016-05-12',
      gender: 'Nam',
      cccd: '001216015003',
      phone: null,
      permanentAddress: 'P1501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-11-05',
      isHead: false,
    },
    // HH-1802 (2 người)
    {
      householdCode: 'HH-1802',
      fullName: 'Đỗ Thị Kim Oanh',
      dob: '1984-10-10',
      gender: 'Nữ',
      cccd: '001184018002',
      phone: '0912018002',
      permanentAddress: 'P1802 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-01-22',
      isHead: true,
    },
    {
      householdCode: 'HH-1802',
      fullName: 'Lê Minh Hiếu',
      dob: '2005-09-14',
      gender: 'Nam',
      cccd: '001205018003',
      phone: '0922018003',
      permanentAddress: 'P1802 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-01-22',
      isHead: false,
    },
    // HH-2001 (2 người - THUE_NHA)
    {
      householdCode: 'HH-2001',
      fullName: 'Phan Anh Dũng',
      dob: '1994-03-11',
      gender: 'Nam',
      cccd: '040094020001',
      phone: '0912020001',
      permanentAddress: 'TP. Vinh, Nghệ An',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-02-15',
      isHead: true,
    },
    {
      householdCode: 'HH-2001',
      fullName: 'Nguyễn Thị Thảo Vy',
      dob: '1995-06-28',
      gender: 'Nữ',
      cccd: '040195020002',
      phone: '0923020002',
      permanentAddress: 'TP. Vinh, Nghệ An',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-02-15',
      isHead: false,
    },
    // HH-2202 (2 người)
    {
      householdCode: 'HH-2202',
      fullName: 'Lý Thị Hương Giang',
      dob: '1991-01-25',
      gender: 'Nữ',
      cccd: '001191022002',
      phone: '0912022002',
      permanentAddress: 'P2202 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-03-14',
      isHead: true,
    },
    {
      householdCode: 'HH-2202',
      fullName: 'Chu Văn Toàn',
      dob: '1990-05-07',
      gender: 'Nam',
      cccd: '001090022003',
      phone: '0924022003',
      permanentAddress: 'P2202 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-03-14',
      isHead: false,
    },
    // HH-2501 (3 người)
    {
      householdCode: 'HH-2501',
      fullName: 'Nguyễn Quang Huy',
      dob: '1983-11-17',
      gender: 'Nam',
      cccd: '001083025001',
      phone: '0912025001',
      permanentAddress: 'P2501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-04-09',
      isHead: true,
    },
    {
      householdCode: 'HH-2501',
      fullName: 'Đinh Thị Hồng Nhung',
      dob: '1986-04-20',
      gender: 'Nữ',
      cccd: '001186025002',
      phone: '0925025002',
      permanentAddress: 'P2501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-04-09',
      isHead: false,
    },
    {
      householdCode: 'HH-2501',
      fullName: 'Nguyễn Hà My',
      dob: '2014-08-30',
      gender: 'Nữ',
      cccd: '001314025003',
      phone: null,
      permanentAddress: 'P2501 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Con',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2025-04-09',
      isHead: false,
    },
    // HH-2802 (2 người - THUE_NHA)
    {
      householdCode: 'HH-2802',
      fullName: 'Trịnh Bảo Ngọc',
      dob: '1997-02-02',
      gender: 'Nữ',
      cccd: '038197028002',
      phone: '0912028002',
      permanentAddress: 'TP. Thanh Hóa, Thanh Hóa',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-03-01',
      isHead: true,
    },
    {
      householdCode: 'HH-2802',
      fullName: 'Lê Minh Anh',
      dob: '1998-09-12',
      gender: 'Nữ',
      cccd: '038198028003',
      phone: '0926028003',
      permanentAddress: 'TP. Thanh Hóa, Thanh Hóa',
      relationship: 'Người thuê',
      residenceType: ResidenceType.TAM_TRU,
      startDate: '2026-03-01',
      isHead: false,
    },
    // HH-3001 (2 người - Penthouse)
    {
      householdCode: 'HH-3001',
      fullName: 'Vương Đình Long',
      dob: '1976-12-01',
      gender: 'Nam',
      cccd: '001076030001',
      phone: '0912030001',
      permanentAddress: 'P3001 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Chủ hộ',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-01-20',
      isHead: true,
    },
    {
      householdCode: 'HH-3001',
      fullName: 'Nguyễn Thanh Bình',
      dob: '1978-05-19',
      gender: 'Nữ',
      cccd: '001178030002',
      phone: '0927030002',
      permanentAddress: 'P3001 Chung cư BlueMoon, Hà Đông, Hà Nội',
      relationship: 'Vợ/Chồng',
      residenceType: ResidenceType.THUONG_TRU,
      startDate: '2024-01-20',
      isHead: false,
    },
  ];

  const residentByCccd = new Map<
    string,
    {
      id: number;
      fullName: string;
      phone: string | null;
      relationship: string;
      householdId: number;
      householdCode: string;
      apartmentCode: string;
    }
  >();

  for (const r of residentsSpec) {
    const hh = householdMap.get(r.householdCode);
    if (!hh) continue;

    const saved = await prisma.resident.upsert({
      where: { cccd: r.cccd },
      update: {
        householdId: hh.id,
        fullName: r.fullName,
        dob: new Date(r.dob),
        gender: r.gender,
        phone: r.phone,
        backupPhone: r.backupPhone ?? null,
        permanentAddress: r.permanentAddress,
        relationship: r.relationship,
        residenceType: r.residenceType,
        startDate: new Date(r.startDate),
        isHead: r.isHead,
        isActive: true,
      },
      create: {
        householdId: hh.id,
        fullName: r.fullName,
        dob: new Date(r.dob),
        gender: r.gender,
        cccd: r.cccd,
        phone: r.phone,
        backupPhone: r.backupPhone ?? null,
        permanentAddress: r.permanentAddress,
        relationship: r.relationship,
        residenceType: r.residenceType,
        startDate: new Date(r.startDate),
        isHead: r.isHead,
        isActive: true,
      },
    });

    residentByCccd.set(r.cccd, {
      id: saved.id,
      fullName: saved.fullName,
      phone: saved.phone,
      relationship: saved.relationship,
      householdId: hh.id,
      householdCode: hh.householdCode,
      apartmentCode: hh.apartmentCode,
    });
  }

  // 6. 2 tài khoản Cư dân mẫu (RESIDENT) liên kết residentId
  const res1 = residentByCccd.get('001085001101');
  if (res1) {
    await prisma.user.upsert({
      where: { username: 'resident1' },
      update: {
        passwordHash: residentPasswordHash,
        fullName: res1.fullName,
        phone: res1.phone,
        role: Role.RESIDENT,
        isActive: true,
        residentId: res1.id,
      },
      create: {
        username: 'resident1',
        passwordHash: residentPasswordHash,
        fullName: res1.fullName,
        phone: res1.phone,
        role: Role.RESIDENT,
        isActive: true,
        residentId: res1.id,
      },
    });
  }

  const res2 = residentByCccd.get('034195001102');
  if (res2) {
    await prisma.user.upsert({
      where: { username: 'resident2' },
      update: {
        passwordHash: residentPasswordHash,
        fullName: res2.fullName,
        phone: res2.phone,
        role: Role.RESIDENT,
        isActive: true,
        residentId: res2.id,
      },
      create: {
        username: 'resident2',
        passwordHash: residentPasswordHash,
        fullName: res2.fullName,
        phone: res2.phone,
        role: Role.RESIDENT,
        isActive: true,
        residentId: res2.id,
      },
    });
  }

  // 7. Hóa đơn 2 tháng gần nhất cho 15 căn hộ đang có hộ sinh sống
  const now = new Date();
  const currMonth = now.getMonth() + 1;
  const currYear = now.getFullYear();
  const prev = getPreviousPeriod(currMonth, currYear);

  const householdsList = Array.from(householdMap.values());
  for (let i = 0; i < householdsList.length; i += 1) {
    const hh = householdsList[i];
    const managementFee = Math.round(hh.area * 10000);
    const parkingFee = 120000;
    const fixedFeeTotal = parkingFee;
    const fixedFeeDetails = JSON.stringify([
      {
        code: 'GUI_XE',
        name: 'Phí gửi xe',
        unit: 'hộ/tháng',
        unitPrice: 120000,
        calcType: 'FIXED',
        amount: parkingFee,
      },
    ]);

    const prevElecOld = 120 + i * 25;
    const prevElecUsage = 140 + i * 10;
    const prevElecNew = prevElecOld + prevElecUsage;
    const prevElecTotal = prevElecUsage * 3500;

    const prevWaterOld = 18 + i * 3;
    const prevWaterUsage = 10 + (i % 5);
    const prevWaterNew = prevWaterOld + prevWaterUsage;
    const prevWaterTotal = prevWaterUsage * 15000;

    const prevTotal =
      managementFee + prevElecTotal + prevWaterTotal + fixedFeeTotal;
    const prevCode = `HD-${prev.year}${String(prev.month).padStart(2, '0')}-${hh.apartmentCode}`;
    const prevDueDate = new Date(
      `${prev.year}-${String(prev.month).padStart(2, '0')}-20`,
    );

    await prisma.invoice.upsert({
      where: {
        apartmentId_month_year: {
          apartmentId: hh.apartmentId,
          month: prev.month,
          year: prev.year,
        },
      },
      update: {
        householdId: hh.id,
        managementFee,
        areaSnapshot: hh.area,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: prevTotal,
      },
      create: {
        invoiceCode: prevCode,
        apartmentId: hh.apartmentId,
        householdId: hh.id,
        month: prev.month,
        year: prev.year,
        managementFee,
        areaSnapshot: hh.area,
        electricOld: prevElecOld,
        electricNew: prevElecNew,
        electricUsage: prevElecUsage,
        electricUnitPrice: 3500,
        electricTotal: prevElecTotal,
        waterOld: prevWaterOld,
        waterNew: prevWaterNew,
        waterUsage: prevWaterUsage,
        waterUnitPrice: 15000,
        waterTotal: prevWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: prevTotal,
        dueDate: prevDueDate,
        status: InvoiceStatus.DA_THANH_TOAN,
        paymentMethod:
          i % 2 === 0 ? PaymentMethod.CHUYEN_KHOAN : PaymentMethod.TIEN_MAT,
        paidAt: new Date(
          `${prev.year}-${String(prev.month).padStart(2, '0')}-18T10:15:00Z`,
        ),
      },
    });

    const currElecUsage = 155 + i * 12;
    const currElecNew = prevElecNew + currElecUsage;
    const currElecTotal = currElecUsage * 3500;

    const currWaterUsage = 11 + (i % 6);
    const currWaterNew = prevWaterNew + currWaterUsage;
    const currWaterTotal = currWaterUsage * 15000;

    const currTotal =
      managementFee + currElecTotal + currWaterTotal + fixedFeeTotal;
    const currCode = `HD-${currYear}${String(currMonth).padStart(2, '0')}-${hh.apartmentCode}`;
    const isPaid = i < 6;
    // Cho một số hộ chưa đóng bị quá hạn (hạn mùng 05) để kiểm thử báo cáo nợ đọng
    const dueDay = i >= 6 && i < 10 ? '05' : '20';
    const currDueDate = new Date(
      `${currYear}-${String(currMonth).padStart(2, '0')}-${dueDay}`,
    );

    await prisma.invoice.upsert({
      where: {
        apartmentId_month_year: {
          apartmentId: hh.apartmentId,
          month: currMonth,
          year: currYear,
        },
      },
      update: {
        householdId: hh.id,
        managementFee,
        areaSnapshot: hh.area,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: currTotal,
      },
      create: {
        invoiceCode: currCode,
        apartmentId: hh.apartmentId,
        householdId: hh.id,
        month: currMonth,
        year: currYear,
        managementFee,
        areaSnapshot: hh.area,
        electricOld: prevElecNew,
        electricNew: currElecNew,
        electricUsage: currElecUsage,
        electricUnitPrice: 3500,
        electricTotal: currElecTotal,
        waterOld: prevWaterNew,
        waterNew: currWaterNew,
        waterUsage: currWaterUsage,
        waterUnitPrice: 15000,
        waterTotal: currWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: currTotal,
        dueDate: currDueDate,
        status: isPaid
          ? InvoiceStatus.DA_THANH_TOAN
          : InvoiceStatus.CHUA_THANH_TOAN,
        paymentMethod: isPaid
          ? i % 2 === 0
            ? PaymentMethod.CHUYEN_KHOAN
            : PaymentMethod.TIEN_MAT
          : null,
        paidAt: isPaid ? new Date() : null,
      },
    });
  }

  // 8. 2 đợt Đóng góp & Quỹ tự nguyện + 10 lượt ủng hộ mẫu
  const campaignsSpec = [
    {
      code: 'QUY-VI-NGUOI-NGHEO-2026',
      title: 'Ủng hộ Quỹ Vì người nghèo năm 2026',
      organizer: 'BQT phối hợp Tổ dân phố & UBND Phường',
      description:
        'Vận động các hộ gia đình và cư dân chung cư BlueMoon chung tay hỗ trợ các gia đình có hoàn cảnh khó khăn trên địa bàn phường năm 2026.',
      suggestedAmount: 200000,
      startDate: new Date('2026-10-01'),
      endDate: new Date('2026-12-31'),
      status: CampaignStatus.DANG_MO,
    },
    {
      code: 'QUY-BIEN-DAO-2026',
      title: 'Quỹ Vì biển đảo Việt Nam 2026',
      organizer: 'Ủy ban MTTQ Phường & BQT Chung cư BlueMoon',
      description:
        'Đợt quyên góp tự nguyện hướng về chiến sĩ và nhân dân vùng biển đảo Tổ quốc năm 2026.',
      suggestedAmount: 300000,
      startDate: new Date('2026-06-01'),
      endDate: new Date('2026-08-31'),
      status: CampaignStatus.DA_DONG,
    },
  ];

  const campaignMap = new Map<string, { id: number; code: string }>();
  for (const camp of campaignsSpec) {
    const savedCampaign = await prisma.contributionCampaign.upsert({
      where: { code: camp.code },
      update: {
        title: camp.title,
        organizer: camp.organizer,
        description: camp.description,
        suggestedAmount: camp.suggestedAmount,
        startDate: camp.startDate,
        endDate: camp.endDate,
        status: camp.status,
      },
      create: camp,
    });
    campaignMap.set(savedCampaign.code, {
      id: savedCampaign.id,
      code: savedCampaign.code,
    });
  }

  // 10 lượt đóng góp mẫu (gồm cả Chủ hộ và thành viên khác trong hộ; HH-0101 ủng hộ 2 lần)
  const contributionsSpec: Array<{
    campaignCode: string;
    residentCccd: string;
    amount: number;
    paymentMethod: PaymentMethod;
    contributedAt: string;
    note: string | null;
  }> = [
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001085001101', // Nguyễn Văn Hùng (Chủ hộ HH-0101 / P0101) - Lần 1
      amount: 500000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-10-05T09:15:00Z',
      note: 'Ủng hộ đợt 1 đại diện hộ gia đình',
    },
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001187001102', // Phạm Thị Lan Hương (Vợ/Chồng HH-0101 / P0101) - Lần 2 cùng hộ
      amount: 300000,
      paymentMethod: PaymentMethod.TIEN_MAT,
      contributedAt: '2026-10-18T15:30:00Z',
      note: 'Ủng hộ thêm lần 2 cùng hộ HH-0101',
    },
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001185002202', // Nguyễn Thị Kim Dung (Vợ/Chồng HH-0201 / P0201)
      amount: 200000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-10-08T10:00:00Z',
      note: 'Ủng hộ Quỹ Vì người nghèo',
    },
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001090003302', // Phạm Minh Đức (Chủ hộ HH-0302 / P0302)
      amount: 200000,
      paymentMethod: PaymentMethod.TIEN_MAT,
      contributedAt: '2026-10-12T17:20:00Z',
      note: null,
    },
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001060010002', // Bùi Văn Hải (Bố/Mẹ HH-1001 / P1001)
      amount: 500000,
      paymentMethod: PaymentMethod.TIEN_MAT,
      contributedAt: '2026-10-21T08:45:00Z',
      note: 'Đóng góp trực tiếp tại văn phòng BQT',
    },
    {
      campaignCode: 'QUY-VI-NGUOI-NGHEO-2026',
      residentCccd: '001076030001', // Vương Đình Long (Chủ hộ HH-3001 / P3001)
      amount: 1000000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-11-02T14:10:00Z',
      note: 'Ủng hộ quỹ phường 2026',
    },
    {
      campaignCode: 'QUY-BIEN-DAO-2026',
      residentCccd: '001079007702', // Đặng Quốc Bảo (Chủ hộ HH-0702 / P0702)
      amount: 500000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-06-10T09:00:00Z',
      note: 'Hưởng ứng phong trào biển đảo',
    },
    {
      campaignCode: 'QUY-BIEN-DAO-2026',
      residentCccd: '001189015002', // Trần Thu Trang (Vợ/Chồng HH-1501 / P1501)
      amount: 300000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-06-15T11:25:00Z',
      note: null,
    },
    {
      campaignCode: 'QUY-BIEN-DAO-2026',
      residentCccd: '001205018003', // Lê Minh Hiếu (Con HH-1802 / P1802)
      amount: 200000,
      paymentMethod: PaymentMethod.TIEN_MAT,
      contributedAt: '2026-07-01T16:40:00Z',
      note: 'Thành viên trẻ đóng góp ủng hộ',
    },
    {
      campaignCode: 'QUY-BIEN-DAO-2026',
      residentCccd: '001083025001', // Nguyễn Quang Huy (Chủ hộ HH-2501 / P2501)
      amount: 500000,
      paymentMethod: PaymentMethod.CHUYEN_KHOAN,
      contributedAt: '2026-07-18T10:30:00Z',
      note: 'Ủng hộ Quỹ Vì biển đảo Việt Nam',
    },
  ];

  for (const item of contributionsSpec) {
    const campaign = campaignMap.get(item.campaignCode);
    const resident = residentByCccd.get(item.residentCccd);
    if (!campaign || !resident) continue;

    const contributedDate = new Date(item.contributedAt);
    const existingRecord = await prisma.contributionRecord.findFirst({
      where: {
        campaignId: campaign.id,
        residentId: resident.id,
        contributedAt: contributedDate,
      },
      select: { id: true },
    });

    await prisma.contributionRecord.upsert({
      where: { id: existingRecord?.id ?? 0 },
      update: {
        householdId: resident.householdId,
        residentId: resident.id,
        apartmentCode: resident.apartmentCode,
        householdCode: resident.householdCode,
        contributorName: resident.fullName,
        relationship: resident.relationship,
        amount: item.amount,
        paymentMethod: item.paymentMethod,
        contributedAt: contributedDate,
        note: item.note,
      },
      create: {
        campaignId: campaign.id,
        householdId: resident.householdId,
        residentId: resident.id,
        apartmentCode: resident.apartmentCode,
        householdCode: resident.householdCode,
        contributorName: resident.fullName,
        relationship: resident.relationship,
        amount: item.amount,
        paymentMethod: item.paymentMethod,
        contributedAt: contributedDate,
        note: item.note,
      },
    });
  }

  console.log(
    '✅ Seed dữ liệu mẫu Khu chung cư BlueMoon 30 tầng hoàn tất (60 căn hộ, 15 hộ gia đình, 35 cư dân, 30 hóa đơn, 2 quỹ tự nguyện & 10 lượt ủng hộ)!',
  );
}

main()
  .catch((error) => {
    console.error('❌ Lỗi khi seed dữ liệu:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
