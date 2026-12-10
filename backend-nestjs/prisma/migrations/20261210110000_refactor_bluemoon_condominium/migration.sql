-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_room_id_fkey`;

-- DropForeignKey
ALTER TABLE `tenants` DROP FOREIGN KEY `tenants_room_id_fkey`;

-- DropForeignKey
ALTER TABLE `users` DROP FOREIGN KEY `users_tenant_id_fkey`;

-- DropIndex
DROP INDEX `invoices_room_id_month_year_key` ON `invoices`;

-- DropIndex
DROP INDEX `invoices_room_id_year_month_idx` ON `invoices`;

-- DropIndex
DROP INDEX `users_tenant_id_key` ON `users`;

-- AlterTable
ALTER TABLE `fee_configs` ADD COLUMN `calc_type` VARCHAR(191) NOT NULL DEFAULT 'FIXED';

-- AlterTable
ALTER TABLE `invoices` DROP COLUMN `room_id`,
    DROP COLUMN `room_price`,
    ADD COLUMN `apartment_id` INTEGER NOT NULL,
    ADD COLUMN `area_snapshot` DECIMAL(8, 2) NOT NULL,
    ADD COLUMN `household_id` INTEGER NULL,
    ADD COLUMN `management_fee` DECIMAL(12, 2) NOT NULL;

-- AlterTable
ALTER TABLE `users` DROP COLUMN `tenant_id`,
    ADD COLUMN `resident_id` INTEGER NULL,
    MODIFY `role` ENUM('ADMIN_BQT', 'STAFF_BQT', 'RESIDENT') NOT NULL DEFAULT 'ADMIN_BQT';

-- DropTable
DROP TABLE `rooms`;

-- DropTable
DROP TABLE `tenants`;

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

-- CreateIndex
CREATE INDEX `invoices_apartment_id_year_month_idx` ON `invoices`(`apartment_id`, `year`, `month`);

-- CreateIndex
CREATE INDEX `invoices_household_id_idx` ON `invoices`(`household_id`);

-- CreateIndex
CREATE UNIQUE INDEX `invoices_apartment_id_month_year_key` ON `invoices`(`apartment_id`, `month`, `year`);

-- CreateIndex
CREATE UNIQUE INDEX `users_resident_id_key` ON `users`(`resident_id`);

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_resident_id_fkey` FOREIGN KEY (`resident_id`) REFERENCES `residents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `households` ADD CONSTRAINT `households_apartment_id_fkey` FOREIGN KEY (`apartment_id`) REFERENCES `apartments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `residents` ADD CONSTRAINT `residents_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_apartment_id_fkey` FOREIGN KEY (`apartment_id`) REFERENCES `apartments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
