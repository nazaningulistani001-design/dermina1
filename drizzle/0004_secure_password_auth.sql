CREATE TABLE `password_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `password_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_sessions_token_idx` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `recovery_tokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `recovery_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `recovery_tokens_token_idx` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `username` varchar(120);--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(300);--> statement-breakpoint
ALTER TABLE `users` ADD `passwordFailedAttempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `passwordLockedUntil` timestamp;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_username_idx` UNIQUE(`username`);--> statement-breakpoint
ALTER TABLE `password_sessions` ADD CONSTRAINT `password_sessions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recovery_tokens` ADD CONSTRAINT `recovery_tokens_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `password_sessions_user_idx` ON `password_sessions` (`userId`);--> statement-breakpoint
CREATE INDEX `recovery_tokens_user_idx` ON `recovery_tokens` (`userId`);