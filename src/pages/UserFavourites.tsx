import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Masonry } from 'masonic';
import { scrollPositions } from '../components/layout/ScrollRestoration';
import { useExpandedMode, useLayoutMode, useViewMode } from '../hooks/useViewMode';
import { useWindowSize } from '../hooks/useWindowSize';
import { Filters } from '../components/fonts/Filters';
import FontCard from '../components/fonts/FontCard';
import FontSpecimen from '../components/fonts/FontSpecimen';
import EmptyState from '../components/shared/EmptyState';
import SEO from '../components/shared/SEO';
import NotFound from './NotFound';
import { useAuth } from '../contexts/AuthContext';
import { FontMasonrySkeleton, FontSpecimenListSkeleton } from '../components/shared/PageSkeletons';
import { SkeletonReveal } from '../components/ui/Skeleton';
import { supabase } from '../lib/supabase';
import type { Font, FontFilterParams } from '../types/font';

interface FavouriteOwnerProfile {
    id: string;
    full_name: string | null;
    username: string | null;
}

interface FavouriteEntry {
    font: Font;
    favoritedAt: string;
}

interface MasonryFontItem extends Font {
    viewMode: 'font' | 'image';
    customText: string;
    isExpanded: boolean;
    onToggle?: () => void;
    isFavorited: boolean;
    onFavoriteChange: (fontId: string, isFavorited: boolean) => void;
    bulkToggleVersion: number;
}

const VALID_SORTS = new Set<NonNullable<FontFilterParams['sortBy']>>([
    'trending',
    'popular',
    'editor-picks',
    'featured',
    'newest',
    'oldest',
    'alphabetical',
    'alpha',
]);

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

export default function UserFavourites() {
    const { username: rawUsernameParam } = useParams<{ username: string }>();
    const usernameParam = rawUsernameParam?.replace(/^@/, '');
    const isMeRoute = !rawUsernameParam;

    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { user, profile, loading: authLoading } = useAuth();

    const [ownerProfile, setOwnerProfile] = useState<FavouriteOwnerProfile | null>(null);
    const [entries, setEntries] = useState<FavouriteEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const filters = useMemo<FontFilterParams>(() => {
        const rawSort = searchParams.get('sortBy') as FontFilterParams['sortBy'] | null;
        return {
            query: searchParams.get('query') || '',
            categories: searchParams.get('categories')
                ? searchParams.get('categories')!.split(',').filter(Boolean)
                : [],
            sortBy: rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'newest',
        };
    }, [searchParams]);

    const handleFiltersChange = useCallback(
        (nextFilters: FontFilterParams) => {
            const params = new URLSearchParams();
            if (nextFilters.query) params.set('query', nextFilters.query);
            if (nextFilters.categories && nextFilters.categories.length > 0) {
                params.set('categories', nextFilters.categories.join(','));
            }
            if (nextFilters.sortBy && nextFilters.sortBy !== 'newest') {
                params.set('sortBy', nextFilters.sortBy);
            }
            setSearchParams(params, { replace: true });
        },
        [setSearchParams]
    );

    const [viewMode, setViewMode] = useViewMode();
    const [layoutMode, setLayoutMode] = useLayoutMode('masonry');
    const [expandedFontId, setExpandedFontId] = useState<string | null>(null);
    const [globalExpanded, setGlobalExpanded] = useExpandedMode(true);
    const [bulkToggleVersion, setBulkToggleVersion] = useState(0);
    const [isBulkToggling, setIsBulkToggling] = useState(false);
    const bulkToggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [customText, setCustomText] = useState('');
    const userFavoriteIdsRef = useRef<Set<string>>(new Set());
    const [favoriteVersion, setFavoriteVersion] = useState(0);

    // Load target profile + liked fonts
    useEffect(() => {
        if (isMeRoute && authLoading) return;
        if (isMeRoute && !user) return;

        let isMounted = true;

        const loadFavourites = async () => {
            setLoading(true);
            setNotFound(false);
            setError(null);

            try {
                let targetUserId: string | null = null;

                if (isMeRoute && user) {
                    targetUserId = user.id;
                    if (isMounted) {
                        setOwnerProfile({
                            id: user.id,
                            full_name: profile?.full_name ?? null,
                            username: profile?.username ?? null,
                        });
                    }
                } else if (usernameParam) {
                    const { data: profileData, error: profileError } = await supabase
                        .from('profiles')
                        .select('id, full_name, username')
                        .eq('username', usernameParam)
                        .maybeSingle();

                    if (!isMounted) return;
                    if (profileError || !profileData) {
                        setNotFound(true);
                        setLoading(false);
                        return;
                    }
                    targetUserId = profileData.id;
                    setOwnerProfile(profileData);
                }

                if (!targetUserId) {
                    if (isMounted) setLoading(false);
                    return;
                }

                type RawFavouriteRow = {
                    id: string;
                    created_at: string;
                    font_id: string;
                    fonts: Font | null;
                };

                const { data: favRows, error: favError } = await supabase
                    .from('favorites')
                    .select(
                        `
                        id,
                        created_at,
                        font_id,
                        fonts (
                            *,
                            font_variants (*)
                        )
                    `
                    )
                    .eq('user_id', targetUserId)
                    .order('created_at', { ascending: false });

                if (!isMounted) return;
                if (favError) throw favError;

                const parsed = ((favRows as unknown as RawFavouriteRow[]) || [])
                    .filter(
                        (row): row is RawFavouriteRow & { fonts: Font } =>
                            Boolean(row.fonts && row.fonts.id && row.fonts.family_role !== 'parent')
                    )
                    .map((row) => ({
                        font: row.fonts,
                        favoritedAt: row.created_at,
                    }));

                setEntries(parsed);
            } catch (err) {
                if (!isMounted) return;
                const msg = err instanceof Error ? err.message : 'Failed to load favourite fonts';
                console.error('UserFavourites load error:', err);
                setError(msg);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadFavourites();
        return () => {
            isMounted = false;
        };
    }, [isMeRoute, authLoading, user, profile?.full_name, profile?.username, usernameParam]);

    // Track logged-in viewer's favorite IDs so hearts stay accurate
    useEffect(() => {
        if (!user) {
            userFavoriteIdsRef.current = new Set();
            setFavoriteVersion((v) => v + 1);
            return;
        }

        let isMounted = true;
        supabase
            .from('favorites')
            .select('font_id')
            .eq('user_id', user.id)
            .then(({ data, error: favErr }) => {
                if (!isMounted || favErr || !data) return;
                userFavoriteIdsRef.current = new Set(data.map((f) => f.font_id));
                setFavoriteVersion((v) => v + 1);
            });

        return () => {
            isMounted = false;
        };
    }, [user]);

    useEffect(() => {
        return () => {
            if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
        };
    }, []);

    const handleFavoriteToggle = useCallback((fontId: string, isFav: boolean) => {
        const next = new Set(userFavoriteIdsRef.current);
        if (isFav) {
            next.add(fontId);
        } else {
            next.delete(fontId);
        }
        userFavoriteIdsRef.current = next;
        setFavoriteVersion((v) => v + 1);
    }, []);

    // Filter + sort liked fonts
    const filteredFonts = useMemo(() => {
        let result = entries;

        const q = (filters.query || '').trim().toLowerCase();
        if (q) {
            result = result.filter(({ font }) => {
                const nameMatch = font.name.toLowerCase().includes(q);
                const designerMatch = (font.designer || '').toLowerCase().includes(q);
                const catMatch = (font.category || '').toLowerCase().includes(q);
                const tagMatch = (font.tags || []).some((t) => t.toLowerCase().includes(q));
                return nameMatch || designerMatch || catMatch || tagMatch;
            });
        }

        if (filters.categories && filters.categories.length > 0) {
            const normalizedCats = new Set(
                filters.categories.flatMap((c) => {
                    const lower = c.trim().toLowerCase();
                    if (lower === 'mono') return ['mono', 'monospace'];
                    if (lower === 'monospace') return ['monospace', 'mono'];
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

        const sortBy = filters.sortBy || 'newest';
        const sorted = [...result].sort((a, b) => {
            const favTimeA = new Date(a.favoritedAt || a.font.created_at || 0).getTime();
            const favTimeB = new Date(b.favoritedAt || b.font.created_at || 0).getTime();

            switch (sortBy) {
                case 'oldest':
                    return favTimeA - favTimeB;
                case 'trending':
                    return (
                        (b.font.downloads_7d || 0) - (a.font.downloads_7d || 0) ||
                        favTimeB - favTimeA
                    );
                case 'popular':
                    return (
                        (b.font.downloads || 0) - (a.font.downloads || 0) ||
                        favTimeB - favTimeA
                    );
                case 'editor-picks':
                    return (
                        (b.font.is_editors_pick ? 1 : 0) - (a.font.is_editors_pick ? 1 : 0) ||
                        favTimeB - favTimeA
                    );
                case 'featured':
                    return (
                        (b.font.is_featured ? 1 : 0) - (a.font.is_featured ? 1 : 0) ||
                        favTimeB - favTimeA
                    );
                case 'alphabetical':
                case 'alpha':
                    return a.font.name.localeCompare(b.font.name);
                case 'newest':
                default:
                    return favTimeB - favTimeA;
            }
        });

        return sorted.map((e) => e.font);
    }, [entries, filters]);

    const restoredRef = useRef(false);
    const locationKey = (location as { key?: string }).key || location.pathname;

    useLayoutEffect(() => {
        if (!loading && filteredFonts.length > 0 && !restoredRef.current) {
            const savedPosition = scrollPositions.get(locationKey);
            if (savedPosition !== undefined) {
                setTimeout(() => {
                    window.scrollTo(0, savedPosition);
                }, 0);
            }
            restoredRef.current = true;
        }
    }, [loading, filteredFonts.length, locationKey]);

    useEffect(() => {
        restoredRef.current = false;
    }, [locationKey]);

    const getCardProps = useCallback(
        (fontId: string) => {
            if (globalExpanded) {
                return {
                    isExpanded: expandedFontId === fontId,
                    onToggle: () => setExpandedFontId(expandedFontId === fontId ? null : fontId),
                };
            }
            return {
                isExpanded: true,
                onToggle: undefined,
            };
        },
        [expandedFontId, globalExpanded]
    );

    const { width } = useWindowSize();

    const items = useMemo<MasonryFontItem[]>(() => {
        return filteredFonts
            .filter((f) => f && f.id)
            .map((f) => {
                const cardProps = getCardProps(f.id);
                return {
                    ...f,
                    viewMode,
                    customText,
                    isExpanded: cardProps.isExpanded,
                    onToggle: cardProps.onToggle,
                    isFavorited: userFavoriteIdsRef.current.has(f.id),
                    onFavoriteChange: handleFavoriteToggle,
                    bulkToggleVersion,
                };
            });
        // favoriteVersion is the stable trigger; userFavoriteIdsRef.current is read via ref
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filteredFonts, viewMode, customText, getCardProps, handleFavoriteToggle, bulkToggleVersion, favoriteVersion]);

    // Redirect logged-in user from /:username/favourites to /@me/favourites
    if (
        usernameParam &&
        user &&
        profile?.username &&
        profile.username.toLowerCase() === usernameParam.toLowerCase()
    ) {
        return <Navigate to={`/@me/favourites${location.search}`} replace />;
    }

    // Require login for /@me/favourites
    if (isMeRoute && !authLoading && !user) {
        return <Navigate to="/auth" replace />;
    }

    if (notFound) {
        return <NotFound />;
    }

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

    const isOwnFavourites = Boolean(
        isMeRoute || (user && ownerProfile && user.id === ownerProfile.id)
    );
    const ownerDisplayName =
        ownerProfile?.full_name ||
        (ownerProfile?.username ? `@${ownerProfile.username}` : 'User');

    const pageTitle = isOwnFavourites
        ? 'Favourites'
        : `${ownerDisplayName}’s Favourites`;
    const pageSubtitle = isOwnFavourites
        ? 'Your curated collection of liked typefaces saved across the catalog.'
        : `Explore typefaces liked by ${ownerProfile?.username ? `@${ownerProfile.username}` : ownerDisplayName} on NoBadFonts.`;

    const hasActiveFilters = Boolean(
        filters.query || (filters.categories && filters.categories.length > 0)
    );

    return (
        <div className="pt-24 min-h-screen w-full">
            <SEO
                title={`${pageTitle} — NoBadFonts`}
                description={pageSubtitle}
                url={location.pathname + location.search}
                noindex={isOwnFavourites}
            />
            <div className={`${layoutMode === 'list' ? 'px-0' : 'px-4'} relative pt-0 md:pt-6 w-full`}>
                {/* Header */}
                <div className="mb-10 text-center px-4 sm:px-8 relative z-30">
                    <h1 className="text-4xl md:text-6xl font-bold tracking-tighter text-foreground/85 mb-4">
                        {pageTitle}
                    </h1>
                    <p className="text-muted max-w-sm mx-auto">
                        {pageSubtitle}
                    </p>
                </div>

                {/* Filters */}
                <aside className="w-full shrink-0 transition-all duration-300 ease-in-out">
                    <Filters
                        filters={filters}
                        onChange={handleFiltersChange}
                        viewMode={viewMode}
                        onViewModeChange={setViewMode}
                        layoutMode={layoutMode}
                        onLayoutModeChange={setLayoutMode}
                        showExpandToggle={true}
                        allExpanded={globalExpanded}
                        onToggleAll={() => {
                            setGlobalExpanded(!globalExpanded);
                            setBulkToggleVersion((v) => v + 1);
                            setIsBulkToggling(true);
                            if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
                            bulkToggleTimeoutRef.current = setTimeout(() => setIsBulkToggling(false), 450);
                            setExpandedFontId(null);
                        }}
                        customText={customText}
                        onCustomTextChange={setCustomText}
                    />
                </aside>

                {/* Content */}
                <div className="w-full h-full">
                    {error && (
                        <div className="bg-warning/10 text-warning m-4 p-6 rounded-2xl text-center max-w-2xl mx-auto">
                            Error loading favourites: {error}
                        </div>
                    )}

                    <SkeletonReveal
                        loading={loading}
                        skeleton={
                            layoutMode === 'list' ? (
                                <FontSpecimenListSkeleton count={6} />
                            ) : (
                                <FontMasonrySkeleton count={10} expanded={!globalExpanded} />
                            )
                        }
                    >
                        {filteredFonts.length > 0 ? (
                            <>
                                {layoutMode === 'list' ? (
                                    <div className={`${viewMode == 'image' ? 'space-y-5' : ''} border-t border-foreground/10`}>
                                        {items.map((item) => (
                                            <FontSpecimen
                                                key={item.id}
                                                font={item}
                                                viewMode={item.viewMode}
                                                customText={item.customText}
                                                isFavorited={item.isFavorited}
                                                onFavoriteChange={item.onFavoriteChange}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className={`masonic-grid select-none ${isBulkToggling ? 'is-bulk-toggling' : ''}`}>
                                        <Masonry
                                            items={items}
                                            itemKey={(data) => data.id}
                                            columnCount={columns}
                                            columnGutter={16}
                                            itemHeightEstimate={280}
                                            overscanBy={3}
                                            render={MasonryCard}
                                        />
                                    </div>
                                )}
                            </>
                        ) : (
                            <EmptyState
                                title={hasActiveFilters ? 'Nothing in this typeface.' : 'No favourites yet.'}
                                description={
                                    hasActiveFilters
                                        ? undefined
                                        : isOwnFavourites
                                            ? 'Tap the heart on any font in the catalog to collect your favourites here.'
                                            : `${ownerDisplayName} hasn’t liked any fonts yet.`
                                }
                                actionLabel={hasActiveFilters ? 'Clear filters' : 'Browse fonts'}
                                onReset={
                                    hasActiveFilters
                                        ? () => handleFiltersChange({ ...filters, query: '', categories: [] })
                                        : () => navigate('/fonts')
                                }
                            />
                        )}
                    </SkeletonReveal>
                </div>
            </div>
        </div>
    );
}
