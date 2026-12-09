import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as bcrypt from 'bcrypt';
import {
  FeeType,
  Household,
  PaymentStatus,
  PrismaClient,
  ResidentStatus,
  Role,
  RoomStatus,
  VehicleType,
} from '../generated/prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Bắt đầu nạp dữ liệu mẫu BlueMoon...');

  // 1. Tạo 2 tài khoản Ban quản trị (mật khẩu mặc định: 123456)
  const passwordHash = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {
      passwordHash,
      fullName: 'Nguyễn Minh Tuấn',
      phone: '0901234567',
      role: Role.ADMIN_BQT,
    },
    create: {
      username: 'admin',
      passwordHash,
      fullName: 'Nguyễn Minh Tuấn',
      phone: '0901234567',
      role: Role.ADMIN_BQT,
    },
  });

  const thungan = await prisma.user.upsert({
    where: { username: 'thungan' },
    update: {
      passwordHash,
      fullName: 'Lê Thị Thu Ngân',
      phone: '0912345678',
      role: Role.STAFF_BQT,
    },
    create: {
      username: 'thungan',
      passwordHash,
      fullName: 'Lê Thị Thu Ngân',
      phone: '0912345678',
      role: Role.STAFF_BQT,
    },
  });

  await prisma.user.upsert({
    where: { username: 'staff' },
    update: {
      passwordHash,
      fullName: 'Trần Văn Nhân Viên',
      phone: '0912345679',
      role: Role.STAFF_BQT,
    },
    create: {
      username: 'staff',
      passwordHash,
      fullName: 'Trần Văn Nhân Viên',
      phone: '0912345679',
      role: Role.STAFF_BQT,
    },
  });

  // 2. Tạo 10 hộ gia đình mẫu trải đều 30 tầng chung cư BlueMoon
  const householdsData = [
    {
      apartmentCode: 'K101',
      floor: 1,
      areaM2: 55.0,
      ownerName: 'Nguyễn Văn An',
      phone: '0912345001',
    },
    {
      apartmentCode: 'K102',
      floor: 1,
      areaM2: 62.5,
      ownerName: 'Trần Thị Bích',
      phone: '0912345002',
    },
    {
      apartmentCode: 'P601',
      floor: 6,
      areaM2: 75.0,
      ownerName: 'Lê Hoàng Nam',
      phone: '0987654003',
    },
    {
      apartmentCode: 'P602',
      floor: 6,
      areaM2: 82.5,
      ownerName: 'Phạm Minh Đức',
      phone: '0987654004',
    },
    {
      apartmentCode: 'P1001',
      floor: 10,
      areaM2: 90.0,
      ownerName: 'Hoàng Thị Lan',
      phone: '0903456005',
    },
    {
      apartmentCode: 'P1205',
      floor: 12,
      areaM2: 96.0,
      ownerName: 'Vũ Quốc Hùng',
      phone: '0903456006',
    },
    {
      apartmentCode: 'P1804',
      floor: 18,
      areaM2: 105.0,
      ownerName: 'Đặng Thu Hà',
      phone: '0934567007',
    },
    {
      apartmentCode: 'P2408',
      floor: 24,
      areaM2: 112.5,
      ownerName: 'Bùi Anh Tuấn',
      phone: '0934567008',
    },
    {
      apartmentCode: 'P2802',
      floor: 28,
      areaM2: 120.0,
      ownerName: 'Đỗ Ngọc Mai',
      phone: '0978123009',
    },
    {
      apartmentCode: 'PH3001',
      floor: 30,
      areaM2: 180.0,
      ownerName: 'Ngô Gia Bảo',
      phone: '0968999010',
    },
  ];

  const households: Household[] = [];
  for (const h of householdsData) {
    const record = await prisma.household.upsert({
      where: { apartmentCode: h.apartmentCode },
      update: {
        floor: h.floor,
        areaM2: h.areaM2,
        ownerName: h.ownerName,
        phone: h.phone,
      },
      create: h,
    });
    households.push(record);
  }

  const householdByCode = new Map(
    households.map((h) => [h.apartmentCode, h]),
  );

  // 3. Tạo 25 nhân khẩu mẫu phân bổ vào 10 hộ trên
  const addDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
  };

  const residentsData: Array<{
    apartmentCode: string;
    fullName: string;
    dob: Date;
    cccd: string | null;
    gender: string;
    relationship: string;
    status: ResidentStatus;
    note?: string;
    tempResidenceEndDate?: Date | null;
  }> = [
    // K101 (2)
    {
      apartmentCode: 'K101',
      fullName: 'Nguyễn Văn An',
      dob: new Date('1980-03-15'),
      cccd: '001080001001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'K101',
      fullName: 'Nguyễn Thị Hương',
      dob: new Date('1983-07-20'),
      cccd: '001183001002',
      gender: 'Nữ',
      relationship: 'Vợ',
      status: ResidentStatus.THUONG_TRU,
    },
    // K102 (2)
    {
      apartmentCode: 'K102',
      fullName: 'Trần Thị Bích',
      dob: new Date('1985-11-02'),
      cccd: '001185002001',
      gender: 'Nữ',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'K102',
      fullName: 'Trần Minh Khang',
      dob: new Date('2019-05-10'),
      cccd: null,
      gender: 'Nam',
      relationship: 'Con',
      status: ResidentStatus.THUONG_TRU,
      note: 'Trẻ nhỏ chưa đến tuổi cấp CCCD',
    },
    // P601 (3)
    {
      apartmentCode: 'P601',
      fullName: 'Lê Hoàng Nam',
      dob: new Date('1988-01-22'),
      cccd: '001088003001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P601',
      fullName: 'Nguyễn Thu Trang',
      dob: new Date('1990-09-14'),
      cccd: '001190003002',
      gender: 'Nữ',
      relationship: 'Vợ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P601',
      fullName: 'Lê Bảo An',
      dob: new Date('2021-04-08'),
      cccd: null,
      gender: 'Nữ',
      relationship: 'Con',
      status: ResidentStatus.THUONG_TRU,
      note: 'Trẻ nhỏ chưa cấp CCCD',
    },
    // P602 (3)
    {
      apartmentCode: 'P602',
      fullName: 'Phạm Minh Đức',
      dob: new Date('1979-06-18'),
      cccd: '001079004001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P602',
      fullName: 'Đinh Thị Lan Anh',
      dob: new Date('1982-12-03'),
      cccd: '001182004002',
      gender: 'Nữ',
      relationship: 'Vợ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P602',
      fullName: 'Phạm Gia Huy',
      dob: new Date('2004-08-25'),
      cccd: '001204004003',
      gender: 'Nam',
      relationship: 'Con',
      status: ResidentStatus.TAM_VANG,
      note: 'Đi học đại học tại TP.HCM',
    },
    // P1001 (3)
    {
      apartmentCode: 'P1001',
      fullName: 'Hoàng Thị Lan',
      dob: new Date('1975-04-11'),
      cccd: '001175005001',
      gender: 'Nữ',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P1001',
      fullName: 'Nguyễn Đức Thịnh',
      dob: new Date('1974-10-30'),
      cccd: '001074005002',
      gender: 'Nam',
      relationship: 'Chồng',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P1001',
      fullName: 'Hoàng Minh Quân',
      dob: new Date('2002-02-19'),
      cccd: '001202005003',
      gender: 'Nam',
      relationship: 'Con',
      status: ResidentStatus.TAM_VANG,
      note: 'Công tác ngắn hạn tại Đà Nẵng',
    },
    // P1205 (2)
    {
      apartmentCode: 'P1205',
      fullName: 'Vũ Quốc Hùng',
      dob: new Date('1986-07-07'),
      cccd: '001086006001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P1205',
      fullName: 'Vũ Thảo Vy',
      dob: new Date('2018-09-12'),
      cccd: null,
      gender: 'Nữ',
      relationship: 'Con',
      status: ResidentStatus.THUONG_TRU,
      note: 'Trẻ nhỏ chưa cấp CCCD',
    },
    // P1804 (3)
    {
      apartmentCode: 'P1804',
      fullName: 'Đặng Thu Hà',
      dob: new Date('1991-03-28'),
      cccd: '001191007001',
      gender: 'Nữ',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P1804',
      fullName: 'Trần Hải Đăng',
      dob: new Date('1990-11-15'),
      cccd: '001090007002',
      gender: 'Nam',
      relationship: 'Chồng',
      status: ResidentStatus.TAM_TRU,
      note: 'Đăng ký tạm trú dài hạn',
      tempResidenceEndDate: addDays(5),
    },
    {
      apartmentCode: 'P1804',
      fullName: 'Đặng Khánh Linh',
      dob: new Date('2022-06-01'),
      cccd: null,
      gender: 'Nữ',
      relationship: 'Con',
      status: ResidentStatus.THUONG_TRU,
      note: 'Trẻ nhỏ chưa cấp CCCD',
    },
    // P2408 (2)
    {
      apartmentCode: 'P2408',
      fullName: 'Bùi Anh Tuấn',
      dob: new Date('1984-05-05'),
      cccd: '001084008001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P2408',
      fullName: 'Nguyễn Ngọc Diệp',
      dob: new Date('1995-08-17'),
      cccd: '001195008002',
      gender: 'Nữ',
      relationship: 'Người thuê',
      status: ResidentStatus.TAM_TRU,
      note: 'Thuê căn hộ làm việc tại Hà Nội',
      tempResidenceEndDate: addDays(10),
    },
    // P2802 (2)
    {
      apartmentCode: 'P2802',
      fullName: 'Đỗ Ngọc Mai',
      dob: new Date('1992-01-09'),
      cccd: '001192009001',
      gender: 'Nữ',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'P2802',
      fullName: 'Lê Quang Vinh',
      dob: new Date('1991-04-22'),
      cccd: '001091009002',
      gender: 'Nam',
      relationship: 'Bạn cùng nhà',
      status: ResidentStatus.TAM_TRU,
      note: 'Tạm trú theo hợp đồng thuê',
    },
    // PH3001 (3)
    {
      apartmentCode: 'PH3001',
      fullName: 'Ngô Gia Bảo',
      dob: new Date('1976-12-24'),
      cccd: '001076010001',
      gender: 'Nam',
      relationship: 'Chủ hộ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'PH3001',
      fullName: 'Trương Mỹ Linh',
      dob: new Date('1980-02-14'),
      cccd: '001180010002',
      gender: 'Nữ',
      relationship: 'Vợ',
      status: ResidentStatus.THUONG_TRU,
    },
    {
      apartmentCode: 'PH3001',
      fullName: 'Ngô Gia Hân',
      dob: new Date('2006-10-05'),
      cccd: '001306010003',
      gender: 'Nữ',
      relationship: 'Con',
      status: ResidentStatus.TAM_VANG,
      note: 'Tham gia chương trình trao đổi học sinh',
    },
  ];

  for (const r of residentsData) {
    const household = householdByCode.get(r.apartmentCode);
    if (!household) continue;

    if (r.cccd) {
      await prisma.resident.upsert({
        where: { cccd: r.cccd },
        update: {
          householdId: household.id,
          fullName: r.fullName,
          dob: r.dob,
          gender: r.gender,
          relationship: r.relationship,
          status: r.status,
          note: r.note ?? null,
          tempResidenceEndDate: r.tempResidenceEndDate ?? null,
        },
        create: {
          householdId: household.id,
          fullName: r.fullName,
          dob: r.dob,
          cccd: r.cccd,
          gender: r.gender,
          relationship: r.relationship,
          status: r.status,
          note: r.note ?? null,
          tempResidenceEndDate: r.tempResidenceEndDate ?? null,
        },
      });
    } else {
      const existingChild = await prisma.resident.findFirst({
        where: {
          householdId: household.id,
          fullName: r.fullName,
          dob: r.dob,
        },
      });
      if (existingChild) {
        await prisma.resident.update({
          where: { id: existingChild.id },
          data: {
            gender: r.gender,
            relationship: r.relationship,
            status: r.status,
            note: r.note ?? null,
          },
        });
      } else {
        await prisma.resident.create({
          data: {
            householdId: household.id,
            fullName: r.fullName,
            dob: r.dob,
            cccd: null,
            gender: r.gender,
            relationship: r.relationship,
            status: r.status,
            note: r.note ?? null,
          },
        });
      }
    }
  }

  // Hàm helper upsert đợt thu theo title
  async function upsertCampaign(data: {
    title: string;
    feeType: FeeType;
    unitPrice: number;
    isMandatory: boolean;
    startDate: Date;
    dueDate: Date;
    createdById: number;
  }) {
    const existing = await prisma.feeCampaign.findFirst({
      where: { title: data.title },
    });
    if (existing) {
      return prisma.feeCampaign.update({
        where: { id: existing.id },
        data,
      });
    }
    return prisma.feeCampaign.create({ data });
  }

  // 4. Tạo sẵn 3 đợt thu mẫu
  // Đợt 1: Phí quản lý chung cư Tháng 11/2026 (7000 đ/m2, 7 DA_DONG, 3 CHUA_DONG)
  const campaignQuanLy = await upsertCampaign({
    title: 'Phí quản lý chung cư Tháng 11/2026',
    feeType: FeeType.PHI_QUAN_LY,
    unitPrice: 7000,
    isMandatory: true,
    startDate: new Date('2026-11-01T00:00:00.000Z'),
    dueDate: new Date('2026-11-15T23:59:59.000Z'),
    createdById: admin.id,
  });

  for (let i = 0; i < households.length; i++) {
    const h = households[i];
    const amountDue = Number(h.areaM2) * 7000;
    const isPaid = i < 7;

    await prisma.feeRecord.upsert({
      where: {
        householdId_campaignId: {
          householdId: h.id,
          campaignId: campaignQuanLy.id,
        },
      },
      update: {
        amountDue,
        amountPaid: isPaid ? amountDue : 0,
        status: isPaid ? PaymentStatus.DA_DONG : PaymentStatus.CHUA_DONG,
        paidAt: isPaid ? new Date(`2026-11-0${i + 2}T09:30:00.000Z`) : null,
        collectorId: isPaid ? thungan.id : null,
      },
      create: {
        householdId: h.id,
        campaignId: campaignQuanLy.id,
        amountDue,
        amountPaid: isPaid ? amountDue : 0,
        status: isPaid ? PaymentStatus.DA_DONG : PaymentStatus.CHUA_DONG,
        paidAt: isPaid ? new Date(`2026-11-0${i + 2}T09:30:00.000Z`) : null,
        collectorId: isPaid ? thungan.id : null,
      },
    });
  }

  // Đợt 2: Phí dịch vụ chung cư Tháng 11/2026 (5000 đ/m2, 6 DA_DONG, 4 CHUA_DONG)
  const campaignDichVu = await upsertCampaign({
    title: 'Phí dịch vụ chung cư Tháng 11/2026',
    feeType: FeeType.PHI_DICH_VU,
    unitPrice: 5000,
    isMandatory: true,
    startDate: new Date('2026-11-01T00:00:00.000Z'),
    dueDate: new Date('2026-11-15T23:59:59.000Z'),
    createdById: admin.id,
  });

  for (let i = 0; i < households.length; i++) {
    const h = households[i];
    const amountDue = Number(h.areaM2) * 5000;
    const isPaid = i < 6;

    await prisma.feeRecord.upsert({
      where: {
        householdId_campaignId: {
          householdId: h.id,
          campaignId: campaignDichVu.id,
        },
      },
      update: {
        amountDue,
        amountPaid: isPaid ? amountDue : 0,
        status: isPaid ? PaymentStatus.DA_DONG : PaymentStatus.CHUA_DONG,
        paidAt: isPaid ? new Date(`2026-11-0${i + 3}T14:15:00.000Z`) : null,
        collectorId: isPaid ? thungan.id : null,
      },
      create: {
        householdId: h.id,
        campaignId: campaignDichVu.id,
        amountDue,
        amountPaid: isPaid ? amountDue : 0,
        status: isPaid ? PaymentStatus.DA_DONG : PaymentStatus.CHUA_DONG,
        paidAt: isPaid ? new Date(`2026-11-0${i + 3}T14:15:00.000Z`) : null,
        collectorId: isPaid ? thungan.id : null,
      },
    });
  }

  // Đợt 3: Quỹ Vì người nghèo & Biển đảo năm 2026 (5 hộ ủng hộ 50.000đ - 200.000đ)
  const campaignTuNguyen = await upsertCampaign({
    title: 'Quỹ Vì người nghèo & Biển đảo năm 2026',
    feeType: FeeType.QUY_TU_NGUYEN,
    unitPrice: 0,
    isMandatory: false,
    startDate: new Date('2026-11-01T00:00:00.000Z'),
    dueDate: new Date('2026-11-30T23:59:59.000Z'),
    createdById: admin.id,
  });

  const voluntaryDonations = [
    { apartmentCode: 'K101', amount: 100000, paidAt: new Date('2026-11-05T10:00:00.000Z') },
    { apartmentCode: 'P601', amount: 50000, paidAt: new Date('2026-11-06T15:20:00.000Z') },
    { apartmentCode: 'P1001', amount: 150000, paidAt: new Date('2026-11-07T08:45:00.000Z') },
    { apartmentCode: 'P1804', amount: 100000, paidAt: new Date('2026-11-08T16:10:00.000Z') },
    { apartmentCode: 'PH3001', amount: 200000, paidAt: new Date('2026-11-10T11:30:00.000Z') },
  ];

  for (const donation of voluntaryDonations) {
    const h = householdByCode.get(donation.apartmentCode);
    if (!h) continue;

    await prisma.feeRecord.upsert({
      where: {
        householdId_campaignId: {
          householdId: h.id,
          campaignId: campaignTuNguyen.id,
        },
      },
      update: {
        amountDue: donation.amount,
        amountPaid: donation.amount,
        status: PaymentStatus.DA_DONG,
        paidAt: donation.paidAt,
        collectorId: thungan.id,
      },
      create: {
        householdId: h.id,
        campaignId: campaignTuNguyen.id,
        amountDue: donation.amount,
        amountPaid: donation.amount,
        status: PaymentStatus.DA_DONG,
        paidAt: donation.paidAt,
        collectorId: thungan.id,
      },
    });
  }

  // 5. Tạo 12 phương tiện mẫu (XE_MAY và O_TO) cho các hộ gia đình (v2.0)
  const vehiclesData: Array<{
    apartmentCode: string;
    vehicleType: VehicleType;
    licensePlate: string;
    brand: string;
    isActive: boolean;
  }> = [
    {
      apartmentCode: 'K101',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29E1-101.11',
      brand: 'Honda Vision',
      isActive: true,
    },
    {
      apartmentCode: 'K102',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29B1-202.34',
      brand: 'Yamaha Janus',
      isActive: true,
    },
    {
      apartmentCode: 'P601',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29D2-305.67',
      brand: 'Honda Air Blade',
      isActive: true,
    },
    {
      apartmentCode: 'P601',
      vehicleType: VehicleType.O_TO,
      licensePlate: '30H-456.78',
      brand: 'Toyota Vios',
      isActive: true,
    },
    {
      apartmentCode: 'P602',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29C1-602.89',
      brand: 'Honda SH 150i',
      isActive: true,
    },
    {
      apartmentCode: 'P1001',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29H1-778.90',
      brand: 'Honda Lead',
      isActive: true,
    },
    {
      apartmentCode: 'P1001',
      vehicleType: VehicleType.O_TO,
      licensePlate: '30K-100.25',
      brand: 'Mazda CX-5',
      isActive: true,
    },
    {
      apartmentCode: 'P1205',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29G1-125.45',
      brand: 'VinFast Klara S',
      isActive: true,
    },
    {
      apartmentCode: 'P1804',
      vehicleType: VehicleType.O_TO,
      licensePlate: '30G-884.12',
      brand: 'Kia Seltos',
      isActive: true,
    },
    {
      apartmentCode: 'P2408',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29L1-248.66',
      brand: 'Honda Wave Alpha',
      isActive: true,
    },
    {
      apartmentCode: 'P2802',
      vehicleType: VehicleType.XE_MAY,
      licensePlate: '29M1-280.99',
      brand: 'Vespa Primavera',
      isActive: true,
    },
    {
      apartmentCode: 'PH3001',
      vehicleType: VehicleType.O_TO,
      licensePlate: '30A-999.99',
      brand: 'Mercedes-Benz GLC 300',
      isActive: true,
    },
  ];

  for (const v of vehiclesData) {
    const h = householdByCode.get(v.apartmentCode);
    if (!h) continue;

    await prisma.vehicle.upsert({
      where: { licensePlate: v.licensePlate },
      update: {
        householdId: h.id,
        vehicleType: v.vehicleType,
        brand: v.brand,
        isActive: v.isActive,
      },
      create: {
        householdId: h.id,
        vehicleType: v.vehicleType,
        licensePlate: v.licensePlate,
        brand: v.brand,
        isActive: v.isActive,
      },
    });
  }

  // 7. Tạo 12 phòng mẫu (FT-01) đa dạng tầng, 3 địa chỉ cơ sở, giá 2.500.000đ - 6.500.000đ
  const roomsData: Array<{
    roomCode: string;
    address: string;
    floor: number;
    basePrice: number;
    status: RoomStatus;
  }> = [
    {
      roomCode: 'P101',
      address: 'Cơ sở 1 - Tòa A BlueMoon',
      floor: 1,
      basePrice: 2500000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'P102',
      address: 'Cơ sở 1 - Tòa A BlueMoon',
      floor: 1,
      basePrice: 2800000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'P205',
      address: 'Cơ sở 1 - Tòa A BlueMoon',
      floor: 2,
      basePrice: 3200000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'P308',
      address: 'Cơ sở 1 - Tòa A BlueMoon',
      floor: 3,
      basePrice: 3500000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'B201',
      address: 'Cơ sở 2 - Tòa B BlueMoon',
      floor: 2,
      basePrice: 3800000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'B402',
      address: 'Cơ sở 2 - Tòa B BlueMoon',
      floor: 4,
      basePrice: 4200000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'B506',
      address: 'Cơ sở 2 - Tòa B BlueMoon',
      floor: 5,
      basePrice: 4500000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'B809',
      address: 'Cơ sở 2 - Tòa B BlueMoon',
      floor: 8,
      basePrice: 4900000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'C103',
      address: 'Cơ sở 3 - Khu Dịch vụ BlueMoon',
      floor: 1,
      basePrice: 5200000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'C304',
      address: 'Cơ sở 3 - Khu Dịch vụ BlueMoon',
      floor: 3,
      basePrice: 5600000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'C601',
      address: 'Cơ sở 3 - Khu Dịch vụ BlueMoon',
      floor: 6,
      basePrice: 6000000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'C1002',
      address: 'Cơ sở 3 - Khu Dịch vụ BlueMoon',
      floor: 10,
      basePrice: 6500000,
      status: RoomStatus.CON_TRONG,
    },
  ];

  for (const room of roomsData) {
    await prisma.room.upsert({
      where: { roomCode: room.roomCode },
      update: {
        address: room.address,
        floor: room.floor,
        basePrice: room.basePrice,
        status: room.status,
      },
      create: {
        roomCode: room.roomCode,
        address: room.address,
        floor: room.floor,
        basePrice: room.basePrice,
        status: room.status,
      },
    });
  }

  console.log('✅ Seed dữ liệu mẫu BlueMoon hoàn tất!');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi seed dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
