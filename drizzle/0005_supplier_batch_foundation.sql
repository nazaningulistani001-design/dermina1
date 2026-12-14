CREATE TABLE `inventory_batches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`supplierId` int NOT NULL,
	`productId` int NOT NULL,
	`batchCode` varchar(80),
	`expiryDate` date,
	`unitCost` int NOT NULL,
	`receivedQuantity` int NOT NULL,
	`remainingQuantity` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_batches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_allocations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderItemId` int NOT NULL,
	`batchId` int NOT NULL,
	`quantity` int NOT NULL,
	`unitCost` int NOT NULL,
	`releasedAt` timestamp,
	CONSTRAINT `order_allocations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `supplier_ledger` (
	`id` int AUTO_INCREMENT NOT NULL,
	`supplierId` int NOT NULL,
	`batchId` int,
	`type` enum('purchase','payment','return') NOT NULL,
	`amount` int NOT NULL,
	`note` varchar(240),
	`requestKey` varchar(64) NOT NULL,
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `supplier_ledger_id` PRIMARY KEY(`id`),
	CONSTRAINT `supplier_ledger_request_idx` UNIQUE(`requestKey`)
);
--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(180) NOT NULL,
	`phone` varchar(40),
	`terms` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `suppliers_id` PRIMARY KEY(`id`),
	CONSTRAINT `suppliers_name_idx` UNIQUE(`name`)
);
--> statement-breakpoint
ALTER TABLE `inventory_batches` ADD CONSTRAINT `inventory_batches_supplierId_suppliers_id_fk` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `inventory_batches` ADD CONSTRAINT `inventory_batches_productId_products_id_fk` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_allocations` ADD CONSTRAINT `order_allocations_orderItemId_order_items_id_fk` FOREIGN KEY (`orderItemId`) REFERENCES `order_items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_allocations` ADD CONSTRAINT `order_allocations_batchId_inventory_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `supplier_ledger` ADD CONSTRAINT `supplier_ledger_supplierId_suppliers_id_fk` FOREIGN KEY (`supplierId`) REFERENCES `suppliers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `supplier_ledger` ADD CONSTRAINT `supplier_ledger_batchId_inventory_batches_id_fk` FOREIGN KEY (`batchId`) REFERENCES `inventory_batches`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `supplier_ledger` ADD CONSTRAINT `supplier_ledger_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `inventory_batches_product_idx` ON `inventory_batches` (`productId`,`expiryDate`);--> statement-breakpoint
CREATE INDEX `inventory_batches_supplier_idx` ON `inventory_batches` (`supplierId`);--> statement-breakpoint
CREATE INDEX `order_allocations_item_idx` ON `order_allocations` (`orderItemId`);--> statement-breakpoint
CREATE INDEX `supplier_ledger_supplier_idx` ON `supplier_ledger` (`supplierId`);