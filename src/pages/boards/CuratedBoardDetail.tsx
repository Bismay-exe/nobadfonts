import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Check,
  Edit3,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { Toast } from '@capacitor/toast';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Masonry } from 'masonic';
import SEO from '../../components/shared/SEO';
import FontCard from '../../components/fonts/FontCard';
import FontSpecimen from '../../components/fonts/FontSpecimen';
import Filters from '../../components/fonts/Filters';
import CuratedBoardModal from '../../components/boards/CuratedBoardModal';
import {
  useCuratedBoards,
  type CuratedBoard,
  type CuratedBoardFontEntry,
  type CuratedBoardInput,
} from '../../hooks/useCuratedBoards';
import { useAdminControls } from '../../hooks/useAdminControls';
import { useAuth } from '../../contexts/AuthContext';
import { useViewMode } from '../../hooks/useViewMode';
import { useWindowSize } from '../../hooks/useWindowSize';
import { supabase } from '../../lib/supabase';
import type { Font, FontFilterParams } from '../../types/font';

interface MasonryFontItem extends Font {
  viewMode: 'font' | 'image';
  customText: string;
  isExpanded: boolean;
  onToggle?: () => void;
  isFavorited: boolean;
  onFavoriteChange: (fontId: string, isFavorited: boolean) => void;
  bulkToggleVersion: number;
}

const MasonryCard = ({ data, width }: { data: MasonryFontItem; width: number }) => (
  <FontCard
    font={data}
    viewMode={data.viewMode}
    customText={data.customText}
    isExpanded={data.isExpanded}
    onToggle={data.onToggle}
    isFavorited={data.isFavorited}
    onFavoriteChange={data.onFavoriteChange}
    cardWidth={width}
  />
);

export default function CuratedBoardDetail() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showAdminControls } = useAdminControls();
  const {
    fetchBoardBySlug,
    updateBoard,
    deleteBoard,
    addFontToBoard,
    removeFontFromBoard,
    updateFontNote,
    setFontPreviewImage,
    reorderBoardEntries,
    searchCatalogFonts,
  } = useCuratedBoards();

  const [board, setBoard] = useState<CuratedBoard | null>(null);
  const [entries, setEntries] = useState<CuratedBoardFontEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Interactive filter & view state
  const [specimenText, setSpecimenText] = useState('');
  const [layoutMode, setLayoutMode] = useState<'masonry' | 'list'>('list');
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  // Catalog-style Filters + Masonry state
  const [filters, setFilters] = useState<FontFilterParams>({
    query: '',
    categories: [],
    sortBy: 'trending',
  });
  const [cardViewMode, setCardViewMode] = useViewMode();
  const [globalExpanded, setGlobalExpanded] = useState(true);
  const [bulkToggleVersion, setBulkToggleVersion] = useState(0);
  const [isBulkToggling, setIsBulkToggling] = useState(false);
  const bulkToggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { width } = useWindowSize();

  // Admin state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogResults, setCatalogResults] = useState<Font[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const loadBoard = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setNotFound(false);
    const res = await fetchBoardBySlug(slug);
    if (!res) {
      setNotFound(true);
      setBoard(null);
      setEntries([]);
    } else {
      setBoard(res.board);
      setEntries(res.entries);
    }
    setLoading(false);
  }, [slug, fetchBoardBySlug]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // Fetch user favorites for FontCard / FontSpecimen
  useEffect(() => {
    if (!user || entries.length === 0) {
      setFavoriteIds(new Set());
      return;
    }
    let isMounted = true;
    const fontIds = entries.map((e) => e.font_id);
    supabase
      .from('favorites')
      .select('font_id')
      .eq('user_id', user.id)
      .in('font_id', fontIds)
      .then(({ data }) => {
        if (!isMounted || !data) return;
        setFavoriteIds(new Set(data.map((r: { font_id: string }) => r.font_id)));
      });
    return () => {
      isMounted = false;
    };
  }, [user, entries]);

  // Catalog search for admin add-fonts drawer
  useEffect(() => {
    if (!showAddDrawer || !showAdminControls) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingCatalog(true);
      const fonts = await searchCatalogFonts(catalogQuery);
      if (!cancelled) {
        setCatalogResults(fonts);
        setSearchingCatalog(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showAddDrawer, showAdminControls, catalogQuery, searchCatalogFonts]);

  const filteredEntries = useMemo(() => {
    let result = entries;

    if (filters.query) {
      const q = filters.query.trim().toLowerCase();
      result = result.filter(
        ({ font }) =>
          font.name.toLowerCase().includes(q) ||
          (font.designer && font.designer.toLowerCase().includes(q)) ||
          (font.category && font.category.toLowerCase().includes(q)) ||
          (font.tags && font.tags.some((t) => t.toLowerCase().includes(q)))
      );
    }

    if (filters.categories && filters.categories.length > 0) {
      const normalizedCats = new Set(
        filters.categories.flatMap((c) => {
          const lower = c.trim().toLowerCase();
          if (lower === 'mono' || lower === 'monospace') return ['mono', 'monospace'];
          if (lower === 'sans' || lower === 'sans-serif') return ['sans', 'sans-serif'];
          return [lower];
        })
      );
      result = result.filter(({ font }) => {
        const fontCat = (font.category || '').toLowerCase();
        const fontTags = (font.tags || []).map((t) => t.toLowerCase());
        return (
          normalizedCats.has(fontCat) ||
          fontTags.some((t) => normalizedCats.has(t))
        );
      });
    }

    if (filters.sortBy && filters.sortBy !== 'trending') {
      result = [...result].sort((a, b) => {
        switch (filters.sortBy) {
          case 'popular':
            return (b.font.favorites_count || 0) - (a.font.favorites_count || 0);
          case 'newest':
            return (
              new Date(b.font.created_at || 0).getTime() -
              new Date(a.font.created_at || 0).getTime()
            );
          case 'alphabetical':
          case 'alpha':
            return a.font.name.localeCompare(b.font.name);
          default:
            return 0;
        }
      });
    }

    return result;
  }, [entries, filters]);

  const handleFavoriteToggle = useCallback((fontId: string, fav: boolean) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (fav) next.add(fontId);
      else next.delete(fontId);
      return next;
    });
  }, []);

  const getCardProps = useCallback(
    (fontId: string) => {
      if (globalExpanded) {
        return {
          isExpanded: expandedCardId === fontId,
          onToggle: () =>
            setExpandedCardId((prev) => (prev === fontId ? null : fontId)),
        };
      }
      return {
        isExpanded: true,
        onToggle: undefined,
      };
    },
    [expandedCardId, globalExpanded]
  );

  const masonryItems = useMemo<MasonryFontItem[]>(() => {
    return filteredEntries
      .map((e) => e.font)
      .filter(Boolean)
      .map((f) => {
        const cardProps = getCardProps(f.id);
        return {
          ...f,
          viewMode: cardViewMode,
          customText: specimenText,
          isExpanded: cardProps.isExpanded,
          onToggle: cardProps.onToggle,
          isFavorited: user ? favoriteIds.has(f.id) : false,
          onFavoriteChange: handleFavoriteToggle,
          bulkToggleVersion,
        };
      });
  }, [
    filteredEntries,
    getCardProps,
    cardViewMode,
    specimenText,
    user,
    favoriteIds,
    handleFavoriteToggle,
    bulkToggleVersion,
  ]);

  const columns =
    width > 3000
      ? 7
      : width > 2560
        ? 6
        : width > 1920
          ? 5
          : width > 1440
            ? 4
            : width > 1024
              ? 3
              : width > 768
                ? 2
                : width > 480
                  ? 2
                  : 1;

  const boardFontIds = useMemo(
    () => new Set(entries.map((e) => e.font_id)),
    [entries]
  );

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
    };
  }, []);

  const handleCopyShare = async () => {
    const shareUrl = window.location.href;
    let didCopy = false;

    try {
      await Haptics.impact({ style: ImpactStyle.Light });
    } catch {
      // Haptics unavailable on web
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        didCopy = true;
      }
    } catch {
      // Fallback below
    }

    if (!didCopy) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        didCopy = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        didCopy = false;
      }
    }

    if (didCopy) {
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
      await Toast.show({ text: 'Board link copied to clipboard!', duration: 'short' });
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: board?.title ? `${board.title} — NoBadFonts` : 'NoBadFonts Curated Board',
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled share sheet
      }
    }

    await Toast.show({ text: 'Unable to copy link in this browser.', duration: 'short' });
  };

  const handleSaveBoardMeta = async (input: CuratedBoardInput) => {
    if (!board) return { board: null, error: 'Missing board' };
    const res = await updateBoard(board.id, input);
    if (res.board) {
      setBoard(res.board);
      await Toast.show({ text: 'Board updated', duration: 'short' });
      if (res.board.slug !== slug) {
        navigate(`/boards/${res.board.slug}`, { replace: true });
      }
    }
    return res;
  };

  const handleAddFont = async (font: Font) => {
    if (!board || boardFontIds.has(font.id)) return;
    const nextPos = entries.length;
    const ok = await addFontToBoard(board.id, font.id, nextPos);
    if (ok) {
      await Toast.show({ text: `Added ${font.name}`, duration: 'short' });
      await loadBoard();
    } else {
      await Toast.show({ text: `Failed to add ${font.name}`, duration: 'short' });
    }
  };

  const handleRemoveFont = async (fontId: string, fontName: string) => {
    if (!board) return;
    const ok = await removeFontFromBoard(board.id, fontId);
    if (ok) {
      setEntries((prev) => prev.filter((e) => e.font_id !== fontId));
      setBoard((prev) =>
        prev ? { ...prev, font_count: Math.max(0, prev.font_count - 1) } : prev
      );
      await Toast.show({ text: `Removed ${fontName}`, duration: 'short' });
    }
  };

  const handleMoveEntry = async (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= entries.length) return;

    const reordered = [...entries];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    const withPositions = reordered.map((entry, idx) => ({
      ...entry,
      position: idx,
    }));
    setEntries(withPositions);

    const ok = await reorderBoardEntries(
      withPositions.map((e) => ({ id: e.id, position: e.position }))
    );
    if (!ok) {
      await Toast.show({ text: 'Failed to save new order', duration: 'short' });
      loadBoard();
    }
  };

  const handleSaveNote = async (entryId: string) => {
    const ok = await updateFontNote(entryId, noteDraft);
    if (ok) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, curator_note: noteDraft.trim() || null } : e
        )
      );
      setEditingNoteId(null);
    }
  };

  const handleTogglePreviewImage = async (entry: CuratedBoardFontEntry) => {
    if (!entry.font.preview_image_url && !entry.show_preview_image) {
      await Toast.show({ text: 'This font has no preview image', duration: 'short' });
      return;
    }
    const next = !entry.show_preview_image;
    setEntries((prev) =>
      prev.map((e) => (e.id === entry.id ? { ...e, show_preview_image: next } : e))
    );
    const ok = await setFontPreviewImage(entry.id, next);
    if (!ok) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entry.id ? { ...e, show_preview_image: !next } : e
        )
      );
      await Toast.show({ text: 'Failed to update card display mode', duration: 'short' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 rounded-full border-2 border-foreground/15 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (notFound || !board) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-foreground px-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted mb-3">
          404 · Curated Board
        </p>
        <h1 className="text-3xl sm:text-5xl font-inter-tight font-semibold mb-3">
          Board not found
        </h1>
        <p className="text-muted max-w-md mb-8">
          This curated board does not exist or is still being prepared as a draft.
        </p>
        <Link
          to="/boards"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-foreground text-background text-sm font-semibold"
        >
          <ArrowLeft size={16} />
          Back to Curated Boards
        </Link>
      </div>
    );
  }

  const accentColor = board.accent_color || 'var(--color-foreground)';

  return (
    <div className="min-h-screen pt-24 pb-28 bg-background text-foreground">
      <SEO
        title={`${board.title} — Curated Boards | NoBadFonts`}
        description={
          board.description ||
          `${board.title}: a curated collection of ${board.font_count} typefaces on NoBadFonts.`
        }
        url={`/boards/${board.slug}`}
      />

      <div className="px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top Utility Strip */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/boards"
            className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
          >
            <ArrowLeft size={16} />
            All Curated Boards
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-foreground/15 bg-card-background text-xs font-semibold text-foreground hover:border-foreground/30 transition-colors cursor-pointer"
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Share2 size={14} />}
              {copied ? 'Link Copied' : 'Share'}
            </button>

            {showAdminControls && (
              <>
                <button
                  type="button"
                  onClick={() => setShowAddDrawer((v) => !v)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors ${showAddDrawer
                    ? 'bg-foreground text-background'
                    : 'bg-foreground text-background hover:opacity-90'
                    }`}
                >
                  <Plus size={14} />
                  {showAddDrawer ? 'Done Adding' : 'Add Fonts'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-foreground/15 bg-card-background text-xs font-semibold text-foreground hover:border-foreground/30 transition-colors"
                >
                  <Edit3 size={14} />
                  Edit Board
                </button>
              </>
            )}
          </div>
        </div>

        {/* Editorial Dossier Hero */}
        <section className="relative rounded-4xl zborder border-foreground/12 bg-card-background overflow-hidden p-6 sm:p-10 md:p-12">
          {board.cover_image_url ? (
            <>
              <img
                src={board.cover_image_url}
                alt={board.title}
                className="absolute inset-0 w-full h-full object-cover opacity-100 pointer-events-none"
              />
              <div className="opacity-100 absolute inset-0 bg-linear-to-t from-black zvia-transparent to-transparent pointer-events-none" />
            </>
          ) : (
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 90% 10%, ${accentColor}, transparent 55%)`,
              }}
            />
          )}

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                {board.is_featured && (
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-widest border backdrop-blur-md ${board.cover_image_url ? 'bg-white/20 text-white border-white/35' : 'bg-foreground/20 text-foreground border-foreground/35'} `}>
                    <Sparkles size={11} />
                    Featured
                  </span>
                )}
                {board.status === 'draft' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-warning/20 text-warning border border-warning/30">
                    <EyeOff size={11} />
                    Draft (Admin Only)
                  </span>
                )}
                {board.subtitle && (
                  <span className={`hidden font-mono text-xs uppercase tracking-[0.2em] ${board.cover_image_url ? 'text-white/50' : 'text-muted'}`}>
                    {board.subtitle}
                  </span>
                )}
              </div>

              <h1 className={`text-4xl sm:text-6xl md:text-7xl font-inter-tight font-semibold tracking-tight ${board.cover_image_url ? 'text-white' : 'text-foreground'} leading-[0.98] max-w-4xl`}>
                {board.title}{" - "}{entries.length}{entries.length === 1 ? ' Font' : ' Fonts'}
              </h1>

              {board.description && (
                <p className={`text-base sm:text-xl ${board.cover_image_url ? 'text-white/50' : 'text-muted'} leading-tight font-inter max-w-3xl`}>
                  {board.description}
                </p>
              )}

              {board.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {board.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`px-3 py-1 rounded-full text-xs ${board.cover_image_url ? 'border-white/12 bg-white/10 text-white/50' : 'border-foreground/12 bg-card-background text-muted'} border backdrop-blur-md`}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Admin Add Fonts Drawer */}
        {showAdminControls && showAddDrawer && (
          <section className="rounded-3xl border-2 border-foreground/40 bg-card-background p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  Add Fonts to &ldquo;{board.title}&rdquo;
                </h2>
                <p className="text-xs text-muted">
                  Search published catalog fonts and click to place them in this curated board.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                aria-label="Close font picker"
                className="p-2 rounded-full hover:bg-foreground/8 text-muted hover:text-foreground"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              />
              <input
                type="text"
                value={catalogQuery}
                onChange={(e) => setCatalogQuery(e.target.value)}
                placeholder="Search by font name, designer, or category..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-background border border-foreground/15 text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>

            {searchingCatalog ? (
              <p className="text-xs text-muted py-4">Searching catalog...</p>
            ) : catalogResults.length === 0 ? (
              <p className="text-xs text-muted py-4">No fonts found.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {catalogResults.map((font) => {
                  const added = boardFontIds.has(font.id);
                  return (
                    <div
                      key={font.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border border-foreground/10 bg-background/70"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {font.name}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          {font.designer} · {font.category}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => handleAddFont(font)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${added
                          ? 'bg-foreground/8 text-muted cursor-default'
                          : 'bg-foreground text-background hover:opacity-90 cursor-pointer'
                          }`}
                      >
                        {added ? 'Added' : '+ Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Fonts Display */}
        {entries.length === 0 ? (
          <div className="py-20 text-center rounded-4xl border border-dashed border-foreground/15 bg-card-background/40 px-6">
            <p className="text-xl font-inter-tight font-medium text-foreground mb-2">
              No fonts curated in this board yet
            </p>
            <p className="text-sm text-muted mb-6">
              {showAdminControls
                ? 'Use "Add Fonts" above to start curating typefaces into this board.'
                : 'Check back soon as we add typefaces to this board.'}
            </p>
            {showAdminControls && (
              <button
                type="button"
                onClick={() => setShowAddDrawer(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-foreground text-background text-sm font-semibold"
              >
                <Plus size={16} />
                Add Fonts
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <aside className="w-full shrink-0 transition-all duration-300 ease-in-out">
              <Filters
                filters={filters}
                onChange={setFilters}
                viewMode={cardViewMode}
                onViewModeChange={setCardViewMode}
                layoutMode={layoutMode}
                onLayoutModeChange={setLayoutMode}
                showExpandToggle={true}
                allExpanded={globalExpanded}
                onToggleAll={() => {
                  setGlobalExpanded((prev) => !prev);
                  setBulkToggleVersion((v) => v + 1);
                  setIsBulkToggling(true);
                  if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
                  bulkToggleTimeoutRef.current = setTimeout(() => setIsBulkToggling(false), 450);
                  setExpandedCardId(null);
                }}
                customText={specimenText}
                onCustomTextChange={setSpecimenText}
              />
            </aside>

            {filteredEntries.length === 0 ? (
              <div className="text-center py-20 text-muted/60">
                <p className="text-xl mb-2">No fonts match your filters</p>
                <button
                  type="button"
                  onClick={() => {
                    setFilters({ query: '', categories: [], sortBy: 'trending' });
                    setSpecimenText('');
                  }}
                  className="text-foreground hover:underline text-sm font-medium cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            ) : layoutMode === 'list' ? (
              <div className="border-t border-foreground/10">
                {filteredEntries.map((entry) => {
                  const { font } = entry;
                  const fullIndex = entries.findIndex((e) => e.id === entry.id);

                  const adminActions = showAdminControls ? (
                    <div className="flex items-center gap-1 mr-1">
                      <button
                        type="button"
                        disabled={fullIndex <= 0}
                        onClick={() => handleMoveEntry(fullIndex, 'up')}
                        aria-label={`Move ${font.name} up`}
                        className="p-2 rounded-full border border-foreground/10 text-muted hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={fullIndex >= entries.length - 1}
                        onClick={() => handleMoveEntry(fullIndex, 'down')}
                        aria-label={`Move ${font.name} down`}
                        className="p-2 rounded-full border border-foreground/10 text-muted hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePreviewImage(entry)}
                        disabled={!font.preview_image_url && !entry.show_preview_image}
                        title={
                          font.preview_image_url
                            ? entry.show_preview_image
                              ? 'Board card shows image — click to show font text'
                              : 'Board card shows font text — click to show image'
                            : 'No preview image available for this font'
                        }
                        aria-pressed={entry.show_preview_image}
                        className={`inline-flex items-center gap-1.5 px-2 py-1.5 rounded-full border text-xs font-medium transition-colors disabled:opacity-35 ${entry.show_preview_image
                          ? 'border-foreground/40 bg-foreground/15 text-foreground'
                          : 'border-foreground/10 text-muted hover:text-foreground'
                          }`}
                      >
                        {entry.show_preview_image ? (
                          <>
                            <ImageIcon size={12} />
                            <span className="hidden md:block">Card: Image</span>
                          </>
                        ) : (
                          <>
                            <Type size={12} />
                            <span className="hidden md:block">Card: Text</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(entry.id);
                          setNoteDraft(entry.curator_note || '');
                        }}
                        aria-label={`Edit curator note for ${font.name}`}
                        className="px-3 py-1.5 rounded-full border border-foreground/10 text-xs font-medium text-muted hover:text-foreground"
                      >
                        {entry.curator_note ? 'Edit note' : '+ Note'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFont(font.id, font.name)}
                        aria-label={`Remove ${font.name} from board`}
                        className="p-2 rounded-full border border-warning/25 text-warning hover:bg-warning/10"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ) : undefined;

                  const noteBlock =
                    editingNoteId === entry.id && showAdminControls ? (
                      <div className="flex items-center gap-2 max-w-2xl pt-1">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveNote(entry.id);
                            if (e.key === 'Escape') setEditingNoteId(null);
                          }}
                          placeholder="Why was this font curated into this board?"
                          className="flex-1 px-3.5 py-2 rounded-xl bg-card-background border border-foreground/15 text-sm text-foreground focus:outline-none focus:border-foreground"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveNote(entry.id)}
                          className="px-4 py-2 rounded-xl bg-foreground text-background text-xs font-semibold"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-3 py-2 rounded-xl text-xs font-semibold text-muted hover:text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : entry.curator_note ? (
                      <p className="text-sm text-muted italic border-l-2 border-foreground/50 pl-3 max-w-3xl">
                        {entry.curator_note}
                      </p>
                    ) : undefined;

                  return (
                    <FontSpecimen
                      key={entry.id}
                      font={font}
                      viewMode={cardViewMode}
                      customText={specimenText}
                      isFavorited={user ? favoriteIds.has(font.id) : false}
                      onFavoriteChange={handleFavoriteToggle}
                      headerExtra={adminActions}
                      footerExtra={noteBlock}
                    />
                  );
                })}
              </div>
            ) : (
              <div className={`masonic-grid select-none ${isBulkToggling ? 'is-bulk-toggling' : ''}`}>
                <Masonry
                  key={`${filters.query}:${filters.categories?.join(',')}:${filters.sortBy}:${entries.length}`}
                  items={masonryItems}
                  itemKey={(data) => data.id}
                  columnCount={columns}
                  columnGutter={16}
                  itemHeightEstimate={280}
                  overscanBy={3}
                  render={MasonryCard}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {showAdminControls && (
        <CuratedBoardModal
          isOpen={editModalOpen}
          board={board}
          onClose={() => setEditModalOpen(false)}
          onSave={handleSaveBoardMeta}
          onDelete={async (boardId) => {
            const ok = await deleteBoard(boardId);
            if (ok) {
              await Toast.show({ text: 'Curated board deleted', duration: 'short' });
            }
            return ok;
          }}
          onDeleted={() => navigate('/boards')}
        />
      )}
    </div>
  );
}
