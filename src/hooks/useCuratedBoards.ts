import { useCallback, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Font } from '../types/font';

export interface CuratedBoardPreviewFont {
  id: string;
  name: string;
  slug: string;
  designer: string;
  category: string;
  preview_image_url: string | null;
  show_preview_image: boolean;
  woff2_url: string | null;
  woff_url: string | null;
  ttf_url: string | null;
  otf_url: string | null;
}

export interface CuratedBoard {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  cover_image_url: string | null;
  show_cover_image_on_card: boolean;
  accent_color: string | null;
  tags: string[];
  status: 'draft' | 'published';
  is_featured: boolean;
  display_order: number;
  font_count: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  preview_fonts?: CuratedBoardPreviewFont[];
}

export interface CuratedBoardFontEntry {
  id: string;
  board_id: string;
  font_id: string;
  curator_note: string | null;
  show_preview_image: boolean;
  position: number;
  added_at: string;
  font: Font;
}

export interface CuratedBoardInput {
  title: string;
  slug?: string;
  subtitle?: string | null;
  description?: string | null;
  cover_image_url?: string | null;
  show_cover_image_on_card?: boolean;
  accent_color?: string | null;
  tags?: string[];
  status?: 'draft' | 'published';
  is_featured?: boolean;
  display_order?: number;
}

export function slugifyBoardTitle(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function pickFontSource(font: {
  woff2_url?: string | null;
  woff_url?: string | null;
  ttf_url?: string | null;
  otf_url?: string | null;
  og_image_variant_id?: string | null;
  font_variants?: Array<{
    id?: string;
    variant_name: string;
    woff2_url?: string | null;
    woff_url?: string | null;
    ttf_url?: string | null;
    otf_url?: string | null;
  }>;
}) {
  const variants = font.font_variants || [];
  const preferred =
    (font.og_image_variant_id &&
      variants.find((v) => v.id === font.og_image_variant_id)) ||
    variants.find((v) => v.variant_name.toLowerCase() === 'regular') ||
    variants[0];

  return {
    woff2_url: preferred?.woff2_url || font.woff2_url || null,
    woff_url: preferred?.woff_url || font.woff_url || null,
    ttf_url: preferred?.ttf_url || font.ttf_url || null,
    otf_url: preferred?.otf_url || font.otf_url || null,
  };
}

export function useCuratedBoards() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [boards, setBoards] = useState<CuratedBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBoards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from('curated_boards')
        .select(
          `
          *,
          curated_board_fonts (
            position,
            show_preview_image,
            fonts (
              id, name, slug, designer, category, preview_image_url, og_image_variant_id,
              woff2_url, woff_url, ttf_url, otf_url,
              font_variants (id, variant_name, woff2_url, woff_url, ttf_url, otf_url)
            )
          )
        `
        )
        .order('is_featured', { ascending: false })
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (!isAdmin) {
        query = query.eq('status', 'published');
      }

      const { data, error: fetchError } = await query;
      if (fetchError) throw fetchError;

      type RawBoardRow = CuratedBoard & {
        curated_board_fonts?: Array<{
          position: number;
          show_preview_image?: boolean;
          fonts: (CuratedBoardPreviewFont & {
            og_image_variant_id?: string | null;
            font_variants?: Array<{
              id?: string;
              variant_name: string;
              woff2_url?: string | null;
              woff_url?: string | null;
              ttf_url?: string | null;
              otf_url?: string | null;
            }>;
          }) | null;
        }>;
      };

      const formatted = ((data as RawBoardRow[]) || []).map((row) => {
        const sortedEntries = [...(row.curated_board_fonts || [])].sort(
          (a, b) => (a.position ?? 0) - (b.position ?? 0)
        );

        const preview_fonts: CuratedBoardPreviewFont[] = [];
        for (const entry of sortedEntries) {
          const f = entry.fonts;
          if (!f) continue;
          const urls = pickFontSource(f);
          preview_fonts.push({
            id: f.id,
            name: f.name,
            slug: f.slug,
            designer: f.designer,
            category: f.category,
            preview_image_url: f.preview_image_url,
            show_preview_image: Boolean(entry.show_preview_image),
            ...urls,
          });
          if (preview_fonts.length >= 6) break;
        }

        return {
          id: row.id,
          title: row.title,
          slug: row.slug,
          subtitle: row.subtitle,
          description: row.description,
          cover_image_url: row.cover_image_url,
          show_cover_image_on_card: Boolean(row.show_cover_image_on_card),
          accent_color: row.accent_color,
          tags: Array.isArray(row.tags) ? row.tags : [],
          status: row.status,
          is_featured: row.is_featured,
          display_order: row.display_order,
          font_count: row.font_count,
          created_by: row.created_by,
          created_at: row.created_at,
          updated_at: row.updated_at,
          preview_fonts,
        };
      });

      setBoards(formatted);
      return formatted;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load curated boards';
      console.error('useCuratedBoards fetchBoards error:', err);
      setError(msg);
      return [];
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  const fetchBoardBySlug = useCallback(
    async (
      slug: string
    ): Promise<{ board: CuratedBoard; entries: CuratedBoardFontEntry[] } | null> => {
      const { data: boardData, error: boardError } = await supabase
        .from('curated_boards')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (boardError || !boardData) {
        if (boardError) console.error('fetchBoardBySlug error:', boardError);
        return null;
      }

      const board = {
        ...(boardData as CuratedBoard),
        tags: Array.isArray((boardData as CuratedBoard).tags)
          ? (boardData as CuratedBoard).tags
          : [],
      };

      const { data: fontRows, error: fontsError } = await supabase
        .from('curated_board_fonts')
        .select(
          `
          id, board_id, font_id, curator_note, show_preview_image, position, added_at,
          fonts (*, font_variants(*))
        `
        )
        .eq('board_id', board.id)
        .order('position', { ascending: true })
        .order('added_at', { ascending: true });

      if (fontsError) {
        console.error('fetchBoardBySlug fonts error:', fontsError);
        return { board, entries: [] };
      }

      type RawFontEntry = {
        id: string;
        board_id: string;
        font_id: string;
        curator_note: string | null;
        show_preview_image?: boolean;
        position: number;
        added_at: string;
        fonts: Font | null;
      };

      const entries: CuratedBoardFontEntry[] = (
        (fontRows as unknown as RawFontEntry[]) || []
      )
        .filter((row): row is RawFontEntry & { fonts: Font } => Boolean(row.fonts))
        .map((row) => ({
          id: row.id,
          board_id: row.board_id,
          font_id: row.font_id,
          curator_note: row.curator_note,
          show_preview_image: Boolean(row.show_preview_image),
          position: row.position,
          added_at: row.added_at,
          font: row.fonts,
        }));

      return { board, entries };
    },
    []
  );

  const createBoard = useCallback(
    async (input: CuratedBoardInput): Promise<{ board: CuratedBoard | null; error?: string }> => {
      if (!user || !isAdmin) {
        return { board: null, error: 'Only admins can create curated boards.' };
      }

      const rawSlug = slugifyBoardTitle(input.slug || input.title) || 'curated-board';
      const { data: existingSlugs } = await supabase
        .from('curated_boards')
        .select('slug')
        .ilike('slug', `${rawSlug}%`);

      const used = new Set((existingSlugs || []).map((r: { slug: string }) => r.slug));
      let slug = rawSlug;
      let suffix = 2;
      while (used.has(slug)) {
        slug = `${rawSlug}-${suffix++}`;
      }

      const payload = {
        title: input.title.trim(),
        slug,
        subtitle: input.subtitle?.trim() || null,
        description: input.description?.trim() || null,
        cover_image_url: input.cover_image_url?.trim() || null,
        show_cover_image_on_card: Boolean(
          input.cover_image_url?.trim() && input.show_cover_image_on_card
        ),
        accent_color: input.accent_color?.trim() || null,
        tags: (input.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
        status: input.status || 'draft',
        is_featured: Boolean(input.is_featured),
        display_order: Number.isFinite(input.display_order) ? Number(input.display_order) : 0,
        created_by: user.id,
      };

      const { data, error: insertError } = await supabase
        .from('curated_boards')
        .insert(payload)
        .select('*')
        .single();

      if (insertError) {
        console.error('createBoard error:', insertError);
        return { board: null, error: insertError.message };
      }

      const created = { ...(data as CuratedBoard), preview_fonts: [] };
      setBoards((prev) => [created, ...prev]);
      return { board: created };
    },
    [user, isAdmin]
  );

  const updateBoard = useCallback(
    async (
      boardId: string,
      updates: Partial<CuratedBoardInput>
    ): Promise<{ board: CuratedBoard | null; error?: string }> => {
      if (!isAdmin) {
        return { board: null, error: 'Only admins can edit curated boards.' };
      }

      const payload: Record<string, unknown> = {};
      if (updates.title !== undefined) payload.title = updates.title.trim();
      if (updates.slug !== undefined) {
        const nextSlug = slugifyBoardTitle(updates.slug);
        if (!nextSlug) return { board: null, error: 'Slug cannot be empty.' };
        payload.slug = nextSlug;
      }
      if (updates.subtitle !== undefined) payload.subtitle = updates.subtitle?.trim() || null;
      if (updates.description !== undefined) payload.description = updates.description?.trim() || null;
      if (updates.cover_image_url !== undefined) payload.cover_image_url = updates.cover_image_url?.trim() || null;
      if (updates.show_cover_image_on_card !== undefined) {
        payload.show_cover_image_on_card = Boolean(updates.show_cover_image_on_card);
      }
      if (updates.accent_color !== undefined) payload.accent_color = updates.accent_color?.trim() || null;
      if (updates.tags !== undefined) {
        payload.tags = updates.tags.map((t) => t.trim().toLowerCase()).filter(Boolean);
      }
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.is_featured !== undefined) payload.is_featured = updates.is_featured;
      if (updates.display_order !== undefined) payload.display_order = updates.display_order;

      const { data, error: updateError } = await supabase
        .from('curated_boards')
        .update(payload)
        .eq('id', boardId)
        .select('*')
        .single();

      if (updateError) {
        console.error('updateBoard error:', updateError);
        return { board: null, error: updateError.message };
      }

      const updated = data as CuratedBoard;
      setBoards((prev) =>
        prev.map((b) => (b.id === boardId ? { ...b, ...updated } : b))
      );
      return { board: updated };
    },
    [isAdmin]
  );

  const deleteBoard = useCallback(
    async (boardId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const { error: delError } = await supabase
        .from('curated_boards')
        .delete()
        .eq('id', boardId);
      if (delError) {
        console.error('deleteBoard error:', delError);
        return false;
      }
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      return true;
    },
    [isAdmin]
  );

  const addFontToBoard = useCallback(
    async (
      boardId: string,
      fontId: string,
      position: number,
      curatorNote?: string
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const { error: insertError } = await supabase
        .from('curated_board_fonts')
        .insert({
          board_id: boardId,
          font_id: fontId,
          position,
          curator_note: curatorNote?.trim() || null,
        });

      if (insertError) {
        console.error('addFontToBoard error:', insertError);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const removeFontFromBoard = useCallback(
    async (boardId: string, fontId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const { error: delError } = await supabase
        .from('curated_board_fonts')
        .delete()
        .eq('board_id', boardId)
        .eq('font_id', fontId);

      if (delError) {
        console.error('removeFontFromBoard error:', delError);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const updateFontNote = useCallback(
    async (entryId: string, note: string | null): Promise<boolean> => {
      if (!isAdmin) return false;
      const { error: updError } = await supabase
        .from('curated_board_fonts')
        .update({ curator_note: note?.trim() || null })
        .eq('id', entryId);

      if (updError) {
        console.error('updateFontNote error:', updError);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const setFontPreviewImage = useCallback(
    async (entryId: string, showPreviewImage: boolean): Promise<boolean> => {
      if (!isAdmin) return false;
      const { error: updError } = await supabase
        .from('curated_board_fonts')
        .update({ show_preview_image: showPreviewImage })
        .eq('id', entryId);

      if (updError) {
        console.error('setFontPreviewImage error:', updError);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const reorderBoardEntries = useCallback(
    async (orderedEntries: { id: string; position: number }[]): Promise<boolean> => {
      if (!isAdmin || orderedEntries.length === 0) return false;
      const results = await Promise.all(
        orderedEntries.map((item) =>
          supabase
            .from('curated_board_fonts')
            .update({ position: item.position })
            .eq('id', item.id)
        )
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        console.error('reorderBoardEntries error:', failed.error);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const fetchBoardCardEntries = useCallback(
    async (
      boardId: string
    ): Promise<Array<{ entryId: string; font: CuratedBoardPreviewFont }>> => {
      const { data, error: fetchErr } = await supabase
        .from('curated_board_fonts')
        .select(
          `
          id, position, show_preview_image,
          fonts (
            id, name, slug, designer, category, preview_image_url, og_image_variant_id,
            woff2_url, woff_url, ttf_url, otf_url,
            font_variants (id, variant_name, woff2_url, woff_url, ttf_url, otf_url)
          )
        `
        )
        .eq('board_id', boardId)
        .order('position', { ascending: true })
        .order('added_at', { ascending: true });

      if (fetchErr || !data) {
        if (fetchErr) console.error('fetchBoardCardEntries error:', fetchErr);
        return [];
      }

      type RawCardEntry = {
        id: string;
        position: number;
        show_preview_image?: boolean;
        fonts: (CuratedBoardPreviewFont & {
          og_image_variant_id?: string | null;
          font_variants?: Array<{
            id?: string;
            variant_name: string;
            woff2_url?: string | null;
            woff_url?: string | null;
            ttf_url?: string | null;
            otf_url?: string | null;
          }>;
        }) | null;
      };

      const rows = (data as unknown as RawCardEntry[]) || [];
      const items: Array<{ entryId: string; font: CuratedBoardPreviewFont }> = [];
      for (const row of rows) {
        const f = row.fonts;
        if (!f) continue;
        const urls = pickFontSource(f);
        items.push({
          entryId: row.id,
          font: {
            id: f.id,
            name: f.name,
            slug: f.slug,
            designer: f.designer,
            category: f.category,
            preview_image_url: f.preview_image_url,
            show_preview_image: Boolean(row.show_preview_image),
            ...urls,
          },
        });
      }
      return items;
    },
    []
  );

  const saveBoardCardLayout = useCallback(
    async (
      updates: Array<{ entryId: string; position: number; show_preview_image: boolean }>,
      boardCardSettings?: { boardId: string; showCoverImageOnCard: boolean }
    ): Promise<boolean> => {
      if (!isAdmin) return false;

      if (boardCardSettings) {
        const { error: boardErr } = await supabase
          .from('curated_boards')
          .update({
            show_cover_image_on_card: boardCardSettings.showCoverImageOnCard,
          })
          .eq('id', boardCardSettings.boardId);

        if (boardErr) {
          console.error('saveBoardCardLayout board update error:', boardErr);
          return false;
        }

        setBoards((prev) =>
          prev.map((b) =>
            b.id === boardCardSettings.boardId
              ? {
                  ...b,
                  show_cover_image_on_card: boardCardSettings.showCoverImageOnCard,
                }
              : b
          )
        );
      }

      if (updates.length === 0) return true;
      const results = await Promise.all(
        updates.map((u) =>
          supabase
            .from('curated_board_fonts')
            .update({
              position: u.position,
              show_preview_image: u.show_preview_image,
            })
            .eq('id', u.entryId)
        )
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        console.error('saveBoardCardLayout error:', failed.error);
        return false;
      }
      return true;
    },
    [isAdmin]
  );

  const searchCatalogFonts = useCallback(async (queryText: string): Promise<Font[]> => {
    let q = supabase
      .from('fonts')
      .select('*, font_variants(*)')
      .eq('is_published', true)
      .neq('family_role', 'parent')
      .order('downloads_7d', { ascending: false })
      .limit(24);

    const trimmed = queryText.trim();
    if (trimmed) {
      q = q.or(`name.ilike.%${trimmed}%,designer.ilike.%${trimmed}%,category.ilike.%${trimmed}%`);
    }

    const { data, error: searchErr } = await q;
    if (searchErr) {
      console.error('searchCatalogFonts error:', searchErr);
      return [];
    }
    return (data as Font[]) || [];
  }, []);

  return {
    isAdmin,
    boards,
    loading,
    error,
    fetchBoards,
    fetchBoardBySlug,
    createBoard,
    updateBoard,
    deleteBoard,
    addFontToBoard,
    removeFontFromBoard,
    updateFontNote,
    setFontPreviewImage,
    reorderBoardEntries,
    fetchBoardCardEntries,
    saveBoardCardLayout,
    searchCatalogFonts,
  };
}
