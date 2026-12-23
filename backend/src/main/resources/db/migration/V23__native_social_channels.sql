-- Add Telegram and dedicated native accounts, preserving normalized/demo Facebook accounts.
ALTER TABLE channel DROP CHECK chk_channel_code,
    ADD CONSTRAINT chk_channel_code CHECK (code IN ('WEB_FORM', 'EMAIL', 'LIVE_CHAT', 'FACEBOOK', 'ZALO', 'TELEGRAM'));

INSERT INTO channel (code, name, is_active) VALUES ('TELEGRAM', 'Telegram Bot', TRUE);

INSERT INTO channel_account (channel_id, account_code, display_name, is_active)
SELECT id, 'FB_MESSENGER_NATIVE', 'Facebook Fanpage (Messenger)', TRUE FROM channel WHERE code = 'FACEBOOK';

INSERT INTO channel_account (channel_id, account_code, display_name, is_active)
SELECT id, 'TELEGRAM_BOT_MAIN', 'Telegram Bot', TRUE FROM channel WHERE code = 'TELEGRAM';
