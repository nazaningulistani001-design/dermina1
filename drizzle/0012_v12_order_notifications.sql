CREATE TABLE `order_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderNumber` varchar(64) NOT NULL,
	`channel` varchar(20) NOT NULL,
	`notifyStatus` enum('sent','failed','skipped') NOT NULL,
	`detail` varchar(120),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `order_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `order_notifications_order_idx` ON `order_notifications` (`orderNumber`);