-- CreateTable
CREATE TABLE `rooms` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `room_code` VARCHAR(191) NOT NULL,
    `address` VARCHAR(191) NOT NULL,
    `floor` INTEGER NOT NULL,
    `base_price` DECIMAL(12, 2) NOT NULL,
    `status` ENUM('CON_TRONG', 'DA_CHO_THUE') NOT NULL DEFAULT 'CON_TRONG',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `rooms_room_code_key`(`room_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
