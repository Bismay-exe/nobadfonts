import { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Toast } from '@capacitor/toast';
import SEO from '../../components/shared/SEO';
import CuratedBoardCard from '../../components/boards/CuratedBoardCard';
import CuratedBoardModal from '../../components/boards/CuratedBoardModal';
import CuratedBoardPreviewModal from '../../components/boards/CuratedBoardPreviewModal';
import { useCuratedBoards, type CuratedBoard, type CuratedBoardInput } from '../../hooks/useCuratedBoards';
import { useAdminControls } from '../../hooks/useAdminControls';
import { Skeleton, SkeletonReveal } from '../../components/ui/Skeleton';

type StatusFilter = 'all' | 'published' | 'draft';

export default function CuratedBoards() {
  const { showAdminControls } = useAdminControls();
  const {
    boards,
    loading,
    error,
    fetchBoards,
    createBoard,
    updateBoard,
    deleteBoard,
    fetchBoardCardEntries,
    saveBoardCardLayout,
  } = useCuratedBoards();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState<CuratedBoard | null>(null);
  const [editingCardsBoard, setEditingCardsBoard] = useState<CuratedBoard | null>(null);

  useEffect(() => {
    fetchBoards();
  }, [fetchBoards]);

  // const allTags = useMemo(() => {
  //   const counts = new Map<string, number>();
  //   boards.forEach((b) => {
  //     b.tags.forEach((tag) => {
  //       counts.set(tag, (counts.get(tag) ?? 0) + 1);
  //     });
  //   });
  //   return Array.from(counts.entries())
  //     .sort((a, b) => b[1] - a[1])
  //     .map(([tag]) => tag);
  // }, [boards]);

  const filteredBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return boards.filter((board) => {
      if (!showAdminControls && board.status !== 'published') return false;
      if (showAdminControls && statusFilter !== 'all' && board.status !== statusFilter) {
        return false;
      }
      if (selectedTag && !board.tags.includes(selectedTag)) return false;
      if (q) {
        const hay = `${board.title} ${board.subtitle || ''} ${board.description || ''} ${board.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [boards, showAdminControls, statusFilter, selectedTag, searchQuery]);

  const hasActiveFilter = Boolean(searchQuery.trim() || selectedTag || statusFilter !== 'all');

  const totalFontsCurated = useMemo(
    () => boards.reduce((sum, b) => sum + (b.font_count || 0), 0),
    [boards]
  );

  const handleSaveBoard = async (input: CuratedBoardInput, existingId?: string) => {
    if (existingId) {
      const res = await updateBoard(existingId, input);
      if (res.board) {
        await Toast.show({ text: 'Curated board updated', duration: 'short' });
        fetchBoards();
      }
      return res;
    }
    const res = await createBoard(input);
    if (res.board) {
      await Toast.show({ text: 'Curated board created', duration: 'short' });
      fetchBoards();
    }
    return res;
  };

  const handleDeleteBoard = async (boardId: string) => {
    const ok = await deleteBoard(boardId);
    if (ok) {
      await Toast.show({ text: 'Curated board deleted', duration: 'short' });
    }
    return ok;
  };

  return (
    <div className="min-h-screen pt-24 pb-24 bg-background text-foreground">
      <SEO
        title="Curated Boards — NoBadFonts"
        description="Explore curated typography boards assembled by the NoBadFonts team. Discover themed font pairings, editorial specimens, and free open-source typefaces."
        url="/boards"
      />

      <div className="px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Editorial Masthead */}
        <header className="pb-4 space-y-6">
          <div className="pb-2 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-4 max-w-3xl">
              <h1 className="text-5xl sm:text-7xl md:text-8xl font-inter-tight font-medium tracking-tight text-foreground leading-[0.95]">
                Boards
              </h1>

              <p className="text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
                Hand-picked typographic boards curated around specific aesthetics, editorial tones, and creative directions.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4 shrink-0">
              <div className="flex items-center gap-6 font-mono text-xs uppercase tracking-widest text-muted">
                <div>
                  <span className="block text-2xl font-inter-tight font-semibold text-foreground tracking-tight">
                    {boards.filter((b) => showAdminControls || b.status === 'published').length}
                  </span>
                  Boards
                </div>
                {showAdminControls && (
                  <>
                    <div className="h-8 w-px bg-foreground/10" />
                    <div>
                      <span className="block text-2xl font-inter-tight font-semibold text-foreground tracking-tight">
                        {totalFontsCurated}
                      </span>
                      Placements
                    </div>
                  </>
                )}
              </div>

              {showAdminControls && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBoard(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-foreground text-background text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Plus size={16} />
                  Create Board
                </button>
              )}
            </div>
          </div>

          {/* Search & Tag Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* <div className="relative w-full md:max-w-sm">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search curated boards..."
                className="w-full pl-10 pr-9 py-2.5 rounded-full bg-card-background border border-foreground/10 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:border-foreground/30 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
                >
                  <X size={14} />
                </button>
              )}
            </div> */}

            <div className="flex items-center gap-2 flex-wrap">
              {showAdminControls && (
                <div className="flex items-center rounded-full border border-foreground/10 bg-card-background p-1 mr-1">
                  {(['all', 'published', 'draft'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors ${statusFilter === status
                        ? 'bg-foreground text-background'
                        : 'text-muted hover:text-foreground'
                        }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              )}

              {/* {allTags.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedTag(null)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${selectedTag === null
                      ? 'bg-foreground text-background border-foreground'
                      : 'border-foreground/10 bg-card-background text-muted hover:text-foreground'
                      }`}
                  >
                    All
                  </button>
                  {allTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${selectedTag === tag
                        ? 'bg-foreground text-background border-foreground'
                        : 'border-foreground/10 bg-card-background text-muted hover:text-foreground'
                        }`}
                    >
                      #{tag}
                    </button>
                  ))}
                </>
              )} */}
            </div>
          </div>
        </header>

        {error && (
          <div className="p-4 rounded-2xl border border-warning/25 bg-warning/10 text-warning text-sm font-medium">
            {error}
          </div>
        )}

        <SkeletonReveal
          loading={loading}
          skeleton={
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-2xl bg-card-background border border-foreground/8 p-5 space-y-4">
                  <Skeleton rounded="2xl" className="h-64 w-full" />
                  <Skeleton rounded="full" className="h-6 w-1/2" />
                  <Skeleton rounded="full" className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          }
        >
          {filteredBoards.length === 0 ? (
          <div className="py-20 text-center rounded-4xl border border-dashed border-foreground/15 bg-card-background/40 px-6">
            <p className="text-2xl font-inter-tight font-medium text-foreground mb-2">
              {hasActiveFilter ? 'No matching curated boards' : 'No curated boards published yet'}
            </p>
            <p className="text-sm text-muted max-w-md mx-auto mb-6">
              {hasActiveFilter
                ? 'Try clearing your search or tag filters.'
                : showAdminControls
                  ? 'Create your first editorial board to showcase themed typefaces at /boards.'
                  : 'Check back soon for new curated font boards.'}
            </p>
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedTag(null);
                  setStatusFilter('all');
                }}
                className="px-5 py-2.5 rounded-full bg-foreground text-background text-sm font-semibold"
              >
                Reset filters
              </button>
            ) : showAdminControls ? (
              <button
                type="button"
                onClick={() => {
                  setEditingBoard(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-foreground text-background text-sm font-semibold"
              >
                <Plus size={16} />
                Create First Board
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filteredBoards.map((board, idx) => (
              <CuratedBoardCard
                key={board.id}
                board={board}
                index={idx}
                canEdit={showAdminControls}
                onEdit={(b) => {
                  setEditingBoard(b);
                  setModalOpen(true);
                }}
                onEditCards={(b) => {
                  setEditingCardsBoard(b);
                }}
              />
            ))}
          </div>
        )}
        </SkeletonReveal>
      </div>

      {showAdminControls && (
        <>
          <CuratedBoardModal
            isOpen={modalOpen}
            board={editingBoard}
            onClose={() => {
              setModalOpen(false);
              setEditingBoard(null);
            }}
            onSave={handleSaveBoard}
            onDelete={handleDeleteBoard}
          />
          <CuratedBoardPreviewModal
            isOpen={Boolean(editingCardsBoard)}
            board={editingCardsBoard}
            loadEntries={fetchBoardCardEntries}
            onSaveLayout={saveBoardCardLayout}
            onClose={() => setEditingCardsBoard(null)}
            onSaved={async () => {
              await Toast.show({ text: 'Card layout updated', duration: 'short' });
              fetchBoards();
            }}
          />
        </>
      )}
    </div>
  );
}
