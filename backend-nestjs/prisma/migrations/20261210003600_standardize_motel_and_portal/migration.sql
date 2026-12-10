-- DropForeignKey
ALTER TABLE `fee_campaigns` DROP FOREIGN KEY `fee_campaigns_createdById_fkey`;

-- DropForeignKey
ALTER TABLE `fee_records` DROP FOREIGN KEY `fee_records_campaignId_fkey`;

-- DropForeignKey
ALTER TABLE `fee_records` DROP FOREIGN KEY `fee_records_collectorId_fkey`;

-- DropForeignKey
ALTER TABLE `fee_records` DROP FOREIGN KEY `fee_records_householdId_fkey`;

-- DropForeignKey
ALTER TABLE `resident_histories` DROP FOREIGN KEY `resident_histories_changed_by_id_fkey`;

-- DropForeignKey
ALTER TABLE `resident_histories` DROP FOREIGN KEY `resident_histories_resident_id_fkey`;

-- DropForeignKey
ALTER TABLE `residents` DROP FOREIGN KEY `residents_householdId_fkey`;

-- DropForeignKey
ALTER TABLE `vehicles` DROP FOREIGN KEY `vehicles_household_id_fkey`;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `tenant_id` INTEGER NULL,
    MODIFY `phone` VARCHAR(191) NULL,
    MODIFY `role` ENUM('ADMIN_BQT', 'STAFF_BQT', 'TENANT') NOT NULL DEFAULT 'ADMIN_BQT';

-- DropTable
DROP TABLE `fee_campaigns`;

-- DropTable
DROP TABLE `fee_records`;

-- DropTable
DROP TABLE `households`;

-- DropTable
DROP TABLE `resident_histories`;

-- DropTable
DROP TABLE `residents`;

-- DropTable
DROP TABLE `vehicles`;

-- CreateTable
CREATE TABLE `fee_configs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NOT NULL,
    `unit_price` DECIMAL(12, 2) NOT NULL,
    `is_fixed_monthly` BOOLEAN NOT NULL DEFAULT false,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `fee_configs_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tenants` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_id` INTEGER NOT NULL,
    `full_name` VARCHAR(191) NOT NULL,
    `cccd` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `backup_phone` VARCHAR(191) NULL,
    `permanent_address` VARCHAR(191) NOT NULL,
    `start_date` DATE NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tenants_cccd_key`(`cccd`),
    INDEX `tenants_cccd_idx`(`cccd`),
    INDEX `tenants_phone_idx`(`phone`),
    INDEX `tenants_room_id_idx`(`room_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoice_code` VARCHAR(191) NOT NULL,
    `room_id` INTEGER NOT NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `room_price` DECIMAL(12, 2) NOT NULL,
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
    INDEX `invoices_room_id_year_month_idx`(`room_id`, `year`, `month`),
    UNIQUE INDEX `invoices_room_id_month_year_key`(`room_id`, `month`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `users_tenant_id_key` ON `users`(`tenant_id`);

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_tenant_id_fkey` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tenants` ADD CONSTRAINT `tenants_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_room_id_fkey` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
