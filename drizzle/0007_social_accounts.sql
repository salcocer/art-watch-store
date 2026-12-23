CREATE TABLE `social_accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`network` text NOT NULL,
	`external_id` text NOT NULL,
	`name` text NOT NULL,
	`tokens_enc` text,
	`expires_at` integer,
	`error` text,
	`connected_by` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`connected_by`) REFERENCES `admin_users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `social_accounts_network_external_id_idx` ON `social_accounts` (`network`,`external_id`);--> statement-breakpoint
ALTER TABLE `social_posts` ADD `account_id` integer REFERENCES social_accounts(id);--> statement-breakpoint
ALTER TABLE `social_posts` ADD `remote_id` text;--> statement-breakpoint
ALTER TABLE `social_posts` ADD `remote_step` text;