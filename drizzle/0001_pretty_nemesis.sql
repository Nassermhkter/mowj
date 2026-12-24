CREATE TABLE `app_meta` (
	`key` varchar(64) NOT NULL,
	`value` varchar(255) NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `app_meta_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`orderId` int NOT NULL,
	`pieceId` int,
	`title` varchar(120) NOT NULL,
	`era` varchar(40) NOT NULL,
	`tagSize` varchar(40) NOT NULL,
	`priceCents` int NOT NULL,
	`imageUrl` varchar(512),
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` int AUTO_INCREMENT NOT NULL,
	`token` varchar(40) NOT NULL,
	`number` varchar(24) NOT NULL,
	`fulfilment` enum('ship','pickup') NOT NULL,
	`status` enum('received','packed','shipped','ready','picked_up','cancelled') NOT NULL DEFAULT 'received',
	`name` varchar(120) NOT NULL,
	`email` varchar(320) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`address1` varchar(160),
	`address2` varchar(160),
	`city` varchar(80),
	`state` varchar(2),
	`zip` varchar(10),
	`note` varchar(400),
	`subtotalCents` int NOT NULL,
	`shippingCents` int NOT NULL,
	`totalCents` int NOT NULL,
	`trackingNumber` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`packedAt` timestamp,
	`shippedAt` timestamp,
	`readyAt` timestamp,
	`pickedUpAt` timestamp,
	`cancelledAt` timestamp,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_token_unique` UNIQUE(`token`),
	CONSTRAINT `orders_number_unique` UNIQUE(`number`)
);
--> statement-breakpoint
CREATE TABLE `pieces` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(96) NOT NULL,
	`wall` enum('jackets','knits','hats-bags','boots') NOT NULL,
	`title` varchar(120) NOT NULL,
	`era` varchar(40) NOT NULL,
	`tagSize` varchar(40) NOT NULL,
	`measurements` json NOT NULL,
	`condition` varchar(200) NOT NULL,
	`priceCents` int NOT NULL,
	`imageUrl` varchar(512) NOT NULL,
	`imageKind` enum('cutout','photo') NOT NULL DEFAULT 'cutout',
	`scale` double NOT NULL DEFAULT 1,
	`hangAt` double NOT NULL DEFAULT 0,
	`status` enum('available','reserved','sold') NOT NULL DEFAULT 'available',
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pieces_id` PRIMARY KEY(`id`),
	CONSTRAINT `pieces_slug_unique` UNIQUE(`slug`)
);
