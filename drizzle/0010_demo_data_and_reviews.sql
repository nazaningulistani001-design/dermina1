CREATE TABLE `reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`displayName` varchar(120) NOT NULL,
	`rating` int NOT NULL,
	`body` text NOT NULL,
	`isDemo` boolean NOT NULL DEFAULT false,
	`reviewStatus` enum('published','hidden') NOT NULL DEFAULT 'published',
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `products` ADD `isDemo` boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `reviews_status_idx` ON `reviews` (`reviewStatus`,`sortOrder`);