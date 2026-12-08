# Hệ thống Quản lý Cư dân & Thu phí Chung cư BlueMoon (v2.0)

Dự án xây dựng hệ thống quản lý vận hành toàn diện cho Ban Quản Trị (BQT) chung cư BlueMoon, phục vụ quản lý hồ sơ hộ gia đình (căn hộ), biến động nhân khẩu (thường trú, tạm trú, tạm vắng, chuyển đi), quản lý phương tiện gửi xe, lập các đợt thu phí (theo diện tích, phí gửi xe tự động, quỹ tự nguyện và thu hộ Điện/Nước/Internet), thu tiền tại quầy, import hóa đơn Excel, in biên lai và xuất bảng kê Excel.

---

## 1. Tổng quan & Kiến trúc hệ thống

Hệ thống được tổ chức theo mô hình **Monorepo 2 tầng tách biệt (Client–Server)**:

- **Backend (`backend-nestjs`)**: RESTful API phát triển bằng **NestJS 11** + **TypeScript**, sử dụng **Prisma ORM 7** (`@prisma/adapter-mariadb`) kết nối **MySQL**, xác thực bằng **JWT Passport**, tài liệu hóa API tự động với **Swagger**, chuẩn hóa dữ liệu qua `ValidationPipe` (`class-validator`), `TransformInterceptor` và `AllExceptionsFilter`, xuất/nhập bảng kê Excel bằng **ExcelJS**.
- **Frontend (`frontend`)**: Ứng dụng SPA phát triển bằng **React 19** + **TypeScript** + **Vite 8**, giao diện quản trị **Ant Design 6** (`@ant-design/icons`), điều hướng **React Router 7**, gọi API qua **Axios** (tự động gắn JWT và xử lý lỗi tập trung) và xử lý thời gian bằng **Dayjs**.

### Cấu trúc thư mục chính

```text
Project1/
├── .cursorrules                        # Quy chuẩn phát triển toàn dự án
├── README.md                           # Tài liệu hướng dẫn & báo cáo dự án (v2.0)
├── backend-nestjs/                     # Tầng Backend API (NestJS + Prisma 7)
│   ├── prisma/
│   │   ├── migrations/                 # Lịch sử migration MySQL (gồm upgrade_v2_vehicles_utilities)
│   │   ├── schema.prisma               # Định nghĩa Enum & 6 Model dữ liệu
│   │   └── seed.ts                     # Dữ liệu mẫu (2 user, 10 hộ, 25 nhân khẩu, 12 xe, 3 đợt thu)
│   ├── prisma.config.ts                # Cấu hình Prisma 7 CLI & seed
│   ├── scripts/
│   │   ├── verify-api.ts               # Script kiểm thử tích hợp tự động luồng v1.0
│   │   └── verify-v2.ts                # Script kiểm thử tích hợp tự động luồng v2.0 (10 bước)
│   └── src/
│       ├── common/                     # Hạ tầng dùng chung (PaginationDto, TransformInterceptor, AllExceptionsFilter)
│       ├── prisma/                     # PrismaModule & PrismaService (kết nối MySQL qua PrismaMariaDb)
│       ├── modules/
│       │   ├── auth/                   # Đăng ký, đăng nhập JWT, hồ sơ & đổi mật khẩu
│       │   ├── households/             # Quản lý hộ gia đình / căn hộ
│       │   ├── residents/              # Quản lý nhân khẩu & biến động cư trú
│       │   ├── vehicles/               # Quản lý phương tiện (XE_MAY / O_TO) & tính phí gửi xe tháng
│       │   ├── campaigns/              # Lập đợt thu phí (diện tích, gửi xe tự động, thu hộ, tự nguyện)
│       │   ├── collections/            # Thu tiền, thu gộp quỹ, sửa lẻ, import/export mẫu thu hộ & biên lai
│       │   └── statistics/             # Thống kê Dashboard v2.0 & xuất bảng kê Excel 11 cột (.xlsx)
│       ├── app.module.ts
│       └── main.ts
└── frontend/                           # Tầng Giao diện người dùng (React + TypeScript + Ant Design)
    └── src/
        ├── api/                        # axiosClient, householdsApi, residentsApi, vehiclesApi, campaignsApi, collectionsApi, statisticsApi
        ├── components/                 # ProtectedRoute bảo vệ route nội bộ
        ├── context/                    # AuthContext quản lý phiên đăng nhập JWT
        ├── layouts/                    # MainLayout (Sidebar xanh navy #0f294a, Header, Dropdown user)
        ├── pages/                      # LoginPage, RegisterPage, DashboardPage, HouseholdsPage, ResidentsPage, VehiclesPage, CampaignsPage, CollectionsPage, ProfilePage
        ├── types/                      # Khai báo TypeScript interface đồng bộ với DTO backend
        ├── utils/                      # FEE_TYPE_META, formatCurrency, formatDate, formatDateTime
        ├── App.tsx
        └── index.css                   # CSS nền & cấu hình @media print cho biên lai
```

### Sơ đồ quan hệ thực thể (ER Diagram — 6 bảng)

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

    vehicles {
        INT id PK
        INT household_id FK
        ENUM vehicle_type "XE_MAY | O_TO"
        VARCHAR license_plate UK
        VARCHAR brand "Nullable"
        BOOLEAN is_active "Default true"
        DATETIME registered_at
    }

    fee_campaigns {
        INT id PK
        VARCHAR title
        ENUM feeType "PHI_DICH_VU | PHI_QUAN_LY | QUY_TU_NGUYEN | PHI_GUI_XE | TIEN_DIEN | TIEN_NUOC | TIEN_INTERNET"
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
        TEXT note "Nullable - Diễn giải xe / chỉ số"
    }

    users ||--o{ fee_campaigns : "createdBy (tạo đợt thu)"
    users ||--o{ fee_records : "collector (thu tiền)"
    households ||--o{ residents : "chứa (onDelete Restrict)"
    households ||--o{ vehicles : "sở hữu (onDelete Cascade)"
    households ||--o{ fee_records : "phải đóng"
    fee_campaigns ||--o{ fee_records : "gồm (onDelete Cascade)"
```

#### Vai trò từng bảng trong MySQL
| Bảng | Model Prisma | Vai trò chính |
| --- | --- | --- |
| `users` | `User` | Lưu tài khoản cán bộ Ban quản trị (`ADMIN_BQT`, `STAFF_BQT`) phục vụ đăng nhập, phân công tạo đợt thu và ghi nhận người thu tiền. |
| `households` | `Household` | Quản lý thông tin căn hộ (mã căn duy nhất, tầng, diện tích `m²`, chủ hộ, SĐT); làm gốc tính phí theo diện tích và liên kết nhân khẩu/xe. |
| `residents` | `Resident` | Quản lý nhân khẩu gắn với từng hộ (`onDelete: Restrict` để tránh xóa nhầm hộ còn người ở), lưu ngày sinh, CCCD, quan hệ và trạng thái cư trú. |
| `vehicles` | `Vehicle` | Quản lý phương tiện đăng ký của từng hộ (`XE_MAY` 70.000đ/tháng, `O_TO` 1.200.000đ/tháng, biển số duy nhất, trạng thái `is_active` đang gửi/ngừng gửi). |
| `fee_campaigns` | `FeeCampaign` | Lưu các đợt thu phí hàng tháng (theo diện tích, phí gửi xe tự động, thu hộ Điện/Nước/Internet) hoặc các đợt vận động quỹ tự nguyện. |
| `fee_records` | `FeeRecord` | Bảng công nợ & lịch sử thu chi tiết cho từng cặp `(householdId, campaignId)` duy nhất, kèm cột `note` lưu diễn giải số lượng xe hoặc chỉ số điện/nước. |

---

## 2. Hướng dẫn cài đặt & Khởi chạy từng bước

### Yêu cầu môi trường
- **Node.js**: phiên bản `>= 18` (khuyến nghị `20.x` hoặc `22.x`).
- **MySQL Server**: đang chạy trên cổng mặc định `3306`.

---

### Bước 1 — Cài đặt & Khởi chạy Backend (`backend-nestjs`)

1. Di chuyển vào thư mục `backend-nestjs` và cài đặt thư viện:
   ```bash
   cd backend-nestjs
   npm install
   ```

2. Tạo/kiểm tra file `.env` tại `backend-nestjs/.env`:
   ```env
   DATABASE_URL="mysql://root:123456@localhost:3306/prj1_database_v2"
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

5. Chạy bộ script kiểm thử tích hợp tự động (khi Backend đang chạy ở cổng `3000`):
   ```bash
   # Kiểm thử các luồng nền tảng v1.0
   npx ts-node scripts/verify-api.ts

   # Kiểm thử toàn diện các luồng v2.0 (Vehicles, Phí gửi xe, Thu hộ & Import Excel, Overview v2.0)
   npx ts-node scripts/verify-v2.ts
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

## 3. Kịch bản Demo Các Luồng Nghiệp vụ Chính (v2.0)

Sau khi chạy `npx prisma db seed`, hệ thống có sẵn 2 tài khoản Ban quản trị (mật khẩu đều là `123456`):
- **Trưởng Ban quản trị (`ADMIN_BQT`)**: `admin` / `123456`
- **Cán bộ thu phí (`STAFF_BQT`)**: `thungan` / `123456`

### Luồng 1 — Đăng nhập, Dashboard tổng quan v2.0 & Quản lý tài khoản BQT
1. Truy cập `http://localhost:5173/login`, bấm nút **Điền nhanh** (`admin` / `123456`) và đăng nhập.
2. Quan sát màn hình **Tổng quan & Thống kê (`/dashboard`)**:
   - Hàng KPI dân cư & tài chính v1.0: Tổng số căn hộ (`10 hộ`), Tổng số nhân khẩu (`25 người` kèm Thường trú / Tạm trú / Tạm vắng), Đã thu & Còn nợ phí bắt buộc, Quỹ đóng góp tự nguyện.
   - Hàng KPI v2.0: Doanh thu **Phí gửi xe đã thu**, **Thu hộ Điện / Nước / Internet**, và tổng **Phương tiện đang gửi** (`12 xe` — `8 xe máy · 4 ô tô`).
   - Bảng tiến độ 5 đợt thu gần nhất kèm thanh phần trăm hoàn thành và bảng tổng hợp các quỹ tự nguyện.
3. Bấm vào tên cán bộ ở góc phải Header -> **Hồ sơ cá nhân** (`/profile`) để thử cập nhật họ tên/SĐT (Header cập nhật ngay lập tức) hoặc đổi mật khẩu.

### Luồng 2 — Quản lý Hộ gia đình, Nhân khẩu & Phương tiện
1. **Quản lý Hộ gia đình (`/households`)**:
   - Tìm kiếm theo mã căn (`PH3001`) hoặc lọc theo tầng (`Tầng 1`–`Tầng 30`).
   - Bấm **Chi tiết** trên một căn hộ để mở Drawer gồm 3 tab: **Thành viên trong hộ**, **Lịch sử nộp phí**, và **Phương tiện đăng ký** (hiển thị danh sách xe và tổng phí gửi xe hàng tháng của hộ đó).
   - Thử bấm **Xóa** hộ đang có nhân khẩu/công nợ để kiểm chứng luật chặn xóa bảo vệ dữ liệu.
2. **Quản lý Nhân khẩu (`/residents`)**:
   - Lọc kết hợp theo trạng thái (`Thường trú`, `Tạm trú`, `Tạm vắng`, `Chuyển đi`), tầng hoặc từ khóa; bấm **Biến động** để khai báo tạm trú/tạm vắng/chuyển đi.
3. **Quản lý Phương tiện (`/vehicles`)**:
   - Quan sát 3 thẻ thống kê (Tổng xe máy `70.000đ/tháng`, Tổng ô tô `1.200.000đ/tháng`, Dự thu phí gửi xe hàng tháng).
   - Bấm **+ Đăng ký xe mới** (nhập biển số sẽ tự chuẩn hóa viết hoa, kiểm tra trùng lặp), hoặc bấm **Sửa** để bật/tắt công tắc `Đang gửi / Đã ngừng` (`isActive`).

### Luồng 3 — Lập đợt thu phí (Diện tích, Gửi xe tự động, Thu hộ & Quỹ tự nguyện)
1. Vào **Quản lý Khoản thu (`/campaigns`)**, bấm **+ Tạo đợt thu mới**:
   - **Phí quản lý / Phí dịch vụ (`PHI_QUAN_LY`, `PHI_DICH_VU`)**: Nhập đơn giá/m², hệ thống tự động tính `Math.round(areaM2 * unitPrice)` cho toàn bộ hộ.
   - **Phí gửi xe tháng (`PHI_GUI_XE`)**: Hệ thống tự động tổng hợp xe đang hoạt động (`isActive = true`) của từng hộ, chỉ tạo phiếu thu cho hộ có >= 1 xe với `amountDue = (xeMay * 70.000) + (oTo * 1.200.000)` và tự sinh `note` diễn giải chi tiết.
   - **Thu hộ Điện / Nước / Internet (`TIEN_DIEN`, `TIEN_NUOC`, `TIEN_INTERNET`)**: Sinh sẵn phiếu thu (= `0đ`) cho các hộ để chờ cập nhật hóa đơn.
   - **Quỹ tự nguyện (`QUY_TU_NGUYEN`)**: Ẩn ô đơn giá, mở danh sách đóng góp tùy tâm cho các hộ.

### Luồng 4 — Thu phí tại quầy, Import/Export Thu hộ, In biên lai & Xuất Excel
1. Từ **Quản lý Khoản thu**, bấm **Thu phí** để mở `/collections?campaignId=...`:
   - **Với đợt thu hộ (`TIEN_DIEN`, `TIEN_NUOC`, `TIEN_INTERNET`)**: Dùng thanh công cụ **Tải file Excel mẫu** (`mau-thu-ho.xlsx`), điền số tiền & ghi chú chỉ số rồi bấm **Import hóa đơn Excel** để cập nhật hàng loạt; hoặc bấm biểu tượng bút chì ở cột **Phải đóng** để sửa trực tiếp mức thu từng căn hộ chưa đóng.
   - **Thu lẻ & Thu gộp**: Thu tiền khoản bắt buộc (khóa đúng bằng `amountDue`), đóng góp cộng dồn quỹ tự nguyện hoặc bấm **Thu gộp nhiều quỹ tự nguyện** (`POST /api/records/pay-batch`).
   - **Xem & In biên lai**: Bấm **Phiếu thu** ở khoản đã đóng để xem biên lai đầy đủ mã phiếu, số tiền, diễn giải và bấm **In phiếu thu** (`window.print()`).
   - **Xuất bảng kê tổng hợp**: Tại `/campaigns`, bấm **Xuất Excel** để tải file `bang-ke-thu-phi-<id>.xlsx` gồm 11 cột (đầy đủ cột **Diễn giải / Ghi chú** và dòng **TỔNG CỘNG**).

---

## 4. Định hướng Mở rộng Tiếp theo (v3.0)

Trên nền tảng hoàn chỉnh của phiên bản v2.0, hệ thống có thể tiếp tục phát triển ở v3.0:
1. **Thanh toán trực tuyến & Đối soát QR (VietQR)**: Tự động tạo mã QR thanh toán theo từng `FeeRecord` và cập nhật trạng thái `DA_DONG` qua webhook ngân hàng.
2. **Cổng thông tin Cư dân & Thông báo tự động**: Cư dân đăng nhập xem công nợ, lịch sử biên lai và nhận thông báo nhắc hạn nộp phí qua Email/Zalo OA.
