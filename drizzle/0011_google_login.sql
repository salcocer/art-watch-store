ALTER TABLE `admin_users` ADD `google_sub` text;--> statement-breakpoint
ALTER TABLE `admin_users` ADD `google_email` text;--> statement-breakpoint
CREATE UNIQUE INDEX `admin_users_googleSub_unique` ON `admin_users` (`google_sub`);