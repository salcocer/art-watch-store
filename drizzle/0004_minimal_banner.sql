UPDATE `collections` SET `banner` = '/images/collections/minimal-mountains.jpg', `updated_at` = unixepoch() * 1000 WHERE `slug` = 'minimal' AND `banner` IS NULL;
