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

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status} khi gọi ${path}: ${JSON.stringify(parsed)}`,
    );
  }

  return { status: response.status, body: parsed };
}

async function main() {
  let testCampaignId: number | null = null;
  let hasFailure = false;

  try {
    // =========================================================================
    // LUỒNG 1: XÁC THỰC
    // =========================================================================
    console.log('\n--- Luồng 1: Xác thực (Login & Get Me) ---');
    const loginRes = await requestJson<{
      accessToken: string;
      user: {
        id: number;
        username: string;
        fullName: string;
        phone: string;
        role: string;
      };
    }>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: '123456' }),
    });

    assert(
      loginRes.status === 200 || loginRes.status === 201,
      `Expected HTTP 200/201 on login, got ${loginRes.status}`,
    );
    const accessToken = loginRes.body.data?.accessToken;
    assert(
      typeof accessToken === 'string' && accessToken.length > 0,
      'Không nhận được accessToken từ /auth/login',
    );

    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    const meRes = await requestJson<{
      id: number;
      username: string;
      fullName: string;
      phone: string;
      role: string;
    }>('/auth/me', {
      method: 'GET',
      headers: authHeaders,
    });

    assert(
      meRes.status === 200 && meRes.body.data?.username === 'admin',
      `GET /auth/me không trả về đúng user admin: ${JSON.stringify(meRes.body)}`,
    );
    console.log('[PASS] Luồng 1: Đăng nhập & xác minh GET /api/auth/me thành công.');

    // =========================================================================
    // LUỒNG 2: TẠO ĐỢT THU & TỰ ĐỘNG TÍNH PHÍ DIỆN TÍCH
    // =========================================================================
    console.log('\n--- Luồng 2: Tạo đợt thu & Tự động tính phí diện tích ---');
    const householdsRes = await requestJson<{
      items: Array<{ id: number; apartmentCode: string; areaM2: string | number }>;
      meta: { total: number };
    }>('/households?page=1&limit=100', {
      method: 'GET',
      headers: authHeaders,
    });

    const households = householdsRes.body.data?.items ?? [];
    const totalHouseholds = householdsRes.body.data?.meta?.total ?? 0;
    assert(
      households.length > 0 && households.length === totalHouseholds,
      `Danh sách hộ gia đình không hợp lệ: length=${households.length}, total=${totalHouseholds}`,
    );

    const createCampaignRes = await requestJson<{
      id: number;
      title: string;
      totalHouseholds: number;
    }>('/campaigns', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Phí quản lý kiểm thử T12/2026',
        feeType: 'PHI_QUAN_LY',
        unitPrice: 7000,
        startDate: '2026-12-01',
        dueDate: '2026-12-31',
      }),
    });

    testCampaignId = createCampaignRes.body.data?.id;
    assert(
      typeof testCampaignId === 'number' && testCampaignId > 0,
      'Không nhận được testCampaignId khi tạo đợt thu',
    );

    const recordsRes = await requestJson<{
      items: Array<{
        id: number;
        householdId: number;
        amountDue: string | number;
        amountPaid: string | number;
        status: string;
      }>;
      meta: { total: number };
    }>(`/campaigns/${testCampaignId}/records?page=1&limit=100`, {
      method: 'GET',
      headers: authHeaders,
    });

    const records = recordsRes.body.data?.items ?? [];
    assert(
      records.length === totalHouseholds,
      `Số phiếu thu sinh ra (${records.length}) không khớp tổng số hộ (${totalHouseholds})`,
    );

    const householdMap = new Map(households.map((h) => [h.id, h]));
    for (const record of records) {
      const household = householdMap.get(record.householdId);
      assert(household, `Không tìm thấy householdId=${record.householdId}`);
      const expectedAmount = Math.round(Number(household.areaM2) * 7000);
      const actualAmount = Number(record.amountDue);
      assert(
        actualAmount === expectedAmount,
        `Sai amountDue tại hộ ${household.apartmentCode}: expected=${expectedAmount}, actual=${actualAmount}`,
      );
    }
    console.log(
      `[PASS] Luồng 2: Đã sinh ${records.length}/${totalHouseholds} phiếu thu và tính đúng phí theo diện tích.`,
    );

    // =========================================================================
    // LUỒNG 3: THU TIỀN & XUẤT BIÊN LAI
    // =========================================================================
    console.log('\n--- Luồng 3: Thu tiền & Xuất biên lai ---');
    const firstRecord = records[0];
    assert(firstRecord, 'Không có bản ghi phiếu thu nào để kiểm thử thu tiền');

    const payRes = await requestJson<{
      id: number;
      status: string;
      amountPaid: string | number;
    }>(`/records/${firstRecord.id}/pay`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amountPaid: Number(firstRecord.amountDue) }),
    });

    assert(
      payRes.body.data?.status === 'DA_DONG',
      `Trạng thái sau khi thu tiền phải là DA_DONG, nhận được: ${payRes.body.data?.status}`,
    );

    const receiptRes = await requestJson<{
      receiptCode: string;
      apartmentName: string;
      apartmentCode: string;
      ownerName: string;
      campaignTitle: string;
      feeType: string;
      amountPaid: number;
      paidAt: string;
      collectorName: string | null;
    }>(`/records/${firstRecord.id}/receipt`, {
      method: 'GET',
      headers: authHeaders,
    });

    const receipt = receiptRes.body.data;
    assert(
      receipt?.receiptCode &&
        receipt?.apartmentCode &&
        typeof receipt?.amountPaid === 'number' &&
        receipt.amountPaid > 0 &&
        receipt?.collectorName,
      `Biên lai thiếu thông tin bắt buộc: ${JSON.stringify(receipt)}`,
    );
    console.log(
      `[PASS] Luồng 3: Thu tiền thành công & xuất biên lai ${receipt.receiptCode} (${receipt.apartmentCode}, ${receipt.amountPaid}đ, thu bởi ${receipt.collectorName}).`,
    );

    // =========================================================================
    // LUỒNG 4: THỐNG KÊ DASHBOARD & XUẤT FILE EXCEL
    // =========================================================================
    console.log('\n--- Luồng 4: Thống kê Dashboard & Xuất file Excel ---');
    const overviewRes = await requestJson<{
      totalHouseholds: number;
      totalResidents: number;
      totalMandatoryCollected: number;
      totalMandatoryPending: number;
      totalVoluntaryCollected: number;
    }>('/statistics/overview', {
      method: 'GET',
      headers: authHeaders,
    });

    const overview = overviewRes.body.data;
    assert(
      overviewRes.status === 200 &&
        typeof overview?.totalHouseholds === 'number' &&
        overview.totalHouseholds >= 0 &&
        typeof overview?.totalResidents === 'number' &&
        overview.totalResidents >= 0 &&
        typeof overview?.totalMandatoryCollected === 'number' &&
        overview.totalMandatoryCollected >= 0,
      `Số liệu overview không hợp lệ: ${JSON.stringify(overview)}`,
    );

    const exportRes = await fetch(
      `${BASE_URL}/statistics/campaigns/${testCampaignId}/export`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    assert(
      exportRes.status === 200,
      `Export Excel trả về HTTP ${exportRes.status}`,
    );
    const contentType = exportRes.headers.get('content-type') ?? '';
    assert(
      contentType.includes('spreadsheetml.sheet'),
      `Content-Type không đúng định dạng Excel: ${contentType}`,
    );
    const arrayBuffer = await exportRes.arrayBuffer();
    assert(
      arrayBuffer.byteLength > 0,
      'File Excel xuất ra bị rỗng (byteLength === 0)',
    );
    console.log(
      `[PASS] Luồng 4: Dashboard overview hợp lệ & xuất Excel thành công (${arrayBuffer.byteLength} bytes).`,
    );
  } catch (error) {
    hasFailure = true;
    console.error('[FAIL] Kiểm thử tích hợp thất bại:', error);
  } finally {
    if (testCampaignId !== null) {
      try {
        await prisma.feeRecord.deleteMany({
          where: { campaignId: testCampaignId },
        });
        await prisma.feeCampaign.delete({
          where: { id: testCampaignId },
        });
        console.log(
          `[CLEANUP] Đã xóa sạch dữ liệu test (campaignId=${testCampaignId}).`,
        );
      } catch (cleanupError) {
        hasFailure = true;
        console.error('[FAIL] Lỗi khi dọn dẹp dữ liệu test:', cleanupError);
      }
    }
    await prisma.$disconnect();
  }

  if (hasFailure) {
    process.exit(1);
  }
  console.log('\n🎉 TẤT CẢ 4 LUỒNG KIỂM THỬ ĐỀU PASS 100%!');
  process.exit(0);
}

main();
