import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  Type,
  X,
} from 'lucide-react';
import type {
  CuratedBoard,
  CuratedBoardPreviewFont,
} from '../../hooks/useCuratedBoards';

export interface BoardCardSlotItem {
  entryId: string;
  font: CuratedBoardPreviewFont;
}

interface CuratedBoardPreviewModalProps {
  isOpen: boolean;
  board: CuratedBoard | null;
  loadEntries: (boardId: string) => Promise<BoardCardSlotItem[]>;
  onSaveLayout: (
    updates: Array<{ entryId: string; position: number; show_preview_image: boolean }>,
    boardCardSettings?: { boardId: string; showCoverImageOnCard: boolean }
  ) => Promise<boolean>;
  onClose: () => void;
  onSaved: () => void;
}

const SLOT_SPANS = [
  'col-span-2 row-span-2',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
] as const;

const loadedModalFonts = new Set<string>();

export default function CuratedBoardPreviewModal({
  isOpen,
  board,
  loadEntries,
  onSaveLayout,
  onClose,
  onSaved,
}: CuratedBoardPreviewModalProps) {
  const [items, setItems] = useState<BoardCardSlotItem[]>([]);
  const [showCoverImageOnCard, setShowCoverImageOnCard] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadedFontIds, setLoadedFontIds] = useState<Set<string>>(new Set());

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const dragSessionRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !board) return;
    let cancelled = false;
    setShowCoverImageOnCard(
      Boolean(board.show_cover_image_on_card && board.cover_image_url)
    );
    setLoading(true);
    setError('');
    loadEntries(board.id).then((rows) => {
      if (cancelled) return;
      setItems(rows);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, board, loadEntries]);

  useEffect(() => {
    if (!isOpen || items.length === 0) return;
    let mounted = true;
    items.forEach(({ font }) => {
      if (loadedModalFonts.has(font.id)) {
        setLoadedFontIds((prev) => {
          if (prev.has(font.id)) return prev;
          const next = new Set(prev);
          next.add(font.id);
          return next;
        });
        return;
      }
      const url = font.woff2_url || font.woff_url || font.ttf_url || font.otf_url;
      if (!url) return;
      const format = font.woff2_url
        ? 'woff2'
        : font.woff_url
          ? 'woff'
          : font.ttf_url
            ? 'truetype'
            : 'opentype';
      const face = new FontFace(
        `curated-board-font-${font.id}`,
        `url(${url}) format('${format}')`
      );
      face
        .load()
        .then((loaded) => {
          if (!mounted) return;
          document.fonts.add(loaded);
          loadedModalFonts.add(font.id);
          setLoadedFontIds((prev) => {
            const next = new Set(prev);
            next.add(font.id);
            return next;
          });
        })
        .catch(() => {});
    });
    return () => {
      mounted = false;
    };
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (!session.active) {
        const dist = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
        if (dist < 5) return;
        session.active = true;
        setDraggedId(session.id);
      }

      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      const targetRow = elements
        .map((el) => el.closest('[data-slot-entry-id]'))
        .find((el): el is HTMLElement => el !== null);
      const targetId = targetRow?.getAttribute('data-slot-entry-id');
      if (!targetId || targetId === session.id) return;

      setItems((prev) => {
        const fromIdx = prev.findIndex((i) => i.entryId === session.id);
        const toIdx = prev.findIndex((i) => i.entryId === targetId);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return next;
      });
    };

    const endDrag = () => {
      if (!dragSessionRef.current) return;
      dragSessionRef.current = null;
      setDraggedId(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, [isOpen]);

  if (!isOpen || !board) return null;

  const handleRowPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    entryId: string
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    const fromHandle = Boolean(target.closest('[data-slot-drag-handle]'));
    if (e.pointerType === 'touch' && !fromHandle) return;
    if (!fromHandle && target.closest('button, input, a, label')) return;
    if (fromHandle) e.preventDefault();

    dragSessionRef.current = {
      id: entryId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const setShowImage = (entryId: string, showImage: boolean) => {
    setItems((prev) =>
      prev.map((item) =>
        item.entryId === entryId
          ? { ...item, font: { ...item.font, show_preview_image: showImage } }
          : item
      )
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    const updates = items.map((item, idx) => ({
      entryId: item.entryId,
      position: idx,
      show_preview_image: item.font.show_preview_image,
    }));
    const ok = await onSaveLayout(updates, {
      boardId: board.id,
      showCoverImageOnCard: Boolean(board.cover_image_url) && showCoverImageOnCard,
    });
    setSaving(false);
    if (ok) {
      onSaved();
      onClose();
    } else {
      setError('Failed to save card layout. Make sure you are signed in as admin.');
    }
  };

  const previewSlots = Array.from({ length: 6 }, (_, idx) => items[idx]?.font ?? null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-card-background border border-foreground/12 rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-foreground/8">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Customize Card Fonts — {board.title}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Drag or use arrows to set the 6 card slots, and choose Text or Image per font.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card layout editor"
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-foreground/8 text-muted hover:text-foreground transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[78vh] p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-warning/10 text-warning text-sm font-medium border border-warning/25">
              {error}
            </div>
          )}

          {/* Card Display Mode Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/60 p-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                /boards Card Display
              </p>
              <p className="text-[11px] text-muted mt-0.5">
                {board.cover_image_url
                  ? 'Show the 6-font grid or this board’s cover image on /boards.'
                  : 'Add a Cover Image URL in Edit Board to enable Board Image mode.'}
              </p>
            </div>
            <div className="flex items-center rounded-full border border-foreground/12 bg-card-background p-0.5">
              <button
                type="button"
                onClick={() => setShowCoverImageOnCard(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${!showCoverImageOnCard
                  ? 'bg-foreground text-background'
                  : 'text-muted hover:text-foreground'
                  }`}
              >
                <LayoutGrid size={12} />
                6 Fonts
              </button>
              <button
                type="button"
                disabled={!board.cover_image_url}
                onClick={() => setShowCoverImageOnCard(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors disabled:opacity-35 ${showCoverImageOnCard
                  ? 'bg-accent text-background'
                  : 'text-muted hover:text-foreground'
                  }`}
                title={
                  board.cover_image_url
                    ? 'Show the board cover image on /boards card'
                    : 'No cover image URL set for this board'
                }
              >
                <ImageIcon size={12} />
                Board Image
              </button>
            </div>
          </div>

          {/* Live Card Preview */}
          <div className="rounded-2xl border border-foreground/10 bg-background/60 p-3">
            {showCoverImageOnCard && board.cover_image_url ? (
              <div className="relative w-full aspect-16/9 rounded-xl border border-foreground/10 overflow-hidden bg-background/90">
                <img
                  src={board.cover_image_url}
                  alt={board.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="grid grid-cols-3 grid-rows-3 gap-2 w-full aspect-16/9">
                {previewSlots.map((font, idx) => {
                  const hasWebfont = Boolean(
                    font && (font.woff2_url || font.woff_url || font.ttf_url || font.otf_url)
                  );
                  const showImg = Boolean(
                    font?.preview_image_url && (font.show_preview_image || !hasWebfont)
                  );
                  const fam =
                    font && loadedFontIds.has(font.id)
                      ? `'curated-board-font-${font.id}', sans-serif`
                      : 'sans-serif';

                  return (
                    <div
                      key={font ? font.id : `preview-empty-${idx}`}
                      className={`${SLOT_SPANS[idx]} @container relative rounded-xl border border-foreground/10 bg-background/90 overflow-hidden flex items-center justify-center p-2`}
                    >
                      <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-background/80 border border-foreground/10 font-mono text-[10px] text-muted">
                        {idx === 0 ? '1 · Hero' : idx + 1}
                      </span>
                      {font ? (
                        showImg ? (
                          <img
                            src={font.preview_image_url!}
                            alt={font.name}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        ) : (
                          <span
                            className={`w-full text-center text-foreground leading-tight break-words line-clamp-2 ${idx === 0 ? 'text-[10cqw] px-2' : 'text-[13cqw] px-1'
                              }`}
                            style={{ fontFamily: fam }}
                          >
                            {font.name}
                          </span>
                        )
                      ) : (
                        <div className="w-full h-full bg-foreground/2 rounded-lg" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reorder + Text/Image Controls */}
          {loading ? (
            <div className="py-10 text-center text-sm text-muted">Loading board fonts...</div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted border border-dashed border-foreground/15 rounded-2xl">
              This board has no fonts yet. Open the board to add fonts first.
            </div>
          ) : (
            <div className={`space-y-2 ${draggedId ? 'select-none' : ''}`}>
              {items.map((item, idx) => {
                const { font } = item;
                const isDragging = draggedId === item.entryId;
                const inTopSix = idx < 6;
                const hasImg = Boolean(font.preview_image_url);

                return (
                  <div
                    key={item.entryId}
                    data-slot-entry-id={item.entryId}
                    onPointerDown={(e) => handleRowPointerDown(e, item.entryId)}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border transition-all ${isDragging
                      ? 'border-accent ring-2 ring-accent bg-accent/10 scale-[0.99]'
                      : inTopSix
                        ? 'border-foreground/12 bg-background/70'
                        : 'border-foreground/8 bg-background/30 opacity-75'
                      } cursor-grab`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        data-slot-drag-handle
                        title="Drag to reorder"
                        className="p-1 text-muted hover:text-foreground touch-none cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical size={16} />
                      </div>

                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${inTopSix
                          ? 'bg-foreground/8 text-foreground'
                          : 'bg-foreground/4 text-muted'
                          }`}
                      >
                        {idx === 0 ? 'Slot 1 · Hero' : inTopSix ? `Slot ${idx + 1}` : `#${idx + 1} Hidden`}
                      </span>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {font.name}
                        </p>
                        <p className="text-[11px] text-muted truncate">
                          {font.designer}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Text / Image toggle */}
                      <div className="flex items-center rounded-full border border-foreground/12 bg-card-background p-0.5">
                        <button
                          type="button"
                          onClick={() => setShowImage(item.entryId, false)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${!item.font.show_preview_image
                            ? 'bg-foreground text-background'
                            : 'text-muted hover:text-foreground'
                            }`}
                          title="Show font name in its typeface"
                        >
                          <Type size={11} />
                          Text
                        </button>
                        <button
                          type="button"
                          disabled={!hasImg}
                          onClick={() => setShowImage(item.entryId, true)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors disabled:opacity-35 ${item.font.show_preview_image
                            ? 'bg-accent text-background'
                            : 'text-muted hover:text-foreground'
                            }`}
                          title={
                            hasImg
                              ? 'Show font preview image'
                              : 'This font has no preview image'
                          }
                        >
                          <ImageIcon size={11} />
                          Image
                        </button>
                      </div>

                      {/* Quick arrows */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, 'up')}
                          aria-label={`Move ${font.name} up`}
                          className="p-1.5 rounded-full border border-foreground/10 text-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moveItem(idx, 'down')}
                          aria-label={`Move ${font.name} down`}
                          className="p-1.5 rounded-full border border-foreground/10 text-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowDown size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-foreground/8 bg-foreground/2 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-muted hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading || (items.length === 0 && !board.cover_image_url)}
            className="px-6 py-2 rounded-xl text-sm font-semibold bg-foreground text-background hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Card Layout'}
          </button>
        </div>
      </div>
    </div>
  );
}
