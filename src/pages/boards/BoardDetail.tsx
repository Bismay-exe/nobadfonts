import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import SEO from '../../components/shared/SEO';
import { useBoards, type Board, type BoardFont } from '../../hooks/useBoards';
import EditBoardModal from '../../components/boards/EditBoardModal';
import { Trash2, Edit3, Bookmark, BookmarkCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useExpandedMode, useViewMode } from '../../hooks/useViewMode';
import { useWindowSize } from '../../hooks/useWindowSize';
import { Filters } from '../../components/fonts/Filters';
import FontCard from '../../components/fonts/FontCard';
import type { FontFilterParams } from '../../types/font';
import { Masonry } from "masonic";
import { useSavedBoards } from '../../hooks/useSavedBoards';
import NotFound from '../NotFound';
import { BoardDetailPageSkeleton, FontMasonrySkeleton } from '../../components/shared/PageSkeletons';
import { SkeletonReveal } from '../../components/ui/Skeleton';

interface BoardOwner {
  id: string;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
}

const MasonryCard = ({ data, width }: { data: any; width: number }) => {
  if (!data) return null;
  return (
    <div className="relative group/masonry">
      <FontCard
        font={data}
        viewMode={data.viewMode}
        customText={data.customText}
        isExpanded={data.isExpanded}
        onToggle={data.onToggle}
        isFavorited={data.isFavorited}
        onFavoriteChange={data.onFavoriteChange}
        cardWidth={width}
        disableLink={data.selectionMode}
      />
      {data.selectionMode && (
        <div
          className={`absolute inset-0 z-20 rounded-3xl border-2 transition-all duration-300 ease-in-out cursor-pointer 
          ${data.viewMode === 'image' ? 'border-muted/0 rounded-4xl' : 'border-muted/30'} 
          ${data.isSelected ?
              'bg-muted/85'
              : 'border-transparent hover:border-foreground/20 bg-foreground/2'
            }`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            data.onToggleSelect();
          }}
        >
          <div className={`absolute top-4 right-4 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors duration-300 ease-in-out shadow-sm ${data.isSelected ? 'border-foreground bg-foreground' : 'border-foreground/30 bg-card-background'
            }`}>
            {data.isSelected && <svg className="w-4 h-4 text-background" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
          </div>
        </div>
      )}
    </div>
  );
};

export default function BoardDetail() {
  const { username: rawUsername, boardSlug } = useParams<{ username: string; boardSlug: string }>();
const username = rawUsername?.replace(/^@/, '');

  const { user } = useAuth();
  const [board, setBoard] = useState<Board | null>(null);
  const [owner, setOwner] = useState<BoardOwner | null>(null);
  const [fonts, setFonts] = useState<BoardFont[]>([]);
  const [loading, setLoading] = useState(true);
  const [fontsLoading, setFontsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();

  const { updateBoard, deleteBoard, removeFontsFromBoard } = useBoards();
  const { isBoardSaved, toggleSaveBoard } = useSavedBoards();
  const [savingBoard, setSavingBoard] = useState(false);

  // Board Edit State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Font Selection State
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedFonts, setSelectedFonts] = useState<Set<string>>(new Set());
  const [deleteCount, setDeleteCount] = useState(0);

  const toggleFontSelection = useCallback((fontId: string) => {
    setSelectedFonts(prev => {
      const next = new Set(prev);
      if (next.has(fontId)) next.delete(fontId);
      else next.add(fontId);
      return next;
    });
  }, []);

  const handleRemoveSelectedFonts = async () => {
    if (selectedFonts.size === 0 || !board) return;
    const ids = Array.from(selectedFonts);
    const success = await removeFontsFromBoard(board.id, ids);
    if (success) {
      setFonts(prev => prev.filter(f => !selectedFonts.has(f.font_id)));
      setBoard(prev => prev ? { ...prev, font_count: Math.max(0, prev.font_count - ids.length) } : prev);
      setSelectionMode(false);
      setSelectedFonts(new Set());
      setDeleteCount(c => c + 1); // Force Masonic remount to clear internal WeakMap caches
    } else {
      alert('Failed to remove some fonts.');
    }
  };

  // Filters & Masonry State
  const [filters, setFilters] = useState<FontFilterParams>({ query: '', categories: [], sortBy: 'trending' });
  const [viewMode, setViewMode] = useViewMode();
  const [expandedFontId, setExpandedFontId] = useState<string | null>(null);
  const [globalExpanded, setGlobalExpanded] = useExpandedMode(true);
  const [bulkToggleVersion, setBulkToggleVersion] = useState(0);
  const [isBulkToggling, setIsBulkToggling] = useState(false);
  const bulkToggleTimeoutRef = useRef<any>(null);
  const [customText, setCustomText] = useState('');
  const [userFavoriteIds, setUserFavoriteIds] = useState<Set<string>>(new Set());

  const isOwner = user && owner && user.id === owner.id;

  const copyLink = useCallback(() => {
    if (!board) return;
    const link = board.visibility === 'private'
      ? `${window.location.origin}/board-share/${board.share_token}`
      : `${window.location.origin}/@${username}/board/${boardSlug}`;
    navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [board, username, boardSlug]);

  useEffect(() => {
    if (!username || !boardSlug) return;
    const load = async () => {
      setLoading(true);
      setFontsLoading(true);
      const { data: profileData } = await supabase
        .from('profiles')
        .select('id, full_name, username, avatar_url')
        .eq('username', username)
        .maybeSingle();
      if (!profileData) { setNotFound(true); setLoading(false); setFontsLoading(false); return; }
      setOwner(profileData as BoardOwner);

      const { data: boardData } = await supabase
        .from('boards')
        .select('*')
        .eq('user_id', profileData.id)
        .eq('slug', boardSlug)
        .maybeSingle();
      if (!boardData) { setNotFound(true); setLoading(false); setFontsLoading(false); return; }
      const b = boardData as Board;

      const viewerIsOwner = user?.id === profileData.id;
      if (b.visibility === 'private' && !viewerIsOwner) {
        setNotFound(true); setLoading(false); setFontsLoading(false); return;
      }
      setBoard(b);
      setLoading(false);

      const { data: bfData } = await supabase
        .from('board_fonts')
        .select(`
          id, board_id, font_id, note, position, added_at,
          fonts (id, name, slug, category, preview_image_url, designer, license_type, commercial_use, tags, favorites_count, font_variants(variant_name, woff2_url, woff_url, ttf_url, otf_url))
        `)
        .eq('board_id', b.id)
        .order('position', { ascending: true });
      setFonts((bfData as unknown as BoardFont[]) || []);
      setFontsLoading(false);
    };
    load();
  }, [username, boardSlug, user?.id]);

  useEffect(() => {
    if (!user) {
      setUserFavoriteIds(new Set());
      return;
    }
    let isMounted = true;
    supabase
      .from('favorites')
      .select('font_id')
      .eq('user_id', user.id)
      .then(({ data, error }) => {
        if (!isMounted || error || !data) return;
        setUserFavoriteIds(new Set(data.map((f: any) => f.font_id)));
      });
    return () => { isMounted = false; };
  }, [user]);

  const handleFavoriteToggle = useCallback((fontId: string, isFav: boolean) => {
    setUserFavoriteIds(prev => {
      const next = new Set(prev);
      if (isFav) next.add(fontId);
      else next.delete(fontId);
      return next;
    });
  }, []);

  const getCardProps = useCallback((fontId: string) => {
    if (globalExpanded) {
      return {
        isExpanded: expandedFontId === fontId,
        onToggle: () => setExpandedFontId(expandedFontId === fontId ? null : fontId)
      };
    } else {
      return {
        isExpanded: true,
        onToggle: undefined
      };
    }
  }, [expandedFontId, globalExpanded]);

  const { width } = useWindowSize();

  const items = useMemo(() => {
    let filtered = fonts.map(entry => entry.fonts).filter(Boolean) as any[];

    if (filters.query) {
      const q = filters.query.toLowerCase();
      filtered = filtered.filter(f => f.name.toLowerCase().includes(q));
    }
    if (filters.categories && filters.categories.length > 0) {
      filtered = filtered.filter(f => filters.categories!.includes(f.category));
    }

    return filtered.map(f => {
      const cardProps = getCardProps(f.id);
      return {
        ...f,
        viewMode,
        customText,
        isExpanded: cardProps.isExpanded,
        onToggle: cardProps.onToggle,
        isFavorited: userFavoriteIds.has(f.id),
        onFavoriteChange: handleFavoriteToggle,
        bulkToggleVersion,
        selectionMode,
        isSelected: selectedFonts.has(f.id),
        onToggleSelect: () => toggleFontSelection(f.id)
      };
    });
  }, [fonts, filters, viewMode, customText, getCardProps, userFavoriteIds, handleFavoriteToggle, bulkToggleVersion, selectionMode, selectedFonts, toggleFontSelection]);

  const columns =
    width > 3000 ? 7 :
      width > 2560 ? 6 : // 4k Tvs
        width > 1920 ? 5 : // Large TVs / Ultra-wide monitors
          width > 1440 ? 4 : // Large Laptops / Standard Desktops
            width > 1024 ? 3 : // Standard Laptops / Large Tablets
              width > 768 ? 2 : // Medium Tablets (Portrait)
                width > 480 ? 2 : // Large Phones (Landscape)
                  1;  // Standard Mobile Phones

  if (loading) return <BoardDetailPageSkeleton />;

  if (notFound || !board || !owner) return <NotFound />;

  return (
    <div className="pt-24 min-h-screen bg-background">
      <SEO
        title={`${board.name} by ${owner.full_name} — NoBadFonts`}
        description={board.description || `A curated font board by ${owner.full_name} on NoBadFonts.`}
      />

      <div className="relative">
        {/* <div className='h-px w-full bg-linear-to-r from-transparent via-foreground/8 to-transparent absolute bottom-0 left-0 right-0' /> */}
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="flex items-center gap-2 text-sm text-muted mb-5">
            <Link to={`/@${username}`} className="hover:text-foreground transition-colors flex items-center gap-1.5">
              {owner.avatar_url ? (
                <img src={owner.avatar_url} alt={owner.full_name} className="w-5 h-5 rounded-full object-cover" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-foreground/10 flex items-center justify-center text-foreground text-[10px] font-black">{owner.full_name?.[0]}</div>
              )}
              @{owner.username}
            </Link>
            <span className="text-foreground/30">/</span>
            <span className="text-foreground font-medium">{board.name}</span>
          </div>

          <div className="flex items-start gap-4 justify-between flex-wrap">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-black text-foreground">{board.name}</h1>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${board.visibility === 'private'
                  ? 'bg-foreground/8 text-muted'
                  : 'bg-foreground/8 text-muted'}`}>
                  {board.visibility === 'private' ?
                    <div className='flex gap-1 items-center'>
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <rect fill='currentColor' width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      Private
                    </div>
                    : <div className='flex gap-1 items-center'>
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 16 16">
                        <path fill="currentColor" d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0M4.882 1.731a.48.48 0 0 0 .14.291a.487.487 0 0 1-.126.78l-.291.146a.7.7 0 0 0-.188.135l-.48.48a1 1 0 0 1-1.023.242l-.02-.007a1 1 0 0 0-.462-.04a7 7 0 0 1 2.45-2.027m-3 9.674l.86-.216a1 1 0 0 0 .758-.97v-.184a1 1 0 0 1 .445-.832l.04-.026a1 1 0 0 0 .152-1.54L3.121 6.621a.414.414 0 0 1 .542-.624l1.09.818a.5.5 0 0 0 .523.047a.5.5 0 0 1 .724.447v.455a.8.8 0 0 0 .131.433l.795 1.192a1 1 0 0 1 .116.238l.73 2.19a1 1 0 0 0 .949.683h.058a1 1 0 0 0 .949-.684l.73-2.189a1 1 0 0 1 .116-.238l.791-1.187A.45.45 0 0 1 11.743 8c.16 0 .306.084.392.218c.557.875 1.63 2.282 2.365 2.282l.04-.001a7.003 7.003 0 0 1-12.658.905Z" />
                      </svg>
                      Public</div>
                  }
                </span>
              </div>
              {board.description && (
                <p className="text-muted mt-2 max-w-xl">{board.description}</p>
              )}
              <p className="text-sm text-muted mt-2">
                {board.font_count} font{board.font_count !== 1 ? 's' : ''}
              </p>
            </div>

            <div className={`${selectionMode ? 'w-full' : 'w-auto'} md:w-auto flex justify-between md:justify-center items-center gap-2`}>
              <button
                onClick={copyLink}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border border-foreground/15 text-sm font-medium text-foreground hover:bg-foreground/4 transition-all ${selectionMode ? 'hidden' : ''}`}
              >
                {copied ? (
                  <><svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg> Copied!</>
                ) : (
                  <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
                    {board.visibility === 'private' ? 'Share private link' : 'Share board'}</>
                )}
              </button>

              {/* Save Board button — shown to non-owners who are logged in */}
              {user && !isOwner && !selectionMode && (
                <button
                  onClick={async () => {
                    setSavingBoard(true);
                    await toggleSaveBoard(board.id);
                    setSavingBoard(false);
                  }}
                  disabled={savingBoard}
                  title={isBoardSaved(board.id) ? 'Remove from saved boards' : 'Save this board'}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-300 ease-in-out disabled:opacity-60 ${isBoardSaved(board.id)
                    ? 'border-accent/40 bg-accent/8 text-accent'
                    : 'border-foreground/15 text-foreground hover:bg-foreground/4'
                    }`}
                >
                  {isBoardSaved(board.id) ? (
                    <><BookmarkCheck size={16} className="fill-accent" /> Saved</>
                  ) : (
                    <><Bookmark size={16} /> Save Board</>
                  )}
                </button>
              )}

              {isOwner && (
                <>
                  {selectionMode ? (
                    <div className="w-full flex items-center justify-between md:justify-center gap-2 font-inter-tight tracking-wider">
                      <span className="font-medium text-sm md:px-4">
                        {selectedFonts.size} font{selectedFonts.size !== 1 ? 's' : ''} selected
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            if (selectedFonts.size === fonts.length) setSelectedFonts(new Set());
                            else setSelectedFonts(new Set(fonts.map(f => f.font_id)));
                          }}
                          className="px-4 h-10 text-xs bg-foreground/5 hover:bg-foreground/10 rounded-xl font-medium text-foreground/60 hover:text-foreground transition-colors"
                        >
                          {selectedFonts.size === fonts.length ? 'Deselect All' : 'Select All'}
                        </button>
                        <button
                          onClick={handleRemoveSelectedFonts}
                          disabled={selectedFonts.size === 0}
                          className="flex items-center gap-1.5 px-4 h-10 rounded-xl bg-warning/15 border border-warning/25 text-warning text-xs font-medium hover:bg-warning/25 transition-colors duration-300 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={14} />
                          <span className='hidden sm:block'>Remove Selected</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setIsEditModalOpen(true)}
                      className="flex items-center justify-center w-10 h-10 rounded-xl border border-foreground/15 text-foreground hover:bg-foreground/4 transition-all duration-300 ease-in-out"
                      title="Edit Board"
                    >
                      <Edit3 size={18} />
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setSelectionMode(!selectionMode);
                      setSelectedFonts(new Set());
                    }}
                    className={`flex items-center justify-center px-4 h-10 rounded-xl border border-foreground/15 transition-all duration-300 ease-in-out text-sm font-medium ${selectionMode
                      ? 'bg-foreground text-background'
                      : 'text-foreground hover:bg-foreground/4'
                      }`}
                  >
                    {selectionMode ? 'Cancel' : 'Manage Fonts'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* {selectionMode && (
        <div className="max-w-6xl mx-auto px-4 mt-4 mb-2">
          <div className="p-4 rounded-2xl bg-foreground/3 border border-foreground/8 flex items-center justify-between">
            <span className="font-medium text-sm">
              {selectedFonts.size} font{selectedFonts.size !== 1 ? 's' : ''} selected
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (selectedFonts.size === fonts.length) setSelectedFonts(new Set());
                  else setSelectedFonts(new Set(fonts.map(f => f.font_id)));
                }}
                className="px-4 h-10 text-xs bg-foreground/5 hover:bg-foreground/10 rounded-xl font-medium text-foreground/60 hover:text-foreground transition-colors"
              >
                {selectedFonts.size === fonts.length ? 'Deselect All' : 'Select All'}
              </button>
              <button
                onClick={handleRemoveSelectedFonts}
                disabled={selectedFonts.size === 0}
                className="flex items-center gap-1.5 px-4 h-10 rounded-xl bg-warning/10 text-warning text-xs font-medium hover:bg-warning/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 size={14} />
                Remove Selected
              </button>
            </div>
          </div>
        </div>
      )} */}

      {isEditModalOpen && board && (
        <EditBoardModal
          board={board}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onUpdate={async (id, updates) => {
            const success = await updateBoard(id, updates);
            if (success) {
              setBoard(prev => prev ? { ...prev, ...updates } : prev);
            }
            return success;
          }}
          onDelete={deleteBoard}
          onDeleted={() => navigate(`/@${username}`)}
        />
      )}

      <div className="relative px-1 sm:px-2 md:px-4 pt-4 md:pt-6 w-full">
        <aside className="w-full shrink-0 transition-all duration-300 ease-in-out">
          <Filters
            filters={filters}
            onChange={setFilters}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            showExpandToggle={true}
            allExpanded={globalExpanded}
            onToggleAll={() => {
              setGlobalExpanded(!globalExpanded);
              setBulkToggleVersion(v => v + 1);
              setIsBulkToggling(true);
              if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
              bulkToggleTimeoutRef.current = setTimeout(() => setIsBulkToggling(false), 450);
              setExpandedFontId(null);
            }}
            customText={customText}
            onCustomTextChange={setCustomText}
          />
        </aside>

        <div className="w-full h-full pb-20">
          <SkeletonReveal loading={fontsLoading} skeleton={<FontMasonrySkeleton count={8} expanded={!globalExpanded} />}>
            {fonts.length === 0 ? (
              <div className="text-center py-20 text-muted">
                <p className="text-4xl mb-3">🎨</p>
                <p className="font-medium text-foreground">This board is empty</p>
                {isOwner && (
                  <p className="text-sm mt-1">
                    <Link to="/fonts" className="text-foreground hover:underline">Browse fonts</Link> and save them to this board.
                  </p>
                )}
              </div>
            ) : items.length > 0 ? (
              <div className={`masonic-grid zselect-none ${isBulkToggling ? 'is-bulk-toggling' : ''}`}>
                <Masonry
                  key={`masonry-grid-${deleteCount}`}
                  items={items}
                  itemKey={(data) => data.id}
                  columnCount={columns}
                  columnGutter={16}
                  itemHeightEstimate={280}
                  overscanBy={1}
                  render={MasonryCard}
                />
              </div>
            ) : (
              <div className="text-center py-20 text-muted/50">
                <p className="text-xl mb-2">No fonts match your filters</p>
                <button onClick={() => setFilters({ query: '', categories: [], sortBy: 'trending' })} className="text-foreground hover:underline text-sm font-medium cursor-pointer">
                  Clear all filters
                </button>
              </div>
            )}
          </SkeletonReveal>
        </div>
      </div>
    </div>
  );
}
