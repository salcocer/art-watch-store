-- The shop publishes on its own accounts now: Buffer's key is no longer kept.
DELETE FROM `settings` WHERE `key` = 'buffer';
