-- 20261204_035_speaking_room_links.sql
-- Adds external live lesson link (Google Meet / Zoom / Teams / Jitsi) and optional passcode to Speaking Club rooms and Events.

ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS meeting_url TEXT;
ALTER TABLE public.speaking_rooms ADD COLUMN IF NOT EXISTS meeting_passcode VARCHAR(64);
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS meeting_passcode VARCHAR(64);
