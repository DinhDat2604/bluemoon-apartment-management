-- AlterTable
ALTER TABLE `residents` ADD COLUMN `temp_residence_end_date` DATE NULL;

-- CreateTable
CREATE TABLE `resident_histories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `resident_id` INTEGER NOT NULL,
    `household_id` INTEGER NOT NULL,
    `old_status` ENUM('THUONG_TRU', 'TAM_TRU', 'TAM_VANG', 'CHUYEN_DI') NULL,
    `new_status` ENUM('THUONG_TRU', 'TAM_TRU', 'TAM_VANG', 'CHUYEN_DI') NOT NULL,
    `note` TEXT NULL,
    `changed_by_id` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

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

-- AddForeignKey
ALTER TABLE `resident_histories` ADD CONSTRAINT `resident_histories_resident_id_fkey` FOREIGN KEY (`resident_id`) REFERENCES `residents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `resident_histories` ADD CONSTRAINT `resident_histories_changed_by_id_fkey` FOREIGN KEY (`changed_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
