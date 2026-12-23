CREATE TABLE `social_content` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_slug` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`media` text NOT NULL,
	`cover` text,
	`cover_ms` integer,
	`captions` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `social_content_product_slug_idx` ON `social_content` (`product_slug`);--> statement-breakpoint
CREATE TABLE `social_posts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`content_id` integer NOT NULL,
	`network` text NOT NULL,
	`text` text NOT NULL,
	`scheduled_at` integer NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`buffer_post_id` text,
	`error` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`content_id`) REFERENCES `social_content`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `social_posts_scheduled_at_idx` ON `social_posts` (`scheduled_at`);--> statement-breakpoint
CREATE INDEX `social_posts_content_id_idx` ON `social_posts` (`content_id`);--> statement-breakpoint
CREATE INDEX `social_posts_status_idx` ON `social_posts` (`status`);