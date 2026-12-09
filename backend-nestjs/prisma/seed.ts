import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as bcrypt from 'bcrypt';
import {
  InvoiceStatus,
  PaymentMethod,
  PrismaClient,
  Role,
  RoomStatus,
} from '../generated/prisma/client';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Bắt đầu nạp dữ liệu mẫu Hệ thống Quản lý Nhà trọ BlueMoon...');

  // 1. Tạo tài khoản Ban quản trị & Nhân viên (admin: Admin@123, staff: 123456)
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const staffPasswordHash = await bcrypt.hash('123456', 10);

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

  // 2. Tạo 12 phòng mẫu (FT-01) đa dạng tầng, 3 địa chỉ cơ sở
  const roomsData: Array<{
    roomCode: string;
    address: string;
    floor: number;
    basePrice: number;
    status: RoomStatus;
  }> = [
    {
      roomCode: 'P101',
      address: 'Cơ sở 1 - 12 Nguyễn Trãi, Thanh Xuân',
      floor: 1,
      basePrice: 2500000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'P102',
      address: 'Cơ sở 1 - 12 Nguyễn Trãi, Thanh Xuân',
      floor: 1,
      basePrice: 2800000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'P205',
      address: 'Cơ sở 1 - 12 Nguyễn Trãi, Thanh Xuân',
      floor: 2,
      basePrice: 3200000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'P308',
      address: 'Cơ sở 1 - 12 Nguyễn Trãi, Thanh Xuân',
      floor: 3,
      basePrice: 3500000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'B201',
      address: 'Cơ sở 2 - 45 Chùa Láng, Đống Đa',
      floor: 2,
      basePrice: 3800000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'B402',
      address: 'Cơ sở 2 - 45 Chùa Láng, Đống Đa',
      floor: 4,
      basePrice: 4200000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'B506',
      address: 'Cơ sở 2 - 45 Chùa Láng, Đống Đa',
      floor: 5,
      basePrice: 4500000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'B809',
      address: 'Cơ sở 2 - 45 Chùa Láng, Đống Đa',
      floor: 8,
      basePrice: 4900000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'C103',
      address: 'Cơ sở 3 - 88 Dịch Vọng Hậu, Cầu Giấy',
      floor: 1,
      basePrice: 5200000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'C304',
      address: 'Cơ sở 3 - 88 Dịch Vọng Hậu, Cầu Giấy',
      floor: 3,
      basePrice: 5600000,
      status: RoomStatus.CON_TRONG,
    },
    {
      roomCode: 'C601',
      address: 'Cơ sở 3 - 88 Dịch Vọng Hậu, Cầu Giấy',
      floor: 6,
      basePrice: 6000000,
      status: RoomStatus.DA_CHO_THUE,
    },
    {
      roomCode: 'C1002',
      address: 'Cơ sở 3 - 88 Dịch Vọng Hậu, Cầu Giấy',
      floor: 10,
      basePrice: 6500000,
      status: RoomStatus.CON_TRONG,
    },
  ];

  const rooms: Array<{ id: number; roomCode: string }> = [];
  for (const room of roomsData) {
    const saved = await prisma.room.upsert({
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
      select: { id: true, roomCode: true },
    });
    rooms.push(saved);
  }

  const roomByCode = new Map(rooms.map((r) => [r.roomCode, r]));

  // 3. Tạo 5 cấu hình đơn giá chuẩn (FT-02)
  const feeConfigsData = [
    {
      code: 'DIEN',
      name: 'Tiền điện',
      unit: 'kWh',
      unitPrice: 3800,
      isFixedMonthly: false,
    },
    {
      code: 'NUOC',
      name: 'Tiền nước',
      unit: 'm³',
      unitPrice: 20000,
      isFixedMonthly: false,
    },
    {
      code: 'DICH_VU',
      name: 'Phí dịch vụ vệ sinh',
      unit: 'phòng/tháng',
      unitPrice: 100000,
      isFixedMonthly: true,
    },
    {
      code: 'INTERNET',
      name: 'Internet',
      unit: 'phòng/tháng',
      unitPrice: 150000,
      isFixedMonthly: true,
    },
    {
      code: 'GUI_XE',
      name: 'Gửi xe',
      unit: 'xe/tháng',
      unitPrice: 70000,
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
        isFixedMonthly: cfg.isFixedMonthly,
      },
      create: {
        code: cfg.code,
        name: cfg.name,
        unit: cfg.unit,
        unitPrice: cfg.unitPrice,
        isFixedMonthly: cfg.isFixedMonthly,
      },
    });
  }

  // 4. Tạo 10 khách thuê mẫu (FT-03) gồm người thuê chính, người ở cùng và khách đã trả phòng
  const tenantsData: Array<{
    roomCode: string;
    fullName: string;
    cccd: string;
    phone: string;
    backupPhone?: string;
    permanentAddress: string;
    startDate: Date;
    isPrimary: boolean;
    isActive: boolean;
  }> = [
    {
      roomCode: 'P102',
      fullName: 'Nguyễn Minh Anh',
      cccd: '001198001001',
      phone: '0912001001',
      backupPhone: '0988001001',
      permanentAddress: 'Xã Hải Bối, Đông Anh, Hà Nội',
      startDate: new Date('2025-09-01'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'P102',
      fullName: 'Lê Thảo Vy',
      cccd: '001199001002',
      phone: '0912001002',
      permanentAddress: 'Phường Lam Sơn, TP. Thanh Hóa',
      startDate: new Date('2025-09-01'),
      isPrimary: false,
      isActive: true,
    },
    {
      roomCode: 'P205',
      fullName: 'Trần Quốc Bảo',
      cccd: '001095002001',
      phone: '0903002001',
      backupPhone: '0977002001',
      permanentAddress: 'TP. Nam Định, Tỉnh Nam Định',
      startDate: new Date('2026-01-15'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'P205',
      fullName: 'Trần Gia Huy',
      cccd: '001097002002',
      phone: '0903002002',
      permanentAddress: 'TP. Nam Định, Tỉnh Nam Định',
      startDate: new Date('2026-02-01'),
      isPrimary: false,
      isActive: true,
    },
    {
      roomCode: 'B201',
      fullName: 'Phạm Hoàng Nam',
      cccd: '001096003001',
      phone: '0987003001',
      permanentAddress: 'Phường Lê Lợi, TP. Bắc Giang',
      startDate: new Date('2025-11-10'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'B201',
      fullName: 'Đỗ Thu Hà',
      cccd: '001197003002',
      phone: '0987003002',
      backupPhone: '0918003002',
      permanentAddress: 'Phường Quang Trung, TP. Hải Dương',
      startDate: new Date('2025-11-10'),
      isPrimary: false,
      isActive: true,
    },
    {
      roomCode: 'B506',
      fullName: 'Vũ Thị Hương',
      cccd: '001194004001',
      phone: '0936004001',
      permanentAddress: 'Huyện Giao Thủy, Tỉnh Nam Định',
      startDate: new Date('2026-03-01'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'C103',
      fullName: 'Đặng Văn Hùng',
      cccd: '001092005001',
      phone: '0945005001',
      backupPhone: '0905005001',
      permanentAddress: 'TP. Vinh, Tỉnh Nghệ An',
      startDate: new Date('2026-04-20'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'C601',
      fullName: 'Hoàng Anh Tuấn',
      cccd: '001093006001',
      phone: '0968006001',
      permanentAddress: 'Phường Gia Cẩm, TP. Việt Trì, Phú Thọ',
      startDate: new Date('2026-05-05'),
      isPrimary: true,
      isActive: true,
    },
    {
      roomCode: 'P101',
      fullName: 'Ngô Minh Đức',
      cccd: '036091007001',
      phone: '0919007001',
      permanentAddress: 'TP. Ninh Bình, Tỉnh Ninh Bình',
      startDate: new Date('2024-06-01'),
      isPrimary: false,
      isActive: false,
    },
  ];

  for (const tenant of tenantsData) {
    const room = roomByCode.get(tenant.roomCode);
    if (!room) continue;

    await prisma.tenant.upsert({
      where: { cccd: tenant.cccd },
      update: {
        roomId: room.id,
        fullName: tenant.fullName,
        phone: tenant.phone,
        backupPhone: tenant.backupPhone ?? null,
        permanentAddress: tenant.permanentAddress,
        startDate: tenant.startDate,
        isPrimary: tenant.isPrimary,
        isActive: tenant.isActive,
      },
      create: {
        roomId: room.id,
        fullName: tenant.fullName,
        cccd: tenant.cccd,
        phone: tenant.phone,
        backupPhone: tenant.backupPhone ?? null,
        permanentAddress: tenant.permanentAddress,
        startDate: tenant.startDate,
        isPrimary: tenant.isPrimary,
        isActive: tenant.isActive,
      },
    });
  }

  // 5. Đồng bộ lại trạng thái phòng dựa trên số lượng khách thuê đang ở
  const rentedRooms: Array<{ id: number; roomCode: string; basePrice: number }> = [];
  for (const room of rooms) {
    const activeCount = await prisma.tenant.count({
      where: { roomId: room.id, isActive: true },
    });
    const updatedRoom = await prisma.room.update({
      where: { id: room.id },
      data: {
        status: activeCount > 0 ? RoomStatus.DA_CHO_THUE : RoomStatus.CON_TRONG,
      },
      select: { id: true, roomCode: true, basePrice: true, status: true },
    });
    if (updatedRoom.status === RoomStatus.DA_CHO_THUE) {
      rentedRooms.push({
        id: updatedRoom.id,
        roomCode: updatedRoom.roomCode,
        basePrice: Number(updatedRoom.basePrice),
      });
    }
  }

  // 6. Tạo hóa đơn mẫu cho 2 tháng gần nhất đối với các phòng đang cho thuê (FT-04 & FT-05)
  const now = new Date();
  const currMonth = now.getMonth() + 1;
  const currYear = now.getFullYear();
  const prevMonth = currMonth === 1 ? 12 : currMonth - 1;
  const prevYear = currMonth === 1 ? currYear - 1 : currYear;

  const electricUnitPrice = 3800;
  const waterUnitPrice = 20000;
  const fixedItemsSnapshot = [
    { code: 'DICH_VU', name: 'Phí dịch vụ vệ sinh', unit: 'phòng/tháng', unitPrice: 100000 },
    { code: 'INTERNET', name: 'Internet', unit: 'phòng/tháng', unitPrice: 150000 },
    { code: 'GUI_XE', name: 'Gửi xe', unit: 'xe/tháng', unitPrice: 70000 },
  ];
  const fixedFeeTotal = fixedItemsSnapshot.reduce((sum, item) => sum + item.unitPrice, 0);
  const fixedFeeDetails = JSON.stringify(fixedItemsSnapshot);

  for (let idx = 0; idx < rentedRooms.length; idx++) {
    const room = rentedRooms[idx];

    // Tháng trước (DA_THANH_TOAN, xen kẽ TIEN_MAT và CHUYEN_KHOAN)
    const prevElectricOld = 100 + idx * 35;
    const prevElectricNew = prevElectricOld + 85 + idx * 12;
    const prevElectricUsage = prevElectricNew - prevElectricOld;
    const prevElectricTotal = prevElectricUsage * electricUnitPrice;

    const prevWaterOld = 20 + idx * 6;
    const prevWaterNew = prevWaterOld + 8 + idx;
    const prevWaterUsage = prevWaterNew - prevWaterOld;
    const prevWaterTotal = prevWaterUsage * waterUnitPrice;

    const prevTotalAmount =
      room.basePrice + prevElectricTotal + prevWaterTotal + fixedFeeTotal;
    const prevInvoiceCode = `HD-${prevYear}${String(prevMonth).padStart(2, '0')}-${room.roomCode}`;

    await prisma.invoice.upsert({
      where: {
        roomId_month_year: {
          roomId: room.id,
          month: prevMonth,
          year: prevYear,
        },
      },
      update: {
        invoiceCode: prevInvoiceCode,
        roomPrice: room.basePrice,
        electricOld: prevElectricOld,
        electricNew: prevElectricNew,
        electricUsage: prevElectricUsage,
        electricUnitPrice,
        electricTotal: prevElectricTotal,
        waterOld: prevWaterOld,
        waterNew: prevWaterNew,
        waterUsage: prevWaterUsage,
        waterUnitPrice,
        waterTotal: prevWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: prevTotalAmount,
        dueDate: new Date(Date.UTC(prevYear, prevMonth - 1, 15)),
        status: InvoiceStatus.DA_THANH_TOAN,
        paymentMethod:
          idx % 2 === 0 ? PaymentMethod.CHUYEN_KHOAN : PaymentMethod.TIEN_MAT,
        paidAt: new Date(Date.UTC(prevYear, prevMonth - 1, 12, 10, 0, 0)),
      },
      create: {
        invoiceCode: prevInvoiceCode,
        roomId: room.id,
        month: prevMonth,
        year: prevYear,
        roomPrice: room.basePrice,
        electricOld: prevElectricOld,
        electricNew: prevElectricNew,
        electricUsage: prevElectricUsage,
        electricUnitPrice,
        electricTotal: prevElectricTotal,
        waterOld: prevWaterOld,
        waterNew: prevWaterNew,
        waterUsage: prevWaterUsage,
        waterUnitPrice,
        waterTotal: prevWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: prevTotalAmount,
        dueDate: new Date(Date.UTC(prevYear, prevMonth - 1, 15)),
        status: InvoiceStatus.DA_THANH_TOAN,
        paymentMethod:
          idx % 2 === 0 ? PaymentMethod.CHUYEN_KHOAN : PaymentMethod.TIEN_MAT,
        paidAt: new Date(Date.UTC(prevYear, prevMonth - 1, 12, 10, 0, 0)),
      },
    });

    // Tháng hiện tại (CHUA_THANH_TOAN, nối tiếp chỉ số mới tháng trước)
    const currElectricOld = prevElectricNew;
    const currElectricNew = currElectricOld + 92 + idx * 10;
    const currElectricUsage = currElectricNew - currElectricOld;
    const currElectricTotal = currElectricUsage * electricUnitPrice;

    const currWaterOld = prevWaterNew;
    const currWaterNew = currWaterOld + 9 + idx;
    const currWaterUsage = currWaterNew - currWaterOld;
    const currWaterTotal = currWaterUsage * waterUnitPrice;

    const currTotalAmount =
      room.basePrice + currElectricTotal + currWaterTotal + fixedFeeTotal;
    const currInvoiceCode = `HD-${currYear}${String(currMonth).padStart(2, '0')}-${room.roomCode}`;

    await prisma.invoice.upsert({
      where: {
        roomId_month_year: {
          roomId: room.id,
          month: currMonth,
          year: currYear,
        },
      },
      update: {
        invoiceCode: currInvoiceCode,
        roomPrice: room.basePrice,
        electricOld: currElectricOld,
        electricNew: currElectricNew,
        electricUsage: currElectricUsage,
        electricUnitPrice,
        electricTotal: currElectricTotal,
        waterOld: currWaterOld,
        waterNew: currWaterNew,
        waterUsage: currWaterUsage,
        waterUnitPrice,
        waterTotal: currWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: currTotalAmount,
        dueDate: new Date(Date.UTC(currYear, currMonth - 1, 20)),
        status: InvoiceStatus.CHUA_THANH_TOAN,
        paymentMethod: null,
        paidAt: null,
      },
      create: {
        invoiceCode: currInvoiceCode,
        roomId: room.id,
        month: currMonth,
        year: currYear,
        roomPrice: room.basePrice,
        electricOld: currElectricOld,
        electricNew: currElectricNew,
        electricUsage: currElectricUsage,
        electricUnitPrice,
        electricTotal: currElectricTotal,
        waterOld: currWaterOld,
        waterNew: currWaterNew,
        waterUsage: currWaterUsage,
        waterUnitPrice,
        waterTotal: currWaterTotal,
        fixedFeeTotal,
        fixedFeeDetails,
        totalAmount: currTotalAmount,
        dueDate: new Date(Date.UTC(currYear, currMonth - 1, 20)),
        status: InvoiceStatus.CHUA_THANH_TOAN,
        paymentMethod: null,
        paidAt: null,
      },
    });
  }

  // 7. Tạo 2 tài khoản Khách thuê mẫu (tenant1 / Tenant@123 và tenant2 / Tenant@123) liên kết với 2 khách thuê đang ở
  const tenantPasswordHash = await bcrypt.hash('Tenant@123', 10);
  const tenant1Profile = await prisma.tenant.findUnique({
    where: { cccd: '001198001001' },
    select: { id: true, fullName: true, phone: true },
  });
  const tenant2Profile = await prisma.tenant.findUnique({
    where: { cccd: '001095002001' },
    select: { id: true, fullName: true, phone: true },
  });

  if (tenant1Profile) {
    await prisma.user.upsert({
      where: { username: 'tenant1' },
      update: {
        passwordHash: tenantPasswordHash,
        fullName: tenant1Profile.fullName,
        phone: tenant1Profile.phone,
        role: Role.TENANT,
        isActive: true,
        tenantId: tenant1Profile.id,
      },
      create: {
        username: 'tenant1',
        passwordHash: tenantPasswordHash,
        fullName: tenant1Profile.fullName,
        phone: tenant1Profile.phone,
        role: Role.TENANT,
        isActive: true,
        tenantId: tenant1Profile.id,
      },
    });
  }

  if (tenant2Profile) {
    await prisma.user.upsert({
      where: { username: 'tenant2' },
      update: {
        passwordHash: tenantPasswordHash,
        fullName: tenant2Profile.fullName,
        phone: tenant2Profile.phone,
        role: Role.TENANT,
        isActive: true,
        tenantId: tenant2Profile.id,
      },
      create: {
        username: 'tenant2',
        passwordHash: tenantPasswordHash,
        fullName: tenant2Profile.fullName,
        phone: tenant2Profile.phone,
        role: Role.TENANT,
        isActive: true,
        tenantId: tenant2Profile.id,
      },
    });
  }

  console.log('✅ Seed dữ liệu mẫu Nhà trọ BlueMoon hoàn tất!');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi khi seed dữ liệu:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
