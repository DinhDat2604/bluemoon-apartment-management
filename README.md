# Hệ thống Quản lý Cư dân & Thu phí Chung cư BlueMoon (v3.0)

Hệ thống quản lý vận hành toàn diện cho **Khu chung cư BlueMoon 30 tầng**, phục vụ đồng thời **Ban Quản Trị (BQT)** trong công tác quản trị cư dân – tài chính và **Cư dân** qua Cổng thông tin trực tuyến (`/resident-portal`).

---

## 1. Công nghệ sử dụng

| Tầng hệ thống | Công nghệ & Thư viện chính |
| :--- | :--- |
| **Backend (`backend-nestjs`)** | **NestJS 11** (`^11.0.1`), **TypeScript** (`^5.7.3`), **Prisma ORM 7** (`7.9.0` kèm `@prisma/adapter-mariadb`), **MySQL** (`mariadb` `^3.5.5`), **JWT Passport** (`@nestjs/jwt` `11.0.2`, `passport-jwt` `4.0.1`), **Swagger** (`@nestjs/swagger` `11.4.8`), **class-validator** (`0.15.1`), **class-transformer** (`0.5.1`), **bcrypt** (`6.0.0`), **ExcelJS** (`4.4.0`) |
| **Frontend (`frontend`)** | **React 19** (`^19.3.1`), **TypeScript** (`~6.0.3`), **Vite 8** (`^8.3.4`), **Ant Design 6** (`6.7.3`, `@ant-design/icons` `6.3.4`), **React Router 7** (`7.18.7`), **Axios** (`1.22.0`), **Dayjs** (`1.11.23`), **Recharts** (`^3.11.3`), **html2canvas** (`^1.4.1`), **CSS3** (Responsive Grid & `@media print`) |

---

## 2. Các phân hệ tính năng chính

1. **Căn hộ & Sơ đồ 30 tầng:** Trực quan hóa căn hộ từ tầng 1 đến tầng 30 theo trạng thái (*Trống*, *Chính chủ*, *Cho thuê*) kèm diện tích ($\text{m}^2$), xem nhanh thành viên và hóa đơn gần nhất của từng căn hộ.
2. **Quản lý Hộ gia đình & Hồ sơ Cư dân:** Quản lý thông tin chủ hộ, quan hệ thành viên, hình thức cư trú (*Thường trú / Tạm trú*), liên kết hộ vào căn hộ trống và kiểm tra/xuất biểu mẫu khai báo tạm trú Excel.
3. **Hóa đơn & Thu phí Chung cư:** Cấu hình linh hoạt đơn giá (`PER_M2`, `METER`, `FIXED`); tự động tính phí quản lý & dịch vụ theo diện tích $\text{m}^2$, gợi ý chỉ số điện/nước cũ từ kỳ trước, chốt công tơ hàng tháng; hỗ trợ xác nhận thu tiền, tải biên lai `.PNG` (`html2canvas`) và in PDF (`window.print()`).
4. **Đóng góp & Quỹ tự nguyện:** Quản lý tách biệt hoàn toàn các đợt vận động quỹ phối hợp Tổ dân phố (*Quỹ Vì người nghèo*, *Quỹ Vì biển đảo Việt Nam*...); hỗ trợ ghi nhận ủng hộ theo hộ/từng thành viên (cho phép một hộ ủng hộ nhiều lần, không giới hạn mức tiền), nhập nhanh hàng loạt, xuất bảng kê công khai `.xlsx`/PDF khổ A4 và phiếu xác nhận `.PNG`.
5. **Báo cáo, Phân quyền & Nhật ký:** Biểu đồ cột đôi doanh thu thực thu vs dự kiến 12 tháng (`Recharts`), theo dõi danh sách căn hộ nợ đọng quá hạn, xuất báo cáo Excel 2 sheet (*Theo căn hộ* & *Theo hộ gia đình*), phân quyền RBAC 3 vai trò (`ADMIN_BQT`, `STAFF_BQT`, `RESIDENT`) và ghi vết `AuditLog`.
6. **Cổng thông tin Cư dân (`/resident-portal`):** Giao diện Responsive 2 cột trên Desktop và thu gọn thông minh trên Mobile giúp cư dân xem thông tin căn hộ & thành viên trong hộ, tra cứu hóa đơn theo kỳ, tải biên lai `.PNG`/PDF, sao chép nhanh thông tin chuyển khoản và theo dõi lịch sử đóng góp tự nguyện kèm phiếu xác nhận của gia đình.

---

## 3. Cấu trúc thư mục dự án

```text
bluemoon-apartment-management/
├── .cursorrules                        # Quy chuẩn kiến trúc & phát triển dự án
├── .gitignore                          # Quy tắc loại trừ node_modules, dist, .env, generated
├── README.md                           # Tài liệu hệ thống phiên bản v3.0
├── backend-nestjs/                     # Tầng RESTful API (NestJS 11 + Prisma 7 + MySQL)
│   ├── .env.example                    # Mẫu biến môi trường cho Backend
│   ├── prisma.config.ts                # Cấu hình Prisma 7 CLI & đường dẫn seed
│   ├── prisma/
│   │   ├── migrations/                 # Lịch sử migration cơ sở dữ liệu MySQL
│   │   ├── schema.prisma               # Định nghĩa Enum & 9 Model dữ liệu
│   │   └── seed.ts                     # Nạp dữ liệu mẫu 60 căn hộ, 15 hộ, 35 cư dân, 30 hóa đơn & 2 quỹ
│   └── src/
│       ├── common/                     # PaginationDto, TransformInterceptor, AllExceptionsFilter
│       ├── prisma/                     # PrismaModule & PrismaService (PrismaMariaDb adapter)
│       ├── modules/
│       │   ├── apartments/             # Quản lý căn hộ & sơ đồ 30 tầng
│       │   ├── audit-logs/             # Nhật ký thao tác hệ thống (ADMIN_BQT)
│       │   ├── auth/                   # Đăng ký, đăng nhập JWT, hồ sơ & đổi mật khẩu
│       │   ├── contributions/          # Đợt vận động quỹ, đóng góp lẻ/hàng loạt & xuất bảng công khai
│       │   ├── fee-configs/            # Cấu hình danh mục đơn giá phí quản lý, dịch vụ, điện, nước
│       │   ├── households/             # Quản lý hộ gia đình & gắn căn hộ
│       │   ├── invoices/               # Lập hóa đơn tháng, chốt điện nước & thu tiền
│       │   ├── reports/                # Báo cáo doanh thu, nợ đọng & xuất Excel 2 sheet
│       │   ├── resident-portal/        # API riêng cho cư dân tra cứu căn hộ, hóa đơn & quỹ
│       │   ├── residents/              # Hồ sơ cư dân & xuất tạm trú
│       │   ├── statistics/             # Thống kê tổng quan Dashboard
│       │   └── users/                  # Quản lý & gán tài khoản cư dân (ADMIN_BQT)
│       ├── app.module.ts
│       └── main.ts
└── frontend/                           # Tầng SPA (React 19 + TypeScript + Vite 8 + Ant Design 6)
    ├── .env.development                # Biến môi trường dev (VITE_BACKEND_URL)
    ├── .env.production                 # Biến môi trường production
    ├── index.html
    ├── package.json
    └── src/
        ├── api/                        # axiosClient & các module gọi REST API
        ├── components/                 # ProtectedRoute, ChangePasswordModal
        ├── context/                    # AuthContext quản lý phiên đăng nhập JWT
        ├── layouts/                    # MainLayout (Sidebar BQT, Header tìm nhanh căn hộ)
        ├── pages/                      # DashboardPage, ApartmentsPage, HouseholdsPage, ResidentsPage,
        │                               # FeeConfigsPage, InvoicesPage, ContributionsPage, ReportsPage,
        │                               # UsersPage, AuditLogsPage, ProfilePage, ResidentPortalPage, LoginPage, RegisterPage
        ├── types/                      # Khai báo TypeScript interface đồng bộ DTO backend
        ├── utils/                      # Hàm format tiền tệ VNĐ & ngày giờ
        ├── App.tsx
        └── index.css                   # CSS tổng cục & @media print cho biên lai / phiếu xác nhận
```

---

## 4. Hướng dẫn cài đặt & Khởi chạy từng bước

### Yêu cầu môi trường
- **Node.js** `>= 20 LTS` (khuyến nghị `20.x` hoặc `22.x`) và `npm`
- **MySQL Server** `>= 8.0` (đã khởi tạo schema trống, ví dụ `bluemoon_db`)

### Bước 1 — Cài đặt & Khởi chạy Backend (`backend-nestjs`)

```bash
cd backend-nestjs
npm install
```

Tạo file `.env` từ mẫu `.env.example` và cập nhật chuỗi kết nối MySQL cùng `JWT_SECRET` phù hợp:

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Nội dung `.env` tham khảo:

```env
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/bluemoon_db"
JWT_SECRET="change-this-to-a-strong-random-secret"
PORT=3000
```

Sinh Prisma Client, áp dụng toàn bộ migration và nạp dữ liệu mẫu:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

Khởi chạy Backend ở chế độ phát triển:

```bash
npm run start:dev
```

- API Endpoint gốc: `http://localhost:3000/api`
- Tài liệu Swagger UI: `http://localhost:3000/api/docs`

### Bước 2 — Cài đặt & Khởi chạy Frontend (`frontend`)

Mở một cửa sổ terminal mới tại thư mục gốc:

```bash
cd frontend
npm install
npm run dev
```

- Ứng dụng Web truy cập tại: `http://localhost:5173`
- Kiểm tra đóng gói production (`tsc -b && vite build`):

```bash
npm run build
```

---

## 5. Bảng tài khoản kiểm thử

Dữ liệu mẫu sau khi chạy `npx prisma db seed` (đối chiếu từ `backend-nestjs/prisma/seed.ts`):

| Vai trò (`Role`) | Tên đăng nhập (`username`) | Mật khẩu (`password`) | Phạm vi truy cập |
| :--- | :--- | :--- | :--- |
| `ADMIN_BQT` (Trưởng BQT) | `admin` | `Admin@123` | Toàn quyền quản trị, xóa dữ liệu, quản lý tài khoản (`/users`) và nhật ký thao tác (`/audit-logs`) |
| `STAFF_BQT` (Nhân viên BQT) | `staff` | `123456` | Quản lý căn hộ, hộ gia đình, cư dân, lập/thu hóa đơn, ghi nhận đóng góp tự nguyện & báo cáo |
| `RESIDENT` (Cư dân `P0101` / `HH-0101`) | `resident1` | `Resident@123` | Cổng thông tin Cư dân (`/resident-portal`): xem căn hộ, hóa đơn, biên lai & đóng góp tự nguyện |
| `RESIDENT` (Cư dân `P0102` / `HH-0102`) | `resident2` | `Resident@123` | Cổng thông tin Cư dân (`/resident-portal`) cho hộ thuê `HH-0102` |
