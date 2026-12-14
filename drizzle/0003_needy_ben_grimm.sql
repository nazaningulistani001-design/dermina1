ALTER TABLE `orders` ADD `checkoutRequestKey` varchar(128);--> statement-breakpoint
ALTER TABLE `orders` ADD `accessTokenHash` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` ADD `accessTokenExpiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_checkout_request_idx` UNIQUE(`checkoutRequestKey`);--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_access_token_hash_idx` UNIQUE(`accessTokenHash`);