CREATE TABLE `uploaded_images` (
	`id` int AUTO_INCREMENT NOT NULL,
	`publicId` varchar(40) NOT NULL,
	`mime` varchar(40) NOT NULL,
	`data` mediumtext NOT NULL,
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `uploaded_images_id` PRIMARY KEY(`id`),
	CONSTRAINT `uploaded_images_public_id_idx` UNIQUE(`publicId`)
);
