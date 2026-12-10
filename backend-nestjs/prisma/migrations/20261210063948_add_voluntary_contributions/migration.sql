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
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_campaign_id_fkey` FOREIGN KEY (`campaign_id`) REFERENCES `contribution_campaigns`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `contribution_records` ADD CONSTRAINT `contribution_records_resident_id_fkey` FOREIGN KEY (`resident_id`) REFERENCES `residents`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
