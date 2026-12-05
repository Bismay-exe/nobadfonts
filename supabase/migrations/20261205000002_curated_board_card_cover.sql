-- Allow admins to choose per curated board whether the /boards card
-- displays the 6-font bento grid (false) or the board's cover_image_url (true).
ALTER TABLE public.curated_boards
  ADD COLUMN IF NOT EXISTS show_cover_image_on_card BOOLEAN NOT NULL DEFAULT false;
