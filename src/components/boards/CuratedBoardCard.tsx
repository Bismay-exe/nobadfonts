import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, LayoutGrid, Pencil, Sparkles } from 'lucide-react';
import type { CuratedBoard, CuratedBoardPreviewFont } from '../../hooks/useCuratedBoards';

interface CuratedBoardCardProps {
  board: CuratedBoard;
  index?: number;
  featured?: boolean;
  canEdit?: boolean;
  onEdit?: (board: CuratedBoard) => void;
  onEditCards?: (board: CuratedBoard) => void;
}

const loadedCuratedPreviewFonts = new Set<string>();
const EMPTY_PREVIEW_FONTS: CuratedBoardPreviewFont[] = [];

function useLoadedPreviewFonts(fonts: CuratedBoardPreviewFont[]) {
  const [loadedIds, setLoadedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    fonts.forEach((f) => {
      if (loadedCuratedPreviewFonts.has(f.id)) initial.add(f.id);
    });
    return initial;
  });

  useEffect(() => {
    if (!fonts || fonts.length === 0) return;
    let isMounted = true;

    fonts.forEach((font) => {
      if (loadedCuratedPreviewFonts.has(font.id)) {
        setLoadedIds((prev) => {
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

      const family = `curated-board-font-${font.id}`;
      const face = new FontFace(family, `url(${url}) format('${format}')`);
      face
        .load()
        .then((loaded) => {
          if (!isMounted) return;
          document.fonts.add(loaded);
          loadedCuratedPreviewFonts.add(font.id);
          setLoadedIds((prev) => {
            const next = new Set(prev);
            next.add(font.id);
            return next;
          });
        })
        .catch(() => {
          // Keep fallback sans-serif if font fails to load
        });
    });

    return () => {
      isMounted = false;
    };
  }, [fonts]);

  return loadedIds;
}

const SLOT_CLASSES = [
  'col-span-2 row-span-2', // Tile 0: Large hero top-left
  'col-span-1 row-span-1', // Tile 1: Top-right
  'col-span-1 row-span-1', // Tile 2: Middle-right
  'col-span-1 row-span-1', // Tile 3: Bottom-left
  'col-span-1 row-span-1', // Tile 4: Bottom-center
  'col-span-1 row-span-1', // Tile 5: Bottom-right
] as const;

export default function CuratedBoardCard({
  board,
  featured = false,
  canEdit = false,
  onEdit,
  onEditCards,
}: CuratedBoardCardProps) {
  const showBoardCover = Boolean(
    board.show_cover_image_on_card && board.cover_image_url
  );
  const previewFonts = showBoardCover
    ? EMPTY_PREVIEW_FONTS
    : board.preview_fonts || EMPTY_PREVIEW_FONTS;
  const loadedIds = useLoadedPreviewFonts(previewFonts);

  const slots: (CuratedBoardPreviewFont | null)[] = Array.from(
    { length: 6 },
    (_, idx) => previewFonts[idx] ?? null
  );

  const getFontFamily = (font?: CuratedBoardPreviewFont | null) =>
    font && loadedIds.has(font.id)
      ? `'curated-board-font-${font.id}', sans-serif`
      : 'sans-serif';

  const countLabel = `${board.font_count} ${board.font_count === 1 ? 'font' : 'fonts'}`;

  return (
    <Link
      to={`/boards/${board.slug}`}
      className="group relative flex flex-col rounded-3xl border border-foreground/12 bg-card-background p-3 sm:p-3 transition-all duration-300 hover:border-foreground/30 "
    >
      {/* Card Visual: Board Cover Image OR 6-Tile Bento Grid */}
      <div
        className={`relative w-full ${featured ? 'aspect-video' : 'aspect-16/10'
          }`}
      >
        {showBoardCover ? (
          <div className="relative w-full h-full rounded-xl sm:rounded-2xl border border-foreground/10 bg-background/85 overflow-hidden transition-colors duration-300 group-hover:border-foreground/18">
            <img
              src={board.cover_image_url!}
              alt={board.title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <span className="absolute top-2 right-2 z-10 px-2.5 py-0.5 rounded-full bg-background/80 backdrop-blur-md border border-foreground/12 text-[11px] font-medium text-foreground/85 pointer-events-none">
              {countLabel}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-3 grid-rows-3 gap-1.5 w-full h-full">
            {slots.map((font, idx) => {
              const isHero = idx === 0;
              const slotSpan = SLOT_CLASSES[idx];

              // Show the font's specimen image only when the admin explicitly selected it
              // (or as a fallback if this font has no webfont URL).
              const hasWebfontUrl = Boolean(
                font && (font.woff2_url || font.woff_url || font.ttf_url || font.otf_url)
              );
              const showImage = Boolean(
                font?.preview_image_url && (font.show_preview_image || !hasWebfontUrl)
              );

              return (
                <div
                  key={font ? font.id : `empty-${idx}`}
                  className={`${slotSpan} @container relative rounded-xl sm:rounded-2xl border border-foreground/10 bg-background/85 overflow-hidden flex items-center justify-center p-2 sm:p-3 transition-colors duration-300 group-hover:border-foreground/18`}
                >
                  {font ? (
                    showImage ? (
                      <img
                        src={font.preview_image_url!}
                        alt={`${font.name} specimen`}
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <span
                        className={`w-full text-center text-foreground leading-tight wrap-break-word line-clamp-2 select-none ${isHero
                          ? 'text-[11cqw] px-3'
                          : 'text-[14cqw] px-1'
                          }`}
                        style={{ fontFamily: getFontFamily(font) }}
                      >
                        {font.name}
                      </span>
                    )
                  ) : (
                    <div className="w-full h-full bg-foreground/2 rounded-lg" />
                  )}

                  {/* Font count pill inside top-right tile */}
                  {idx === 1 && (
                    <span className="absolute top-2 right-2 z-10 px-2.5 py-0.5 rounded-full bg-background/80 backdrop-blur-md border border-foreground/12 text-[11px] font-medium text-foreground/85 pointer-events-none">
                      {countLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Status / Featured / Admin Edit pills (top-left over bento grid) */}
        {(board.status === 'draft' || board.is_featured || (canEdit && (onEdit || onEditCards))) && (
          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5 flex-wrap">
            {board.is_featured && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-background/85 text-foreground border border-foreground/15 backdrop-blur-md">
                <Sparkles size={10} className="text-accent" />
                Featured
              </span>
            )}
            {board.status === 'draft' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-warning/20 text-warning border border-warning/35 backdrop-blur-md">
                <EyeOff size={10} />
                Draft
              </span>
            )}
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEdit(board);
                }}
                aria-label={`Edit ${board.title}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-background/90 text-foreground border border-foreground/15 hover:bg-foreground hover:text-background transition-colors backdrop-blur-md cursor-pointer"
              >
                <Pencil size={11} />
                Edit
              </button>
            )}
            {canEdit && onEditCards && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditCards(board);
                }}
                aria-label={`Customize 6 card fonts for ${board.title}`}
                title="Customize 6 card fonts & image/text mode"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-background/90 text-foreground border border-foreground/15 hover:bg-accent hover:text-background hover:border-accent transition-colors backdrop-blur-md cursor-pointer"
              >
                <LayoutGrid size={11} />
                Slots
              </button>
            )}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="pt-3.5 px-1 space-y-1">
        <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
          {board.title}
        </h3>
        <p className="text-xs text-muted truncate">
          {board.subtitle || 'by NoBadFonts'}
        </p>
        {board.description && (
          <p className="text-xs sm:text-sm text-muted/85 truncate pt-1">
            {board.description}
          </p>
        )}
      </div>
    </Link>
  );
}
