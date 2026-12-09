-- CreateIndex
CREATE INDEX `invoices_status_due_date_idx` ON `invoices`(`status`, `due_date`);

-- CreateIndex
CREATE INDEX `invoices_year_month_idx` ON `invoices`(`year`, `month`);

-- CreateIndex
CREATE INDEX `rooms_status_idx` ON `rooms`(`status`);

-- CreateIndex
CREATE INDEX `rooms_address_floor_idx` ON `rooms`(`address`, `floor`);

-- CreateIndex
CREATE INDEX `tenants_room_id_is_active_idx` ON `tenants`(`room_id`, `is_active`);
