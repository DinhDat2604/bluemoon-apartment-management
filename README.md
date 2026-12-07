# Hệ thống Quản lý Cư dân & Thu phí Chung cư BlueMoon

Dự án xây dựng hệ thống quản lý vận hành cho Ban Quản Trị (BQT) chung cư BlueMoon, phục vụ quản lý hồ sơ hộ gia đình (căn hộ), biến động nhân khẩu (thường trú, tạm trú, tạm vắng, chuyển đi), lập các đợt thu phí bắt buộc theo diện tích, vận động quỹ đóng góp tự nguyện, thu tiền tại quầy, in biên lai và xuất bảng kê Excel.

---

## 1. Tổng quan & Kiến trúc hệ thống

Hệ thống được tổ chức theo mô hình **Monorepo 2 tầng tách biệt (Client–Server)**:

- **Backend (`backend-nestjs`)**: RESTful API phát triển bằng **NestJS 11** + **TypeScript**, sử dụng **Prisma ORM 7** (`@prisma/adapter-mariadb`) kết nối **MySQL**, xác thực bằng **JWT Passport**, tài liệu hóa API tự động với **Swagger**, chuẩn hóa dữ liệu qua `ValidationPipe` (`class-validator`), `TransformInterceptor` và `AllExceptionsFilter`, xuất báo cáo bằng **ExcelJS**.
- **Frontend (`frontend`)**: Ứng dụng SPA phát triển bằng **React 19** + **TypeScript** + **Vite 8**, giao diện quản trị **Ant Design 6** (`@ant-design/icons`), điều hướng **React Router 7**, gọi API qua **Axios** (tự động gắn JWT và xử lý lỗi tập trung) và xử lý thời gian bằng **Dayjs**.

### Cấu trúc thư mục chính

```text
Project1/
├── .cursorrules                        # Quy chuẩn phát triển toàn dự án
├── README.md                           # Tài liệu hướng dẫn & báo cáo dự án
├── backend-nestjs/                     # Tầng Backend API (NestJS + Prisma 7)
│   ├── prisma/
│   │   ├── migrations/                 # Lịch sử migration MySQL
│   │   ├── schema.prisma               # Định nghĩa Enum & 5 Model dữ liệu
│   │   └── seed.ts                     # Script nạp dữ liệu mẫu (admin, thungan, 10 hộ, 25 nhân khẩu, 3 đợt thu)
│   ├── prisma.config.ts                # Cấu hình Prisma 7 CLI & seed
│   ├── scripts/
│   │   └── verify-api.ts               # Script kiểm thử tích hợp tự động 4 luồng nghiệp vụ
│   └── src/
│       ├── common/                     # Hạ tầng dùng chung (PaginationDto, TransformInterceptor, AllExceptionsFilter)
│       ├── prisma/                     # PrismaModule & PrismaService (kết nối MySQL qua PrismaMariaDb)
│       ├── modules/
│       │   ├── auth/                   # Đăng ký, đăng nhập JWT, hồ sơ & đổi mật khẩu
│       │   ├── households/             # Quản lý hộ gia đình / căn hộ
│       │   ├── residents/              # Quản lý nhân khẩu & biến động cư trú
│       │   ├── campaigns/              # Lập đợt thu phí & sinh phiếu thu tự động
│       │   ├── collections/            # Thu tiền tại quầy, thu gộp quỹ & xuất biên lai
│       │   └── statistics/             # Thống kê Dashboard & xuất bảng kê Excel (.xlsx)
│       ├── app.module.ts
│       └── main.ts
└── frontend/                           # Tầng Giao diện người dùng (React + TypeScript + Ant Design)
    └── src/
        ├── api/                        # Tầng gọi API (axiosClient, householdsApi, residentsApi, campaignsApi, collectionsApi, statisticsApi)
        ├── components/                 # ProtectedRoute bảo vệ route nội bộ
        ├── context/                    # AuthContext quản lý phiên đăng nhập JWT
        ├── layouts/                    # MainLayout (Sidebar xanh navy #0f294a, Header, Dropdown user)
        ├── pages/                      # LoginPage, RegisterPage, DashboardPage, HouseholdsPage, ResidentsPage, CampaignsPage, CollectionsPage, ProfilePage
        ├── types/                      # Khai báo TypeScript interface đồng bộ với DTO backend
        ├── utils/                      # Hàm tiện ích formatCurrency, formatDate, formatDateTime
        ├── App.tsx
        └── index.css                   # CSS nền & cấu hình @media print cho biên lai
```

### Sơ đồ quan hệ thực thể (ER Diagram)

```mermaid
erDiagram
    users {
        INT id PK
        VARCHAR username UK
        VARCHAR passwordHash
        VARCHAR fullName
        VARCHAR phone
        ENUM role "ADMIN_BQT | STAFF_BQT"
        DATETIME createdAt
    }

    households {
        INT id PK
        VARCHAR apartmentCode UK
        INT floor
        DECIMAL areaM2 "DECIMAL(10,2)"
        VARCHAR ownerName
        VARCHAR phone
        DATETIME createdAt
    }

    residents {
        INT id PK
        INT householdId FK
        VARCHAR fullName
        DATE dob
        VARCHAR cccd UK "Nullable cho trẻ nhỏ"
        VARCHAR gender
        VARCHAR relationship
        ENUM status "THUONG_TRU | TAM_TRU | TAM_VANG | CHUYEN_DI"
        TEXT note "Nullable"
        DATETIME updatedAt
    }

    fee_campaigns {
        INT id PK
        VARCHAR title
        ENUM feeType "PHI_DICH_VU | PHI_QUAN_LY | QUY_TU_NGUYEN"
        DECIMAL unitPrice "DECIMAL(12,2)"
        BOOLEAN isMandatory
        DATETIME startDate
        DATETIME dueDate
        INT createdById FK
        DATETIME createdAt
    }

    fee_records {
        INT id PK
        INT householdId FK
        INT campaignId FK
        DECIMAL amountDue "DECIMAL(12,2)"
        DECIMAL amountPaid "DECIMAL(12,2)"
        ENUM status "CHUA_DONG | DA_DONG"
        DATETIME paidAt "Nullable"
        INT collectorId FK "Nullable"
    }

    users ||--o{ fee_campaigns : "createdBy (tạo đợt thu)"
    users ||--o{ fee_records : "collector (thu tiền)"
    households ||--o{ residents : "chứa (onDelete Restrict)"
    households ||--o{ fee_records : "phải đóng"
    fee_campaigns ||--o{ fee_records : "gồm (onDelete Cascade)"
```

#### Vai trò từng bảng trong MySQL
| Bảng | Model Prisma | Vai trò chính |
| --- | --- | --- |
| `users` | `User` | Lưu tài khoản cán bộ Ban quản trị (`ADMIN_BQT`, `STAFF_BQT`) phục vụ đăng nhập, phân công tạo đợt thu và ghi nhận người thu tiền. |
| `households` | `Household` | Quản lý thông tin căn hộ (mã căn duy nhất, tầng, diện tích `m²`, chủ hộ, SĐT); làm gốc tính phí dịch vụ/quản lý theo diện tích. |
| `residents` | `Resident` | Quản lý nhân khẩu gắn với từng hộ (`onDelete: Restrict` để tránh xóa nhầm hộ còn người ở), lưu ngày sinh, CCCD, quan hệ và trạng thái cư trú. |
| `fee_campaigns` | `FeeCampaign` | Lưu các đợt thu phí hàng tháng (bắt buộc theo `m²`) hoặc các đợt vận động quỹ tự nguyện. |
| `fee_records` | `FeeRecord` | Bảng công nợ & lịch sử thu chi tiết cho từng cặp `(householdId, campaignId)` duy nhất (`@@unique([householdId, campaignId])`). |

---

## 2. Hướng dẫn cài đặt & Khởi chạy từng bước

### Yêu cầu môi trường
- **Node.js**: phiên bản `>= 18` (khuyến nghị `20.x` hoặc `22.x`).
- **MySQL Server**: đang chạy trên cổng mặc định `3306` và đã tạo sẵn schema database (ví dụ `prj1_database`).

---

### Bước 1 — Cài đặt & Khởi chạy Backend (`backend-nestjs`)

1. Di chuyển vào thư mục `backend-nestjs` và cài đặt thư viện:
   ```bash
   cd backend-nestjs
   npm install
   ```

2. Tạo/kiểm tra file `.env` tại `backend-nestjs/.env`:
   ```env
   DATABASE_URL="mysql://root:123456@localhost:3306/prj1_database"
   JWT_SECRET="bluemoon-secret-key-2026"
   JWT_EXPIRES_IN="7d"
   PORT=3000
   ```

3. Sinh Prisma Client, đồng bộ migration và nạp dữ liệu mẫu (thực hiện **đúng thứ tự** sau cho Prisma 7):
   ```bash
   npx prisma generate
   npx prisma migrate dev
   npx prisma db seed
   ```
   > Lưu ý: Lệnh `npx prisma db seed` chạy qua cấu hình `migrations.seed` trong `prisma.config.ts` (`npx ts-node prisma/seed.ts`) bằng `upsert`, có thể chạy lại nhiều lần mà không gây trùng dữ liệu.

4. Khởi chạy Backend ở chế độ phát triển:
   ```bash
   npm run start:dev
   ```
   - API Endpoint gốc: `http://localhost:3000/api`
   - Tài liệu Swagger UI: `http://localhost:3000/api/docs`

5. (Tùy chọn) Chạy script kiểm thử tích hợp tự động 4 luồng nghiệp vụ khi server đang chạy ở cổng `3000`:
   ```bash
   npx ts-node scripts/verify-api.ts
   ```

---

### Bước 2 — Cài đặt & Khởi chạy Frontend (`frontend`)

1. Mở terminal mới, di chuyển vào thư mục `frontend` và cài đặt thư viện:
   ```bash
   cd frontend
   npm install
   ```

2. Khởi chạy giao diện phát triển với Vite:
   ```bash
   npm run dev
   ```
   - Truy cập ứng dụng tại: `http://localhost:5173`

---

## 3. Kịch bản Demo 4 Luồng Nghiệp vụ Chính

Sau khi chạy `npx prisma db seed`, hệ thống có sẵn 2 tài khoản Ban quản trị (mật khẩu đều là `123456`):
- **Trưởng Ban quản trị (`ADMIN_BQT`)**: `admin` / `123456`
- **Cán bộ thu phí (`STAFF_BQT`)**: `thungan` / `123456`

### Luồng 1 — Đăng nhập, Dashboard tổng quan & Quản lý tài khoản BQT
1. Truy cập `http://localhost:5173/login`, bấm nút **Điền nhanh** (`admin` / `123456`) và đăng nhập.
2. Quan sát màn hình **Tổng quan & Thống kê (`/dashboard`)**:
   - 4 thẻ KPI: Tổng số căn hộ (`10 hộ`), Tổng số nhân khẩu (`25 người` kèm phân bổ Thường trú / Tạm trú / Tạm vắng), Tổng đã thu & còn nợ phí bắt buộc, Tổng vận động quỹ tự nguyện.
   - Bảng tiến độ 5 đợt thu gần nhất kèm thanh phần trăm hoàn thành và bảng tổng hợp các quỹ tự nguyện.
3. Bấm vào tên cán bộ ở góc phải Header -> **Hồ sơ cá nhân** (`/profile`) để thử cập nhật họ tên/SĐT (Header cập nhật ngay lập tức) hoặc đổi mật khẩu.

### Luồng 2 — Quản lý Hộ gia đình & Biến động Nhân khẩu
1. Vào **Quản lý Hộ gia đình (`/households`)**:
   - Thử tìm kiếm theo mã căn (`PH3001`) hoặc lọc theo tầng (`Tầng 1`–`Tầng 30`).
   - Bấm **Chi tiết** trên một căn hộ để mở Drawer xem danh sách thành viên, cảnh báo công nợ hiện tại và lịch sử các khoản đã nộp.
   - Thử bấm **Xóa** một căn hộ đang có nhân khẩu/công nợ để kiểm chứng hệ thống chặn xóa với thông báo lỗi tiếng Việt rõ ràng; thêm mới một căn hộ trống (VD: `P1002`) rồi xóa thử thành công.
2. Vào **Quản lý Nhân khẩu (`/residents`)**:
   - Lọc theo trạng thái (`Thường trú`, `Tạm trú`, `Tạm vắng`, `Chuyển đi`), theo tầng hoặc tìm theo họ tên/CCCD.
   - Bấm **Biến động** ở một cư dân để khai báo chuyển trạng thái sang `TAM_VANG` / `TAM_TRU` kèm ghi chú lý do.

### Luồng 3 — Lập đợt thu phí theo diện tích & Quỹ tự nguyện
1. Vào **Quản lý Khoản thu (`/campaigns`)**, bấm **+ Tạo đợt thu mới**.
2. Chọn loại **Phí quản lý** (`PHI_QUAN_LY`), nhập tên đợt (VD: *"Phí quản lý Tháng 12/2026"*), đơn giá `7000` đ/m² và chọn khoảng thời gian thu.
3. Sau khi tạo, hệ thống tự động thực hiện Transaction sinh đồng loạt phiếu thu cho toàn bộ căn hộ với số tiền phải đóng bằng `Math.round(areaM2 * 7000)`.
4. Thử tạo thêm một đợt **Quỹ tự nguyện** (`QUY_TU_NGUYEN`) — giao diện tự động ẩn ô đơn giá và sinh danh sách đóng góp cho toàn bộ hộ.

### Luồng 4 — Thu phí tại quầy, Thu gộp, In biên lai & Xuất Excel
1. Từ màn hình **Quản lý Khoản thu**, bấm nút **Thu phí** ở đợt vừa tạo để chuyển sang `/collections?campaignId=...`.
2. **Thu lẻ khoản bắt buộc**: Bấm **Thu tiền** ở một hộ `CHUA_DONG` (số tiền phải thu được khóa đúng bằng `amountDue`), xác nhận thu -> trạng thái chuyển `Đã đóng` và ghi nhận người thu.
3. **Thu gộp nhiều quỹ tự nguyện**: Bấm **Thu gộp nhiều quỹ tự nguyện**, chọn một hộ gia đình, nhập số tiền ủng hộ cho nhiều quỹ cùng lúc và xác nhận thu gộp (`POST /api/records/pay-batch`).
4. **Xem & In biên lai**: Bấm **Phiếu thu** ở một khoản đã đóng để xem mẫu biên lai trang trọng và bấm **In phiếu thu** (`window.print()`).
5. **Xuất bảng kê Excel**: Quay lại `/campaigns`, bấm **Xuất Excel** để tải file `bang-ke-thu-phi-<id>.xlsx` có đầy đủ tiêu đề, định dạng số tiền `#,##0` và dòng `TỔNG CỘNG`.

---

## 4. Định hướng Mở rộng Phiên bản v2.0

Trên nền tảng kiến trúc hiện tại của BlueMoon, phiên bản v2.0 có thể mở rộng thuận lợi mà **không làm phá vỡ cấu trúc dữ liệu v1.0**:

1. **Quản lý phương tiện & Phí gửi xe hàng tháng**:
   - Bổ sung bảng `vehicles` liên kết `1-N` với `households` (lưu các trường: `householdId`, `licensePlate` biển số xe unique, `vehicleType` gồm `XE_MAY` đơn giá `70.000đ/tháng` và `O_TO` đơn giá `1.200.000đ/tháng`, `status` hoạt động/ngừng gửi).
   - Mở rộng enum `FeeType` thêm giá trị `PHI_GUI_XE`: khi tạo đợt thu `PHI_GUI_XE`, `CampaignsService` sẽ tự động đếm số xe máy và ô tô đang hoạt động của từng hộ để tính `amountDue` và sinh `FeeRecord` như các khoản phí bắt buộc hiện tại.

2. **Thu hộ tiện ích (Điện, Nước, Internet)**:
   - Bổ sung bảng `utility_readings` (lưu kỳ thu, loại tiện ích, chỉ số đầu kỳ/cuối kỳ hoặc lượng tiêu thụ từng căn hộ) và xây dựng tính năng **Import file Excel** chốt số tiêu thụ hàng tháng từ đơn vị cung cấp (sử dụng chính thư viện `exceljs` đã tích hợp sẵn).
   - Hệ thống tự động quy đổi thành tiền theo bậc thang/đơn giá và sinh `FeeRecord` thu hộ tập trung, cho phép cư dân thanh toán gộp phí quản lý, gửi xe và điện/nước trên **cùng một biên lai thu tiền**.
