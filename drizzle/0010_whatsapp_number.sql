-- The settings saved in the panel still held the placeholder WhatsApp number.
UPDATE `settings` SET `value` = json_set(`value`, '$.whatsapp', '34639160919')
WHERE `key` = 'store' AND json_extract(`value`, '$.whatsapp') = '34600000000';
