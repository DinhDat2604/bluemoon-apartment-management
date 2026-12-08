-- AlterTable
ALTER TABLE `fee_campaigns` MODIFY `feeType` ENUM('PHI_DICH_VU', 'PHI_QUAN_LY', 'QUY_TU_NGUYEN', 'PHI_GUI_XE', 'TIEN_DIEN', 'TIEN_NUOC', 'TIEN_INTERNET') NOT NULL;

-- AlterTable
ALTER TABLE `fee_records` ADD COLUMN `note` TEXT NULL;

-- CreateTable
CREATE TABLE `vehicles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `household_id` INTEGER NOT NULL,
    `vehicle_type` ENUM('XE_MAY', 'O_TO') NOT NULL,
    `license_plate` VARCHAR(191) NOT NULL,
    `brand` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `registered_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `vehicles_license_plate_key`(`license_plate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_household_id_fkey` FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
