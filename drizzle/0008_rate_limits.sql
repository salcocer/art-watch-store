-- Counts requests per address to the public forms and checkout, so bots can't flood them.
-- IF NOT EXISTS: this first shipped with a timestamp older than 0007's, so databases that
-- already had 0007 skipped it, while new ones ran it. With the corrected timestamp every
-- database runs it once more; this keeps that harmless.
CREATE TABLE IF NOT EXISTS "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL,
	"hits" integer DEFAULT 1 NOT NULL
);
