import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import * as ExcelJS from 'exceljs';
import { PrismaClient } from '../generated/prisma/client';

const BASE_URL = 'http://localhost:3000/api';

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

interface ApiEnvelope<T> {
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

interface VehicleResponse {
  id: number;
  householdId: number;
  vehicleType: 'XE_MAY' | 'O_TO';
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

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  const response = await fetch(`${BASE_URL}${path}`, options);
  const text = await response.text();
  let parsed: ApiEnvelope<T>;

  try {
    parsed = JSON.parse(text) as ApiEnvelope<T>;
  } catch {
    throw new Error(
      `HTTP ${response.status} khi gọi ${path} không trả về JSON hợp lệ: ${text}`,
    );
  }

  return { status: response.status, body: parsed };
}

async function main() {
  let createdVehicleId: number | null = null;
  let parkingCampaignId: number | null = null;
  let electricCampaignId: number | null = null;
  let authHeaders: Record<string, string> = {};
  let hasFailure = false;

  try {
    // 1. Đăng nhập lấy token admin / 123456
    console.log('\n--- Bước 1: Đăng nhập lấy token ---');
    const loginRes = await requestJson<{ accessToken: string }>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123456' }),
    });
    assert(
      loginRes.status === 200 || loginRes.status === 201,
      `Đăng nhập thất bại: HTTP ${loginRes.status}`,
    );
    const token = loginRes.body.data?.accessToken;
    assert(typeof token === 'string' && token.length > 0, 'Thiếu accessToken');

    authHeaders = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
    console.log('[PASS] Bước 1: Đăng nhập admin thành công.');

    // 2. GET /api/vehicles xác nhận đủ 12 phương tiện mẫu và monthlyFee
    console.log('\n--- Bước 2: Kiểm tra danh sách 12 phương tiện mẫu ---');
    const listRes = await requestJson<{
      items: VehicleResponse[];
      meta: { total: number };
    }>('/vehicles?page=1&limit=50', {
      method: 'GET',
      headers: authHeaders,
    });
    assert(listRes.status === 200, `GET /vehicles lỗi HTTP ${listRes.status}`);
    const vehicles = listRes.body.data.items;
    assert(
      listRes.body.data.meta.total === 12 && vehicles.length === 12,
      `Kỳ vọng 12 phương tiện mẫu, nhận được total=${listRes.body.data.meta.total}, length=${vehicles.length}`,
    );

    for (const v of vehicles) {
      const expectedFee = v.vehicleType === 'XE_MAY' ? 70000 : 1200000;
      assert(
        v.monthlyFee === expectedFee,
        `Sai monthlyFee cho ${v.licensePlate} (${v.vehicleType}): expected=${expectedFee}, actual=${v.monthlyFee}`,
      );
    }
    console.log(
      '[PASS] Bước 2: Đủ 12 phương tiện mẫu và tính đúng monthlyFee (70.000đ / 1.200.000đ).',
    );

    // 3. GET /api/households/1/vehicles
    console.log('\n--- Bước 3: Kiểm tra xe đang hoạt động của hộ 1 ---');
    const h1BeforeRes = await requestJson<{
      household: { id: number; apartmentCode: string };
      vehicles: VehicleResponse[];
      totalMonthlyFee: number;
    }>('/households/1/vehicles', {
      method: 'GET',
      headers: authHeaders,
    });
    assert(
      h1BeforeRes.status === 200 && h1BeforeRes.body.data.household.id === 1,
      `GET /households/1/vehicles lỗi: ${JSON.stringify(h1BeforeRes.body)}`,
    );
    const initialFee = h1BeforeRes.body.data.totalMonthlyFee;
    const computedInitial = h1BeforeRes.body.data.vehicles.reduce(
      (s, v) => s + v.monthlyFee,
      0,
    );
    assert(
      initialFee === computedInitial,
      `Tổng phí hộ 1 không khớp: totalMonthlyFee=${initialFee}, sum=${computedInitial}`,
    );
    console.log(
      `[PASS] Bước 3: Hộ ${h1BeforeRes.body.data.household.apartmentCode} có ${h1BeforeRes.body.data.vehicles.length} xe hoạt động, totalMonthlyFee = ${initialFee}đ.`,
    );

    // 4. POST /api/vehicles chuẩn hóa biển số + kiểm tra trùng biển số
    console.log('\n--- Bước 4: Tạo xe mới chuẩn hóa biển số & kiểm tra trùng ---');
    const createRes = await requestJson<VehicleResponse>('/vehicles', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        householdId: 1,
        vehicleType: 'O_TO',
        licensePlate: ' 30k-888.88 ',
        brand: 'VinFast VF8',
      }),
    });
    assert(
      createRes.status === 201 &&
        createRes.body.data.licensePlate === '30K-888.88' &&
        createRes.body.data.monthlyFee === 1200000,
      `Tạo xe mới không đúng chuẩn: ${JSON.stringify(createRes.body)}`,
    );
    createdVehicleId = createRes.body.data.id;

    const h1AfterAddRes = await requestJson<{ totalMonthlyFee: number }>(
      '/households/1/vehicles',
      { method: 'GET', headers: authHeaders },
    );
    assert(
      h1AfterAddRes.body.data.totalMonthlyFee === initialFee + 1200000,
      `Tổng phí sau khi thêm ô tô phải là ${initialFee + 1200000}, nhận được ${h1AfterAddRes.body.data.totalMonthlyFee}`,
    );

    const dupRes = await requestJson<unknown>('/vehicles', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        householdId: 1,
        vehicleType: 'O_TO',
        licensePlate: '30K-888.88',
      }),
    });
    assert(
      dupRes.status === 409 || dupRes.status === 400,
      `Cố tình tạo trùng biển số phải trả 409/400, nhận được HTTP ${dupRes.status}`,
    );
    console.log(
      `[PASS] Bước 4: Chuẩn hóa " 30k-888.88 " -> "30K-888.88", chặn trùng trả HTTP ${dupRes.status}.`,
    );

    // 5. PUT chuyển isActive: false, kiểm tra giảm tổng phí & DELETE dọn dẹp
    console.log('\n--- Bước 5: Ngừng gửi xe (isActive: false) & xóa dọn dẹp ---');
    const updateRes = await requestJson<VehicleResponse>(
      `/vehicles/${createdVehicleId}`,
      {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ isActive: false }),
      },
    );
    assert(
      updateRes.status === 200 && updateRes.body.data.isActive === false,
      `Cập nhật isActive: false thất bại: ${JSON.stringify(updateRes.body)}`,
    );

    const h1AfterDisableRes = await requestJson<{ totalMonthlyFee: number }>(
      '/households/1/vehicles',
      { method: 'GET', headers: authHeaders },
    );
    assert(
      h1AfterDisableRes.body.data.totalMonthlyFee === initialFee,
      `Tổng phí sau khi ngừng gửi xe phải quay về ${initialFee}, nhận được ${h1AfterDisableRes.body.data.totalMonthlyFee}`,
    );

    const deleteRes = await requestJson<unknown>(
      `/vehicles/${createdVehicleId}`,
      {
        method: 'DELETE',
        headers: authHeaders,
      },
    );
    assert(
      deleteRes.status === 200,
      `Xóa xe test thất bại: HTTP ${deleteRes.status}`,
    );
    const deletedId = createdVehicleId;
    createdVehicleId = null;
    console.log(
      `[PASS] Bước 5: Đã tắt isActive: false (phí hộ 1 giảm về ${initialFee}đ) và xóa xe test id=${deletedId}.`,
    );

    // 6. Test tạo đợt Phí gửi xe (PHI_GUI_XE)
    console.log('\n--- Bước 6: Kiểm tra tạo đợt Phí gửi xe (PHI_GUI_XE) ---');
    const activeVehiclesRes = await requestJson<{
      items: VehicleResponse[];
      meta: { total: number };
    }>('/vehicles?isActive=true&page=1&limit=100', {
      method: 'GET',
      headers: authHeaders,
    });
    assert(
      activeVehiclesRes.status === 200,
      'Không lấy được danh sách xe đang hoạt động',
    );

    const expectedParkingByHousehold = new Map<
      number,
      { xeMay: number; oTo: number }
    >();
    for (const v of activeVehiclesRes.body.data.items) {
      const entry = expectedParkingByHousehold.get(v.householdId) ?? {
        xeMay: 0,
        oTo: 0,
      };
      if (v.vehicleType === 'XE_MAY') entry.xeMay += 1;
      if (v.vehicleType === 'O_TO') entry.oTo += 1;
      expectedParkingByHousehold.set(v.householdId, entry);
    }

    const createParkingRes = await requestJson<{
      id: number;
      totalHouseholds: number;
    }>('/campaigns', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Phí gửi xe kiểm thử T12/2026',
        feeType: 'PHI_GUI_XE',
        unitPrice: 0,
        startDate: '2026-12-01',
        dueDate: '2026-12-31',
      }),
    });
    assert(
      createParkingRes.status === 201 && createParkingRes.body.data.id > 0,
      `Tạo đợt PHI_GUI_XE thất bại: ${JSON.stringify(createParkingRes.body)}`,
    );
    parkingCampaignId = createParkingRes.body.data.id;

    const parkingRecordsRes = await requestJson<{
      items: Array<{
        id: number;
        householdId: number;
        amountDue: string | number;
        note: string | null;
      }>;
      meta: { total: number };
    }>(`/campaigns/${parkingCampaignId}/records?page=1&limit=100`, {
      method: 'GET',
      headers: authHeaders,
    });

    const parkingRecords = parkingRecordsRes.body.data.items;
    assert(
      parkingRecords.length === expectedParkingByHousehold.size,
      `Kỳ vọng ${expectedParkingByHousehold.size} hộ có xe hoạt động, nhận được ${parkingRecords.length}`,
    );

    for (const rec of parkingRecords) {
      const counts = expectedParkingByHousehold.get(rec.householdId);
      assert(
        counts !== undefined,
        `Hộ ${rec.householdId} không có xe hoạt động nhưng vẫn sinh phiếu thu`,
      );
      const expectedDue = counts.xeMay * 70000 + counts.oTo * 1200000;
      assert(
        Number(rec.amountDue) === expectedDue,
        `Sai tiền gửi xe hộ ${rec.householdId}: expected=${expectedDue}, actual=${rec.amountDue}`,
      );
      assert(
        typeof rec.note === 'string' && rec.note.length > 0,
        `Phiếu gửi xe hộ ${rec.householdId} thiếu note diễn giải chi tiết`,
      );
    }
    console.log(
      `[PASS] Bước 6: Đợt PHI_GUI_XE chỉ sinh ${parkingRecords.length} phiếu cho hộ có xe hoạt động, đúng công thức & note chi tiết.`,
    );

    // 7. Test tạo đợt Thu hộ (TIEN_DIEN) & Sửa lẻ số tiền
    console.log(
      '\n--- Bước 7: Tạo đợt Thu hộ (TIEN_DIEN) & sửa lẻ PATCH amount-due ---',
    );
    const createElectricRes = await requestJson<{
      id: number;
      totalHouseholds: number;
    }>('/campaigns', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Tiền điện kiểm thử T12/2026',
        feeType: 'TIEN_DIEN',
        unitPrice: 0,
        startDate: '2026-12-01',
        dueDate: '2026-12-31',
      }),
    });
    assert(
      createElectricRes.status === 201 && createElectricRes.body.data.id > 0,
      `Tạo đợt TIEN_DIEN thất bại: ${JSON.stringify(createElectricRes.body)}`,
    );
    electricCampaignId = createElectricRes.body.data.id;

    const electricRecordsRes = await requestJson<{
      items: Array<{
        id: number;
        householdId: number;
        amountDue: string | number;
        note: string | null;
        household: { apartmentCode: string };
      }>;
    }>(`/campaigns/${electricCampaignId}/records?page=1&limit=100`, {
      method: 'GET',
      headers: authHeaders,
    });
    const electricRecords = electricRecordsRes.body.data.items;
    assert(
      electricRecords.length > 0 &&
        electricRecords.every((r) => Number(r.amountDue) === 0),
      'Đợt TIEN_DIEN phải sinh đủ phiếu cho các hộ với amountDue = 0',
    );

    const targetElectricRecord = electricRecords[0];
    const patchRes = await requestJson<{
      id: number;
      amountDue: string | number;
      note: string | null;
    }>(`/records/${targetElectricRecord.id}/amount-due`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        amountDue: 450000,
        note: 'Chỉ số điện T12: 180 kWh',
      }),
    });
    assert(
      patchRes.status === 200 &&
        Number(patchRes.body.data.amountDue) === 450000 &&
        patchRes.body.data.note === 'Chỉ số điện T12: 180 kWh',
      `PATCH amount-due thất bại: ${JSON.stringify(patchRes.body)}`,
    );
    console.log(
      `[PASS] Bước 7: Đợt TIEN_DIEN sinh ${electricRecords.length} phiếu (=0đ) & PATCH lẻ record id=${targetElectricRecord.id} thành công (450.000đ).`,
    );

    // 8. Test tải file mẫu bill-template & import hàng loạt từ Excel
    console.log(
      '\n--- Bước 8: Tải file mẫu Excel & Import hàng loạt (import-bills) ---',
    );
    const templateResponse = await fetch(
      `${BASE_URL}/campaigns/${electricCampaignId}/bill-template`,
      {
        method: 'GET',
        headers: { Authorization: authHeaders.Authorization },
      },
    );
    assert(
      templateResponse.status === 200,
      `Tải bill-template lỗi HTTP ${templateResponse.status}`,
    );
    const templateContentType =
      templateResponse.headers.get('content-type') ?? '';
    assert(
      templateContentType.includes('spreadsheetml.sheet'),
      `Content-Type bill-template không đúng: ${templateContentType}`,
    );

    const templateBuffer = Buffer.from(await templateResponse.arrayBuffer());
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(templateBuffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    assert(sheet && sheet.rowCount >= 3, 'File mẫu Excel không đủ dòng dữ liệu');

    const row2 = sheet.getRow(2);
    const row3 = sheet.getRow(3);
    const apt1 = String(row2.getCell(1).value).trim();
    const apt2 = String(row3.getCell(1).value).trim();

    row2.getCell(3).value = 520000;
    row2.getCell(4).value = 'Chỉ số điện T12: 205 kWh';
    row3.getCell(3).value = 680000;
    row3.getCell(4).value = 'Chỉ số điện T12: 260 kWh';

    // Xóa các dòng còn lại để chỉ kiểm tra import đúng 2 căn hộ đầu tiên
    for (let r = sheet.rowCount; r >= 4; r -= 1) {
      sheet.spliceRows(r, 1);
    }

    const modifiedBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const formData = new FormData();
    formData.append(
      'file',
      new Blob([modifiedBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'mau-thu-ho.xlsx',
    );

    const importRes = await requestJson<{
      updatedCount: number;
      skippedCount: number;
      errors: string[];
    }>(`/campaigns/${electricCampaignId}/import-bills`, {
      method: 'POST',
      headers: { Authorization: authHeaders.Authorization },
      body: formData,
    });
    assert(
      importRes.status === 200 &&
        importRes.body.data.updatedCount === 2 &&
        importRes.body.data.skippedCount === 0,
      `Import Excel thất bại: ${JSON.stringify(importRes.body)}`,
    );

    const afterImportRes = await requestJson<{
      items: Array<{
        id: number;
        amountDue: string | number;
        note: string | null;
        household: { apartmentCode: string };
      }>;
    }>(`/campaigns/${electricCampaignId}/records?page=1&limit=100`, {
      method: 'GET',
      headers: authHeaders,
    });

    const rec1 = afterImportRes.body.data.items.find(
      (r) => r.household.apartmentCode === apt1,
    );
    const rec2 = afterImportRes.body.data.items.find(
      (r) => r.household.apartmentCode === apt2,
    );
    assert(
      rec1 &&
        Number(rec1.amountDue) === 520000 &&
        rec1.note === 'Chỉ số điện T12: 205 kWh' &&
        rec2 &&
        Number(rec2.amountDue) === 680000 &&
        rec2.note === 'Chỉ số điện T12: 260 kWh',
      'Dữ liệu trong DB chưa khớp với file Excel vừa import',
    );
    console.log(
      `[PASS] Bước 8: Import Excel cập nhật thành công ${importRes.body.data.updatedCount} căn hộ (${apt1}: 520.000đ, ${apt2}: 680.000đ).`,
    );

    // 9. Thu tiền gạch nợ khoản thu hộ (TIEN_DIEN) & kiểm tra totalUtilityCollected trên overview
    console.log(
      '\n--- Bước 9: Gạch nợ thu hộ TIEN_DIEN & kiểm tra GET /api/statistics/overview ---',
    );
    const beforeOverviewRes = await requestJson<{
      totalUtilityCollected: number;
    }>('/statistics/overview', {
      method: 'GET',
      headers: authHeaders,
    });
    assert(
      beforeOverviewRes.status === 200,
      'Không lấy được overview trước khi thu tiền điện',
    );
    const initialUtilityCollected =
      beforeOverviewRes.body.data.totalUtilityCollected;

    const payElectricRes = await requestJson<{
      id: number;
      status: string;
      amountPaid: string | number;
    }>(`/records/${rec1.id}/pay`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amountPaid: 520000 }),
    });
    assert(
      payElectricRes.status === 200 &&
        payElectricRes.body.data.status === 'DA_DONG' &&
        Number(payElectricRes.body.data.amountPaid) === 520000,
      `Thu tiền gạch nợ khoản TIEN_DIEN thất bại: ${JSON.stringify(payElectricRes.body)}`,
    );

    const receiptRes = await requestJson<{
      receiptCode: string;
      note: string | null;
      amountPaid: number;
    }>(`/records/${rec1.id}/receipt`, {
      method: 'GET',
      headers: authHeaders,
    });
    assert(
      receiptRes.status === 200 &&
        receiptRes.body.data.note === 'Chỉ số điện T12: 205 kWh' &&
        receiptRes.body.data.amountPaid === 520000,
      `Biên lai thu hộ thiếu note hoặc sai số tiền: ${JSON.stringify(receiptRes.body)}`,
    );

    const overviewRes = await requestJson<{
      totalHouseholds: number;
      totalResidents: number;
      motorbikeCount: number;
      carCount: number;
      totalActiveVehicles: number;
      totalParkingCollected: number;
      totalUtilityCollected: number;
    }>('/statistics/overview', {
      method: 'GET',
      headers: authHeaders,
    });
    assert(
      overviewRes.status === 200,
      `GET /statistics/overview lỗi HTTP ${overviewRes.status}`,
    );
    const ov = overviewRes.body.data;
    assert(
      ov.motorbikeCount === 8 &&
        ov.carCount === 4 &&
        ov.totalActiveVehicles === 12 &&
        typeof ov.totalParkingCollected === 'number' &&
        ov.totalParkingCollected >= 0 &&
        ov.totalUtilityCollected === initialUtilityCollected + 520000,
      `Số liệu overview v2.0 chưa đúng: expected totalUtilityCollected=${initialUtilityCollected + 520000}, actual=${JSON.stringify(ov)}`,
    );
    console.log(
      `[PASS] Bước 9: Đã thu 520.000đ (${apt1}), biên lai ${receiptRes.body.data.receiptCode} có note đầy đủ, totalUtilityCollected tăng lên ${ov.totalUtilityCollected}đ (XE_MAY=${ov.motorbikeCount}, O_TO=${ov.carCount}, totalActiveVehicles=${ov.totalActiveVehicles}).`,
    );

    // 10. Dọn dẹp 2 đợt thu nháp
    console.log('\n--- Bước 10: Dọn dẹp 2 đợt thu kiểm thử ---');
    const delParking = await requestJson<unknown>(
      `/campaigns/${parkingCampaignId}`,
      { method: 'DELETE', headers: authHeaders },
    );
    assert(
      delParking.status === 200,
      `Xóa đợt PHI_GUI_XE thất bại: HTTP ${delParking.status}`,
    );
    parkingCampaignId = null;

    await prisma.feeRecord.deleteMany({
      where: { campaignId: electricCampaignId },
    });
    await prisma.feeCampaign.delete({
      where: { id: electricCampaignId },
    });
    electricCampaignId = null;
    console.log('[PASS] Bước 10: Đã xóa sạch 2 đợt thu kiểm thử.');
  } catch (error) {
    hasFailure = true;
    console.error('[FAIL] Kiểm thử Vehicles & Thu hộ v2.0 thất bại:', error);
  } finally {
    if (authHeaders.Authorization) {
      if (createdVehicleId !== null) {
        await fetch(`${BASE_URL}/vehicles/${createdVehicleId}`, {
          method: 'DELETE',
          headers: authHeaders,
        }).catch(() => {});
      }
      if (parkingCampaignId !== null) {
        await fetch(`${BASE_URL}/campaigns/${parkingCampaignId}`, {
          method: 'DELETE',
          headers: authHeaders,
        }).catch(() => {});
      }
    }
    if (electricCampaignId !== null) {
      await prisma.feeRecord
        .deleteMany({ where: { campaignId: electricCampaignId } })
        .catch(() => {});
      await prisma.feeCampaign
        .delete({ where: { id: electricCampaignId } })
        .catch(() => {});
    }
    await prisma.$disconnect();
  }

  if (hasFailure) {
    process.exit(1);
  }
  console.log('\n🎉 TẤT CẢ 10 BƯỚC KIỂM THỬ V2.0 ĐỀU PASS 100%!');
  process.exit(0);
}

main();
