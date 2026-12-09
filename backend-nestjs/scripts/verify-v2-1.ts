import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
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
  let tempResidentId: number | null = null;
  let adminHeaders: Record<string, string> = {};
  let hasFailure = false;

  try {
    // =========================================================================
    // LUỒNG 1: TEST KHÓA PHÂN QUYỀN (STAFF_BQT vs ADMIN_BQT)
    // =========================================================================
    console.log('\n--- Luồng 1: Kiểm tra khóa phân quyền (STAFF_BQT) ---');
    const staffLoginRes = await requestJson<{
      accessToken: string;
      user: { id: number; username: string; role: string };
    }>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff', password: '123456' }),
    });
    assert(
      staffLoginRes.status === 200 || staffLoginRes.status === 201,
      `Đăng nhập staff thất bại: HTTP ${staffLoginRes.status}`,
    );
    assert(
      staffLoginRes.body.data.user.role === 'STAFF_BQT',
      `Tài khoản staff không có role STAFF_BQT: ${staffLoginRes.body.data.user.role}`,
    );

    const staffHeaders = {
      Authorization: `Bearer ${staffLoginRes.body.data.accessToken}`,
      'Content-Type': 'application/json',
    };

    const forbiddenChecks: Array<{
      name: string;
      path: string;
      options: RequestInit;
    }> = [
      {
        name: 'POST /api/campaigns',
        path: '/campaigns',
        options: {
          method: 'POST',
          headers: staffHeaders,
          body: JSON.stringify({
            title: 'Đợt thu trái phép từ staff',
            feeType: 'PHI_QUAN_LY',
            unitPrice: 7000,
            startDate: '2026-12-01',
            dueDate: '2026-12-31',
          }),
        },
      },
      {
        name: 'DELETE /api/households/1',
        path: '/households/1',
        options: { method: 'DELETE', headers: staffHeaders },
      },
      {
        name: 'DELETE /api/vehicles/1',
        path: '/vehicles/1',
        options: { method: 'DELETE', headers: staffHeaders },
      },
      {
        name: 'PATCH /api/records/1/amount-due',
        path: '/records/1/amount-due',
        options: {
          method: 'PATCH',
          headers: staffHeaders,
          body: JSON.stringify({ amountDue: 100000, note: 'Test RBAC' }),
        },
      },
      {
        name: 'GET /api/audit-logs',
        path: '/audit-logs',
        options: { method: 'GET', headers: staffHeaders },
      },
    ];

    for (const check of forbiddenChecks) {
      const res = await requestJson<unknown>(check.path, check.options);
      assert(
        res.status === 403,
        `Kỳ vọng HTTP 403 khi STAFF_BQT gọi ${check.name}, thực tế nhận HTTP ${res.status}: ${JSON.stringify(res.body)}`,
      );
    }

    // STAFF_BQT được phép xem danh sách hộ gia đình và tạo/cập nhật nhân khẩu
    const staffHouseholdsRes = await requestJson<{
      items: Array<{ id: number; apartmentCode: string }>;
    }>('/households?page=1&limit=10', {
      method: 'GET',
      headers: staffHeaders,
    });
    assert(
      staffHouseholdsRes.status === 200 &&
        staffHouseholdsRes.body.data.items.length > 0,
      `STAFF_BQT gọi GET /households thất bại: HTTP ${staffHouseholdsRes.status}`,
    );

    const firstHouseholdId = staffHouseholdsRes.body.data.items[0].id;
    const uniqueCccd = `099${String(Date.now()).slice(-9)}`;
    const createResidentRes = await requestJson<{
      id: number;
      fullName: string;
      cccd: string;
    }>('/residents', {
      method: 'POST',
      headers: staffHeaders,
      body: JSON.stringify({
        householdId: firstHouseholdId,
        fullName: 'Nhân Khẩu Test RBAC',
        dob: '1995-05-15',
        cccd: uniqueCccd,
        gender: 'Nam',
        relationship: 'Người thuê',
        status: 'TAM_TRU',
        note: 'Tạo bởi STAFF_BQT',
        tempResidenceEndDate: '2027-06-30',
      }),
    });
    assert(
      createResidentRes.status === 201 &&
        createResidentRes.body.data.cccd === uniqueCccd,
      `STAFF_BQT tạo nhân khẩu thất bại: HTTP ${createResidentRes.status} - ${JSON.stringify(createResidentRes.body)}`,
    );
    tempResidentId = createResidentRes.body.data.id;

    const updateResidentRes = await requestJson<{
      id: number;
      note: string;
    }>(`/residents/${tempResidentId}`, {
      method: 'PUT',
      headers: staffHeaders,
      body: JSON.stringify({ note: 'Đã cập nhật bởi STAFF_BQT' }),
    });
    assert(
      updateResidentRes.status === 200 &&
        updateResidentRes.body.data.note === 'Đã cập nhật bởi STAFF_BQT',
      `STAFF_BQT cập nhật nhân khẩu thất bại: HTTP ${updateResidentRes.status}`,
    );

    console.log(
      '[PASS] Luồng 1: STAFF_BQT bị chặn 403 ở cả 5 API nhạy cảm và được phép xem hộ gia đình + tạo/sửa nhân khẩu.',
    );

    // =========================================================================
    // LUỒNG 2: TEST LỊCH SỬ BIẾN ĐỘNG NHÂN KHẨU & NHẬT KÝ HỆ THỐNG
    // =========================================================================
    console.log(
      '\n--- Luồng 2: Kiểm tra ResidentHistory & AuditLog (ADMIN_BQT) ---',
    );
    const adminLoginRes = await requestJson<{
      accessToken: string;
      user: { id: number; username: string; role: string };
    }>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123456' }),
    });
    assert(
      adminLoginRes.status === 200 || adminLoginRes.status === 201,
      `Đăng nhập admin thất bại: HTTP ${adminLoginRes.status}`,
    );
    assert(
      adminLoginRes.body.data.user.role === 'ADMIN_BQT',
      `Tài khoản admin không có role ADMIN_BQT`,
    );

    adminHeaders = {
      Authorization: `Bearer ${adminLoginRes.body.data.accessToken}`,
      'Content-Type': 'application/json',
    };

    const residentLookupRes = await requestJson<{
      items: Array<{
        id: number;
        fullName: string;
        status: string;
        note: string | null;
      }>;
    }>('/residents?keyword=001080001001&page=1&limit=5', {
      method: 'GET',
      headers: adminHeaders,
    });
    assert(
      residentLookupRes.status === 200 &&
        residentLookupRes.body.data.items.length > 0,
      'Không tìm thấy nhân khẩu mẫu CCCD 001080001001',
    );

    const targetResident = residentLookupRes.body.data.items[0];
    const originalStatus = targetResident.status;
    const originalNote = targetResident.note ?? '';
    const tempStatus =
      originalStatus === 'TAM_VANG' ? 'THUONG_TRU' : 'TAM_VANG';

    const switchRes = await requestJson<{ id: number; status: string }>(
      `/residents/${targetResident.id}/status`,
      {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({
          status: tempStatus,
          note: 'Kiểm thử biến động cư trú v2.1',
        }),
      },
    );
    assert(
      switchRes.status === 200 && switchRes.body.data.status === tempStatus,
      `Đổi trạng thái sang ${tempStatus} thất bại: HTTP ${switchRes.status}`,
    );

    const restoreRes = await requestJson<{ id: number; status: string }>(
      `/residents/${targetResident.id}/status`,
      {
        method: 'PATCH',
        headers: adminHeaders,
        body: JSON.stringify({
          status: originalStatus,
          note: originalNote,
        }),
      },
    );
    assert(
      restoreRes.status === 200 &&
        restoreRes.body.data.status === originalStatus,
      `Khôi phục trạng thái về ${originalStatus} thất bại: HTTP ${restoreRes.status}`,
    );

    const historyRes = await requestJson<
      Array<{
        id: number;
        residentId: number;
        oldStatus: string | null;
        newStatus: string;
        note: string | null;
        changedBy: { id: number; username: string; fullName: string };
      }>
    >(`/residents/${targetResident.id}/history`, {
      method: 'GET',
      headers: adminHeaders,
    });
    assert(
      historyRes.status === 200 && Array.isArray(historyRes.body.data),
      `GET /residents/${targetResident.id}/history thất bại: HTTP ${historyRes.status}`,
    );

    const histories = historyRes.body.data;
    const hasSwitchRecord = histories.some(
      (h) =>
        h.oldStatus === originalStatus &&
        h.newStatus === tempStatus &&
        h.changedBy?.username === 'admin',
    );
    const hasRestoreRecord = histories.some(
      (h) =>
        h.oldStatus === tempStatus &&
        h.newStatus === originalStatus &&
        h.changedBy?.username === 'admin',
    );
    assert(
      hasSwitchRecord && hasRestoreRecord,
      `Lịch sử biến động chưa ghi nhận đủ 2 bước chuyển trạng thái cho resident ${targetResident.id}: ${JSON.stringify(histories)}`,
    );

    const auditLogsRes = await requestJson<{
      items: Array<{
        id: number;
        action: string;
        entityType: string;
        entityId: number | null;
        details: string;
        user: { username: string };
      }>;
    }>('/audit-logs?action=RESIDENT_CHANGE&page=1&limit=10', {
      method: 'GET',
      headers: adminHeaders,
    });
    assert(
      auditLogsRes.status === 200 &&
        auditLogsRes.body.data.items.some(
          (log) =>
            log.action === 'RESIDENT_CHANGE' &&
            log.entityType === 'Resident' &&
            log.entityId === targetResident.id &&
            log.user?.username === 'admin',
        ),
      `GET /audit-logs không thấy log RESIDENT_CHANGE cho resident ${targetResident.id}`,
    );

    console.log(
      `[PASS] Luồng 2: Đã ghi nhận đầy đủ ResidentHistory (${originalStatus} -> ${tempStatus} -> ${originalStatus}) và AuditLog RESIDENT_CHANGE bởi admin.`,
    );

    // =========================================================================
    // LUỒNG 3: TEST THỐNG KÊ CÔNG NỢ & CẢNH BÁO HẾT HẠN TẠM TRÚ
    // =========================================================================
    console.log(
      '\n--- Luồng 3: Kiểm tra GET /api/statistics/overview (v2.1) ---',
    );
    const overviewRes = await requestJson<{
      parkingDebt: number;
      utilityDebt: number;
      overdueDebt: number;
      recentCampaigns: Array<{
        id: number;
        title: string;
        enteredBillsCount: number;
        totalRecordsCount: number;
      }>;
      expiringTempResidents: Array<{
        id: number;
        fullName: string;
        cccd: string | null;
        status: string;
        tempResidenceEndDate: string | null;
        household: {
          id: number;
          apartmentCode: string;
          ownerName: string;
        };
      }>;
    }>('/statistics/overview', {
      method: 'GET',
      headers: adminHeaders,
    });
    assert(
      overviewRes.status === 200,
      `GET /statistics/overview thất bại: HTTP ${overviewRes.status}`,
    );

    const ov = overviewRes.body.data;
    assert(
      typeof ov.parkingDebt === 'number' &&
        Number.isFinite(ov.parkingDebt) &&
        ov.parkingDebt >= 0 &&
        typeof ov.utilityDebt === 'number' &&
        Number.isFinite(ov.utilityDebt) &&
        ov.utilityDebt >= 0 &&
        typeof ov.overdueDebt === 'number' &&
        Number.isFinite(ov.overdueDebt) &&
        ov.overdueDebt >= 0,
      `Thiếu hoặc sai kiểu các trường công nợ mới: ${JSON.stringify({ parkingDebt: ov.parkingDebt, utilityDebt: ov.utilityDebt, overdueDebt: ov.overdueDebt })}`,
    );

    assert(
      Array.isArray(ov.recentCampaigns) && ov.recentCampaigns.length > 0,
      'recentCampaigns rỗng hoặc không phải mảng',
    );
    for (const c of ov.recentCampaigns) {
      assert(
        typeof c.enteredBillsCount === 'number' &&
          typeof c.totalRecordsCount === 'number' &&
          c.enteredBillsCount >= 0 &&
          c.enteredBillsCount <= c.totalRecordsCount,
        `recentCampaigns thiếu enteredBillsCount/totalRecordsCount hợp lệ: ${JSON.stringify(c)}`,
      );
    }

    assert(
      Array.isArray(ov.expiringTempResidents),
      'expiringTempResidents không phải mảng',
    );
    const expiringCccds = new Set(
      ov.expiringTempResidents.map((r) => r.cccd),
    );
    assert(
      expiringCccds.has('001090007002') && expiringCccds.has('001195008002'),
      `expiringTempResidents thiếu 2 nhân khẩu TAM_TRU sắp hết hạn đã seed: ${JSON.stringify(ov.expiringTempResidents)}`,
    );
    for (const r of ov.expiringTempResidents) {
      assert(
        r.status === 'TAM_TRU' &&
          Boolean(r.tempResidenceEndDate) &&
          Boolean(r.household?.apartmentCode),
        `Phần tử expiringTempResidents thiếu thông tin hợp lệ: ${JSON.stringify(r)}`,
      );
    }

    console.log(
      `[PASS] Luồng 3: Overview trả về đủ parkingDebt=${ov.parkingDebt}, utilityDebt=${ov.utilityDebt}, overdueDebt=${ov.overdueDebt}, ${ov.recentCampaigns.length} recentCampaigns và ${ov.expiringTempResidents.length} nhân khẩu tạm trú sắp hết hạn.`,
    );

    // =========================================================================
    // LUỒNG 4: TEST API PHIẾU BÁO PHÍ HỢP NHẤT
    // =========================================================================
    console.log(
      '\n--- Luồng 4: Kiểm tra GET /api/households/fee-notices ---',
    );
    const feeNoticesRes = await requestJson<
      Array<{
        household: {
          id: number;
          apartmentCode: string;
          floor: number;
          areaM2: number;
          ownerName: string;
          phone: string;
        };
        vehicles: Array<{
          id: number;
          vehicleType: string;
          licensePlate: string;
          monthlyFee: number;
        }>;
        unpaidItems: Array<{
          recordId: number;
          campaignId: number;
          campaignTitle: string;
          remainingAmount: number;
        }>;
        totalRemainingAmount: number;
      }>
    >('/households/fee-notices', {
      method: 'GET',
      headers: adminHeaders,
    });
    assert(
      feeNoticesRes.status === 200 && Array.isArray(feeNoticesRes.body.data),
      `GET /households/fee-notices thất bại hoặc sai định dạng: HTTP ${feeNoticesRes.status}`,
    );

    const notices = feeNoticesRes.body.data;
    assert(
      notices.length >= 10,
      `Kỳ vọng ít nhất 10 hộ trong fee-notices, thực tế: ${notices.length}`,
    );

    let hasVehiclesInNotice = false;
    let hasUnpaidItemsInNotice = false;

    for (const notice of notices) {
      assert(
        Boolean(notice.household?.apartmentCode) &&
          Boolean(notice.household?.ownerName) &&
          Array.isArray(notice.vehicles) &&
          Array.isArray(notice.unpaidItems) &&
          typeof notice.totalRemainingAmount === 'number',
        `Cấu trúc phiếu báo phí không hợp lệ: ${JSON.stringify(notice)}`,
      );

      if (notice.vehicles.length > 0) {
        hasVehiclesInNotice = true;
      }

      const sumRemaining = notice.unpaidItems.reduce(
        (sum, item) => sum + item.remainingAmount,
        0,
      );
      assert(
        sumRemaining === notice.totalRemainingAmount,
        `Sai tổng totalRemainingAmount cho ${notice.household.apartmentCode}: expected=${sumRemaining}, actual=${notice.totalRemainingAmount}`,
      );

      for (const item of notice.unpaidItems) {
        if (item.remainingAmount > 0) {
          hasUnpaidItemsInNotice = true;
        }
      }
    }

    assert(
      hasVehiclesInNotice && hasUnpaidItemsInNotice,
      `Dữ liệu fee-notices thiếu thông tin xe đang gửi hoặc khoản chưa đóng`,
    );

    console.log(
      `[PASS] Luồng 4: GET /api/households/fee-notices hoạt động chuẩn (${notices.length} căn hộ, có đầy đủ chủ hộ, xe đang gửi và công nợ remainingAmount > 0).`,
    );
  } catch (error) {
    hasFailure = true;
    console.error('[FAIL] Kiểm thử tự động v2.1 thất bại:', error);
  } finally {
    if (tempResidentId !== null) {
      await prisma.auditLog
        .deleteMany({
          where: {
            entityType: 'Resident',
            entityId: tempResidentId,
          },
        })
        .catch(() => {});
      await prisma.resident
        .delete({ where: { id: tempResidentId } })
        .catch(() => {});
    }
    await prisma.$disconnect();
  }

  if (hasFailure) {
    process.exit(1);
  }
  console.log('\n🎉 TẤT CẢ 4 LUỒNG KIỂM THỬ V2.1 ĐỀU PASS 100%!');
  process.exit(0);
}

main();
