import { useEffect, useState } from 'react';
import { Image as ImageIcon, LayoutGrid, X, Sparkles, Trash2 } from 'lucide-react';
import { SmoothInput } from '../ui/skiper-ui/SmoothCarpetInput';
import {
  slugifyBoardTitle,
  type CuratedBoard,
  type CuratedBoardInput,
} from '../../hooks/useCuratedBoards';

interface CuratedBoardModalProps {
  isOpen: boolean;
  board?: CuratedBoard | null;
  onClose: () => void;
  onSave: (
    input: CuratedBoardInput,
    existingId?: string
  ) => Promise<{ board: CuratedBoard | null; error?: string }>;
  onDelete?: (boardId: string) => Promise<boolean>;
  onDeleted?: () => void;
}

const ACCENT_PRESETS = [
  '#ff90e8',
  '#bdf522',
  '#38bdf8',
  '#f59e0b',
  '#a78bfa',
  '#fb7185',
];

export default function CuratedBoardModal({
  isOpen,
  board,
  onClose,
  onSave,
  onDelete,
  onDeleted,
}: CuratedBoardModalProps) {
  const isEditing = Boolean(board);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [accentColor, setAccentColor] = useState('#ff90e8');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [showCoverImageOnCard, setShowCoverImageOnCard] = useState(false);
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [isFeatured, setIsFeatured] = useState(false);
  const [displayOrder, setDisplayOrder] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (board) {
      setTitle(board.title);
      setSlug(board.slug);
      setSlugEditedManually(true);
      setSubtitle(board.subtitle || '');
      setDescription(board.description || '');
      setTagsInput((board.tags || []).join(', '));
      setAccentColor(board.accent_color || '#ff90e8');
      setCoverImageUrl(board.cover_image_url || '');
      setShowCoverImageOnCard(
        Boolean(board.show_cover_image_on_card && board.cover_image_url)
      );
      setStatus(board.status);
      setIsFeatured(board.is_featured);
      setDisplayOrder(board.display_order || 0);
    } else {
      setTitle('');
      setSlug('');
      setSlugEditedManually(false);
      setSubtitle('');
      setDescription('');
      setTagsInput('');
      setAccentColor('#ff90e8');
      setCoverImageUrl('');
      setShowCoverImageOnCard(false);
      setStatus('draft');
      setIsFeatured(false);
      setDisplayOrder(0);
    }
    setDeleteConfirm(false);
    setError('');
  }, [isOpen, board]);

  if (!isOpen) return null;

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugEditedManually) {
      setSlug(slugifyBoardTitle(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Board title is required.');
      return;
    }

    const finalSlug = slugifyBoardTitle(slug || title);
    if (!finalSlug) {
      setError('Please enter a valid URL slug.');
      return;
    }

    setError('');
    setIsSaving(true);

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
      .filter(Boolean);

    const result = await onSave(
      {
        title: title.trim(),
        slug: finalSlug,
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        cover_image_url: coverImageUrl.trim() || null,
        show_cover_image_on_card: Boolean(coverImageUrl.trim()) && showCoverImageOnCard,
        accent_color: accentColor.trim() || null,
        tags: parsedTags,
        status,
        is_featured: isFeatured,
        display_order: displayOrder,
      },
      board?.id
    );

    setIsSaving(false);
    if (result.board) {
      onClose();
    } else {
      setError(result.error || 'Failed to save curated board.');
    }
  };

  const handleDelete = async () => {
    if (!board || !onDelete) return;
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      return;
    }
    setIsDeleting(true);
    const ok = await onDelete(board.id);
    setIsDeleting(false);
    if (ok) {
      onClose();
      onDeleted?.();
    } else {
      setError('Failed to delete curated board.');
      setDeleteConfirm(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-card-background border border-foreground/12 rounded-3xl w-full max-w-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-foreground/8">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {isEditing ? 'Edit Curated Board' : 'New Curated Board'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Admin-curated showcase visible at /boards/{slug || 'slug'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-foreground/8 text-muted hover:text-foreground transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto max-h-[78vh]">
          {error && (
            <div className="px-5 pt-4">
              <div className="p-3 rounded-xl bg-warning/10 text-warning text-sm font-medium border border-warning/25">
                {error}
              </div>
            </div>
          )}

          <form id="curated-board-form" onSubmit={handleSubmit} className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cb-title" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                  Title *
                </label>
                <SmoothInput
                  id="cb-title"
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Neo-Brutalist Display"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm font-medium"
                  required
                />
              </div>

              <div>
                <label htmlFor="cb-slug" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                  URL Slug *
                </label>
                <SmoothInput
                  id="cb-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugEditedManually(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="neo-brutalist-display"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm font-mono"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="cb-subtitle" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                Editorial Kicker / Subtitle
              </label>
              <SmoothInput
                id="cb-subtitle"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="ISSUE 01 · SHARP GEOMETRY & HIGH-CONTRAST STROKES"
                className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm"
              />
            </div>

            <div>
              <label htmlFor="cb-desc" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                Curatorial Notes
              </label>
              <textarea
                id="cb-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the design ethos, ideal pairings, or visual mood of this board..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cb-tags" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                  Tags (comma-separated)
                </label>
                <SmoothInput
                  id="cb-tags"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="editorial, display, brutalist"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm"
                />
              </div>

              <div>
                <label htmlFor="cb-order" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                  Display Order
                </label>
                <input
                  id="cb-order"
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cb-cover" className="block text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
                Cover Image URL (Optional — leaves live font specimen if blank)
              </label>
              <SmoothInput
                id="cb-cover"
                type="url"
                value={coverImageUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setCoverImageUrl(val);
                  if (!val.trim()) setShowCoverImageOnCard(false);
                }}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-foreground/4 border border-foreground/10 focus:border-accent outline-none text-foreground text-sm"
              />
              <div className="mt-2.5 flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs text-muted">
                  Show on /boards card:
                </span>
                <div className="flex items-center rounded-full border border-foreground/12 bg-foreground/4 p-0.5">
                  <button
                    type="button"
                    onClick={() => setShowCoverImageOnCard(false)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors ${!showCoverImageOnCard
                      ? 'bg-foreground text-background'
                      : 'text-muted hover:text-foreground'
                      }`}
                  >
                    <LayoutGrid size={12} />
                    6 Fonts
                  </button>
                  <button
                    type="button"
                    disabled={!coverImageUrl.trim()}
                    onClick={() => setShowCoverImageOnCard(true)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-colors disabled:opacity-35 ${showCoverImageOnCard
                      ? 'bg-accent text-background'
                      : 'text-muted hover:text-foreground'
                      }`}
                    title={
                      coverImageUrl.trim()
                        ? 'Display cover image instead of 6 fonts on /boards card'
                        : 'Enter a cover image URL above to enable'
                    }
                  >
                    <ImageIcon size={12} />
                    Board Cover Image
                  </button>
                </div>
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted mb-2">
                Accent Tint
              </label>
              <div className="flex items-center gap-2.5 flex-wrap">
                {ACCENT_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    aria-label={`Select accent ${hex}`}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${accentColor === hex
                      ? 'border-foreground scale-110'
                      : 'border-transparent hover:scale-105'
                      }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <SmoothInput
                  type="text"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  aria-label="Custom accent hex"
                  wrapperClassName="w-24"
                  className="w-full px-2.5 py-1 rounded-lg bg-foreground/4 border border-foreground/10 text-xs font-mono text-foreground"
                />
              </div>
            </div>

            {/* Status & Featured */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="flex rounded-xl border border-foreground/10 p-1 bg-foreground/3">
                {(['draft', 'published'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${status === s
                      ? 'bg-foreground text-background'
                      : 'text-muted hover:text-foreground'
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsFeatured((prev) => !prev)}
                className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all ${isFeatured
                  ? 'border-accent bg-accent/15 text-foreground'
                  : 'border-foreground/10 text-muted hover:text-foreground'
                  }`}
              >
                <Sparkles size={14} />
                {isFeatured ? 'Featured on /boards' : 'Mark as Featured'}
              </button>
            </div>
          </form>

          {isEditing && onDelete && (
            <div className="px-5 py-4 border-t border-foreground/8 bg-warning/5 flex items-center justify-between gap-4">
              <p className="text-xs text-muted">
                Delete this curated board permanently. Fonts in the catalog are unaffected.
              </p>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${deleteConfirm
                  ? 'bg-warning text-white'
                  : 'border border-warning/35 text-warning hover:bg-warning/10'
                  }`}
              >
                <Trash2 size={13} />
                {isDeleting ? 'Deleting...' : deleteConfirm ? 'Confirm Delete' : 'Delete Board'}
              </button>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-foreground/8 bg-foreground/2 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isDeleting}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-muted hover:text-foreground"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="curated-board-form"
            disabled={isSaving || isDeleting}
            className="px-6 py-2 rounded-xl text-sm font-semibold bg-foreground text-background hover:opacity-90 disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : isEditing ? 'Save Board' : 'Create Board'}
          </button>
        </div>
      </div>
    </div>
  );
}
