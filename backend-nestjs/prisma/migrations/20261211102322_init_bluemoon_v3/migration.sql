-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `fullName` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `role` ENUM('ADMIN_BQT', 'STAFF_BQT', 'RESIDENT') NOT NULL DEFAULT 'ADMIN_BQT',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `resident_id` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `users_username_key`(`username`),
    UNIQUE INDEX `users_resident_id_key`(`resident_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `apartments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `apartment_code` VARCHAR(191) NOT NULL,
    `floor` INTEGER NOT NULL,
    `area` DECIMAL(8, 2) NOT NULL,
    `status` ENUM('TRONG', 'CHINH_CHU', 'CHO_THUE') NOT NULL DEFAULT 'TRONG',
    `note` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `apartments_apartment_code_key`(`apartment_code`),
    INDEX `apartments_floor_idx`(`floor`),
    INDEX `apartments_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `households` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `household_code` VARCHAR(191) NOT NULL,
    `apartment_id` INTEGER NOT NULL,
    `head_name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `type` ENUM('CHINH_CHU', 'THUE_NHA') NOT NULL DEFAULT 'CHINH_CHU',
    `move_in_date` DATE NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `households_household_code_key`(`household_code`),
    UNIQUE INDEX `households_apartment_id_key`(`apartment_id`),
    INDEX `households_type_idx`(`type`),
    INDEX `households_is_active_idx`(`is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `residents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `household_id` INTEGER NOT NULL,
    `full_name` VARCHAR(191) NOT NULL,
    `dob` DATE NULL,
    `gender` VARCHAR(191) NULL,
    `cccd` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `backup_phone` VARCHAR(191) NULL,
    `permanent_address` VARCHAR(191) NOT NULL,
    `relationship` VARCHAR(191) NOT NULL DEFAULT 'Thành viên',
    `residence_type` ENUM('THUONG_TRU', 'TAM_TRU') NOT NULL DEFAULT 'THUONG_TRU',
    `start_date` DATE NOT NULL,
    `is_head` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `residents_cccd_key`(`cccd`),
    INDEX `residents_cccd_idx`(`cccd`),
    INDEX `residents_phone_idx`(`phone`),
    INDEX `residents_household_id_is_active_idx`(`household_id`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fee_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `unit_price` DECIMAL(12, 2) NOT NULL,
    `calc_type` VARCHAR(191) NOT NULL DEFAULT 'FIXED',
    `is_fixed_monthly` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `fee_configs_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `entity_type` VARCHAR(191) NOT NULL,
    `entity_id` INTEGER NULL,
    `details` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoice_code` VARCHAR(191) NOT NULL,
    `apartment_id` INTEGER NOT NULL,
    `household_id` INTEGER NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `management_fee` DECIMAL(12, 2) NOT NULL,
    `area_snapshot` DECIMAL(8, 2) NOT NULL,
    `electric_old` INTEGER NOT NULL,
    `electric_new` INTEGER NOT NULL,
    `electric_usage` INTEGER NOT NULL,
    `electric_unit_price` DECIMAL(12, 2) NOT NULL,
    `electric_total` DECIMAL(12, 2) NOT NULL,
    `water_old` INTEGER NOT NULL,
    `water_new` INTEGER NOT NULL,
    `water_usage` INTEGER NOT NULL,
    `water_unit_price` DECIMAL(12, 2) NOT NULL,
    `water_total` DECIMAL(12, 2) NOT NULL,
    `fixed_fee_total` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `fixed_fee_details` TEXT NULL,
    `total_amount` DECIMAL(12, 2) NOT NULL,
    `due_date` DATE NOT NULL,
    `status` ENUM('CHUA_THANH_TOAN', 'DA_THANH_TOAN') NOT NULL DEFAULT 'CHUA_THANH_TOAN',
    `payment_method` ENUM('TIEN_MAT', 'CHUYEN_KHOAN') NULL,
    `paid_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `invoices_invoice_code_key`(`invoice_code`),
    INDEX `invoices_apartment_id_year_month_idx`(`apartment_id`, `year`, `month`),
    INDEX `invoices_household_id_idx`(`household_id`),
    INDEX `invoices_status_due_date_idx`(`status`, `due_date`),
    INDEX `invoices_year_month_idx`(`year`, `month`),
    UNIQUE INDEX `invoices_apartment_id_month_year_key`(`apartment_id`, `month`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contribution_campaigns` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `organizer` VARCHAR(191) NOT NULL DEFAULT 'BQT phối hợp Tổ dân phố & UBND Phường',
    `description` TEXT NULL,
    `suggested_amount` DECIMAL(12, 2) NULL,
    `start_date` DATE NOT NULL,
    `end_date` DATE NULL,
    `status` ENUM('DANG_MO', 'DA_DONG') NOT NULL DEFAULT 'DANG_MO',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `contribution_campaigns_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `contribution_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `campaign_id` INTEGER NOT NULL,
    `household_id` INTEGER NULL,
    `resident_id` INTEGER NULL,
    `apartment_code` VARCHAR(191) NULL,
    `household_code` VARCHAR(191) NULL,
    `contributor_name` VARCHAR(191) NOT NULL,
    `relationship` VARCHAR(191) NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `payment_method` ENUM('TIEN_MAT', 'CHUYEN_KHOAN') NOT NULL DEFAULT 'TIEN_MAT',
    `contributed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `note` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `contribution_records_campaign_id_idx`(`campaign_id`),
    INDEX `contribution_records_household_id_idx`(`household_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_resident_id_fkey` FOREIGN KEY (`resident_id`) REFERENCES `residents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `households` ADD CONSTRAINT `households_apartment_id_fkey` FOREIGN KEY (`apartment_id`) REFERENCES `apartments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `residents` ADD CONSTRAINT `residents_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_apartment_id_fkey` FOREIGN KEY (`apartment_id`) REFERENCES `apartments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_campaign_id_fkey` FOREIGN KEY (`campaign_id`) REFERENCES `contribution_campaigns`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_resident_id_fkey` FOREIGN KEY (`resident_id`) REFERENCES `residents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
