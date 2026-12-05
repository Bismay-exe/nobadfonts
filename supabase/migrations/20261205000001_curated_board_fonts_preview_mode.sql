-- Allow admins to choose per curated board font whether the /boards bento card
-- displays that font's specimen image or live webfont name.
ALTER TABLE public.curated_board_fonts
  ADD COLUMN IF NOT EXISTS show_preview_image BOOLEAN NOT NULL DEFAULT false;
