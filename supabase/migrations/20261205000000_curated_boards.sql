-- ============================================================
-- NoBadFonts: Admin Curated Boards (/boards & /boards/:slug)
-- Separate from user-owned `boards` so editorial boards have
-- their own lifecycle, ordering, notes, and admin-only writes.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.curated_boards (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT        NOT NULL,
  slug            TEXT        NOT NULL UNIQUE,
  subtitle        TEXT,
  description     TEXT,
  cover_image_url TEXT,
  accent_color    TEXT,
  tags            TEXT[]      NOT NULL DEFAULT '{}',
  status          TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  is_featured     BOOLEAN     NOT NULL DEFAULT false,
  display_order   INTEGER     NOT NULL DEFAULT 0,
  font_count      INTEGER     NOT NULL DEFAULT 0,
  created_by      UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.curated_board_fonts (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id      UUID        NOT NULL REFERENCES public.curated_boards(id) ON DELETE CASCADE,
  font_id       UUID        NOT NULL REFERENCES public.fonts(id) ON DELETE CASCADE,
  curator_note  TEXT,
  position      INTEGER     NOT NULL DEFAULT 0,
  added_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (board_id, font_id)
);

CREATE INDEX IF NOT EXISTS curated_boards_listing_idx
  ON public.curated_boards (status, is_featured DESC, display_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS curated_boards_created_by_idx
  ON public.curated_boards (created_by);

CREATE INDEX IF NOT EXISTS curated_board_fonts_board_pos_idx
  ON public.curated_board_fonts (board_id, position ASC);

CREATE INDEX IF NOT EXISTS curated_board_fonts_font_id_idx
  ON public.curated_board_fonts (font_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.curated_boards_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_curated_boards_updated_at ON public.curated_boards;
CREATE TRIGGER trg_curated_boards_updated_at
  BEFORE UPDATE ON public.curated_boards
  FOR EACH ROW EXECUTE FUNCTION public.curated_boards_set_updated_at();

-- Auto-maintain curated_boards.font_count
CREATE OR REPLACE FUNCTION public.sync_curated_board_font_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.curated_boards
       SET font_count = font_count + 1
     WHERE id = NEW.board_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.curated_boards
       SET font_count = GREATEST(font_count - 1, 0)
     WHERE id = OLD.board_id;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_curated_board_fonts_count ON public.curated_board_fonts;
CREATE TRIGGER trg_curated_board_fonts_count
  AFTER INSERT OR DELETE ON public.curated_board_fonts
  FOR EACH ROW EXECUTE FUNCTION public.sync_curated_board_font_count();

REVOKE ALL ON FUNCTION public.curated_boards_set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_curated_board_font_count() FROM PUBLIC, anon, authenticated;

-- Data API grants + strict RLS
ALTER TABLE public.curated_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curated_board_fonts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.curated_boards, public.curated_board_fonts FROM anon, authenticated;
GRANT SELECT ON public.curated_boards, public.curated_board_fonts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.curated_boards, public.curated_board_fonts TO authenticated;

-- Anyone can read published boards; admins can also read drafts
CREATE POLICY "curated_boards_select"
  ON public.curated_boards
  FOR SELECT
  TO anon, authenticated
  USING (
    status = 'published'
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

-- Only admins can create, update, or delete curated boards
CREATE POLICY "curated_boards_insert_admin"
  ON public.curated_boards
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

CREATE POLICY "curated_boards_update_admin"
  ON public.curated_boards
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

CREATE POLICY "curated_boards_delete_admin"
  ON public.curated_boards
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

-- Anyone can read fonts in published boards; admins can read fonts in drafts too
CREATE POLICY "curated_board_fonts_select"
  ON public.curated_board_fonts
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.curated_boards b
      WHERE b.id = board_id
        AND (
          b.status = 'published'
          OR EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = (select auth.uid())
              AND p.role = 'admin'
          )
        )
    )
  );

-- Only admins can add, reorder/annotate, or remove fonts in curated boards
CREATE POLICY "curated_board_fonts_insert_admin"
  ON public.curated_board_fonts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

CREATE POLICY "curated_board_fonts_update_admin"
  ON public.curated_board_fonts
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );

CREATE POLICY "curated_board_fonts_delete_admin"
  ON public.curated_board_fonts
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.role = 'admin'
    )
  );
