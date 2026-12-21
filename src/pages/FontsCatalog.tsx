import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { scrollPositions } from '../components/layout/ScrollRestoration';
import { useExpandedMode, useLayoutMode, useViewMode } from '../hooks/useViewMode';
import { syncLenisScroll } from '../hooks/useLenis';
import { getMasonryColumnCount, useWindowSize } from '../hooks/useWindowSize';
import { Filters } from '../components/fonts/Filters';
import FontCard from '../components/fonts/FontCard';
import FontSpecimen from '../components/fonts/FontSpecimen';
import EmptyState from '../components/shared/EmptyState';
import { FontCardSkeleton, FontMasonrySkeleton, FontSpecimenListSkeleton } from '../components/shared/PageSkeletons';
import { SkeletonReveal } from '../components/ui/Skeleton';
import { useFonts } from '../hooks/useFonts';
import type { FontFilterParams } from '../types/font';
import SEO from '../components/shared/SEO';
import {
    MasonryScroller,
    useContainerPosition,
    usePositioner,
    useResizeObserver,
} from "masonic";
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface FontsCatalogProps {
    embedded?: boolean;
    showDock?: boolean;
}

function CatalogMasonryGrid({
    items,
    columns,
    windowWidth,
    windowHeight,
    embedded,
}: {
    items: any[];
    columns: number;
    windowWidth: number;
    windowHeight: number;
    embedded: boolean;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const prevLengthRef = useRef(items.length);
    const [positionerResetKey, setPositionerResetKey] = useState(0);

    useLayoutEffect(() => {
        if (items.length < prevLengthRef.current) {
            setPositionerResetKey((k) => k + 1);
        }
        prevLengthRef.current = items.length;
    }, [items.length]);

    const containerPos = useContainerPosition(containerRef, [windowWidth, windowHeight, embedded]);
    const positioner = usePositioner(
        {
            width: containerPos.width || windowWidth,
            columnCount: columns,
            columnGutter: 16,
        },
        [positionerResetKey]
    );
    const resizeObserver = useResizeObserver(positioner);

    return (
        <MasonryScroller
            containerRef={containerRef}
            positioner={positioner}
            resizeObserver={resizeObserver}
            offset={containerPos.offset}
            height={windowHeight}
            items={items}
            itemKey={(data, index) => data?.id ?? `empty-${index}`}
            itemHeightEstimate={280}
            overscanBy={3}
            render={MasonryCard}
        />
    );
}

const MasonryCard = ({ data, width }: { data: any; width: number }) => {
    if (!data) return null;
    if (data.__isSkeleton) {
        return (
            <FontCardSkeleton
                expanded={data.isExpanded}
                index={data.skeletonIndex}
                className="skeleton-reveal-enter"
            />
        );
    }

    return (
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
};

export default function FontsCatalog({
    embedded = false,
    showDock = true,
}: FontsCatalogProps = {}) {
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawQuery = searchParams.get('query') || '';
    const rawCategories = searchParams.get('categories') || '';
    const rawSortBy = (searchParams.get('sortBy') as FontFilterParams['sortBy']) || 'trending';

    const filters = useMemo<FontFilterParams>(() => {
        return {
            query: rawQuery,
            categories: rawCategories ? rawCategories.split(',').filter(Boolean) : [],
            sortBy: rawSortBy,
        };
    }, [rawQuery, rawCategories, rawSortBy]);

    const handleFiltersChange = useCallback((nextFilters: FontFilterParams) => {
        const params = new URLSearchParams();
        if (nextFilters.query) params.set('query', nextFilters.query);
        if (nextFilters.categories && nextFilters.categories.length > 0) {
            params.set('categories', nextFilters.categories.join(','));
        }
        if (nextFilters.sortBy && nextFilters.sortBy !== 'trending') {
            params.set('sortBy', nextFilters.sortBy);
        }
        setSearchParams(params, { replace: true });
    }, [setSearchParams]);

    const [viewMode, setViewMode] = useViewMode();
    const [layoutMode, setLayoutMode] = useLayoutMode('masonry');
    const [expandedFontId, setExpandedFontId] = useState<string | null>(null);
    const [globalExpanded, setGlobalExpanded] = useExpandedMode(true);
    const [bulkToggleVersion, setBulkToggleVersion] = useState(0);
    const [isBulkToggling, setIsBulkToggling] = useState(false);
    const bulkToggleTimeoutRef = useRef<any>(null);
    const [customText, setCustomText] = useState('');
    const { user } = useAuth();
    const [, setUserFavoriteIds] = useState<Set<string>>(new Set());
    // Keep a ref to the latest Set so the items memo doesn't need it as a dependency
    const userFavoriteIdsRef = useRef<Set<string>>(new Set());
    const [favoriteVersion, setFavoriteVersion] = useState(0);

    useEffect(() => {
        if (!user) {
            const empty = new Set<string>();
            setUserFavoriteIds(empty);
            userFavoriteIdsRef.current = empty;
            return;
        }

        let isMounted = true;
        supabase
            .from('favorites')
            .select('font_id')
            .eq('user_id', user.id)
            .then(({ data, error }) => {
                if (!isMounted || error || !data) return;
                const ids = new Set(data.map((f: any) => f.font_id));
                userFavoriteIdsRef.current = ids;
                setUserFavoriteIds(ids);
                setFavoriteVersion(v => v + 1);
            });

        return () => {
            isMounted = false;
        };
    }, [user]);

    const handleFavoriteToggle = useCallback((fontId: string, isFav: boolean) => {
        setUserFavoriteIds(prev => {
            const next = new Set(prev);
            if (isFav) {
                next.add(fontId);
            } else {
                next.delete(fontId);
            }
            userFavoriteIdsRef.current = next;
            return next;
        });
        setFavoriteVersion(v => v + 1);
    }, []);

    const { fonts, loading, loadingMore, error, hasMore, loadMore } = useFonts(filters);

    const observer = useRef<IntersectionObserver | null>(null);
    const bottomRef = useCallback((node: HTMLDivElement | null) => {
        if (loading || loadingMore) return;
        if (observer.current) observer.current.disconnect();

        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                loadMore();
            }
        }, {
            rootMargin: '200px' // Load more slightly before reaching the very bottom
        });

        if (node) observer.current.observe(node);
    }, [loading, loadingMore, hasMore, loadMore]);

    // Restore scroll position when fonts are loaded
    const restoredRef = useRef(false);

    useLayoutEffect(() => {
        if (embedded) return;
        if (!loading && fonts.length > 0 && !restoredRef.current) {
            const savedPosition = scrollPositions.get((location as any).key);
            if (savedPosition !== undefined) {
                // Small timeout to ensure DOM is fully painted
                setTimeout(() => {
                    syncLenisScroll(savedPosition);
                }, 0);
            }
            restoredRef.current = true;
        }
    }, [embedded, loading, fonts.length, (location as any).key]);

    // Reset restoredRef on location change
    useEffect(() => {
        restoredRef.current = false;
    }, [(location as any).key]);

    // Derived State for FontCard
    const getCardProps = useCallback((fontId: string) => {
        if (globalExpanded) {
            // Global Expand ON: All expanded, no toggle
            return {
                isExpanded: expandedFontId === fontId,
                onToggle: () => setExpandedFontId(expandedFontId === fontId ? null : fontId)
            };
        } else {
            // Global Expand OFF: Accordion behavior (Mobile-like)
            return {
                isExpanded: true,
                onToggle: undefined
            };
        }
    }, [expandedFontId, globalExpanded]);

    const { width, height } = useWindowSize();

    const items = useMemo(() => {
        return fonts
            .filter(f => f && f.id)
            .map(f => {
                const cardProps = getCardProps(f.id);

                return {
                    ...f,
                    viewMode,
                    customText,
                    isExpanded: cardProps.isExpanded,
                    onToggle: cardProps.onToggle,
                    isFavorited: userFavoriteIdsRef.current.has(f.id),
                    onFavoriteChange: handleFavoriteToggle,
                    bulkToggleVersion
                };
            });
        // favoriteVersion is the stable trigger; userFavoriteIdsRef.current is read via ref
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fonts, viewMode, customText, getCardProps, handleFavoriteToggle, bulkToggleVersion, favoriteVersion]);

    const columns = getMasonryColumnCount(width);

    const masonryItems = useMemo(() => {
        if (!loadingMore || layoutMode !== 'masonry') return items;
        const skeletonCount = Math.max(8, columns);
        const skeletons = Array.from({ length: skeletonCount }, (_, i) => ({
            id: `__loading-skeleton-${i}`,
            __isSkeleton: true,
            isExpanded: !globalExpanded,
            skeletonIndex: items.length + i,
        }));
        return [...items, ...skeletons];
    }, [items, loadingMore, layoutMode, columns, globalExpanded]);


    const activeCategories = filters.categories && filters.categories.length > 0 ? filters.categories : [];
    const dynamicTitle = activeCategories.length > 0
        ? `${activeCategories.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(', ')} Fonts Archive`
        : filters.query
            ? `Fonts matching "${filters.query}"`
            : "Free Fonts Catalog — Curated Typography";

    const dynamicDescription = activeCategories.length > 0
        ? `Explore curated free ${activeCategories.join(', ')} fonts. Download open-source typefaces in WOFF2, TTF, and OTF formats on NoBadFonts.`
        : filters.query
            ? `Search results for "${filters.query}" on NoBadFonts. Free typography, instant testing, and zero-dependency ZIP packages.`
            : "Explore our curated collection of 100% free and open-source fonts for modern interfaces. Filter by style, classification, and vibe.";

    const catalogSchema = {
        '@type': 'CollectionPage',
        name: dynamicTitle,
        description: dynamicDescription,
        url: 'https://nobadfonts.in/fonts',
        isPartOf: {
            '@type': 'WebSite',
            name: 'NoBadFonts',
            url: 'https://nobadfonts.in'
        }
    };

    return (
        <div className="relative pt-24 min-h-screen w-full">
            {!embedded && (
                <SEO
                    title={dynamicTitle}
                    description={dynamicDescription}
                    url={location.pathname + location.search}
                    keywords={['free fonts', 'font catalog', 'typography', ...activeCategories]}
                    schema={catalogSchema}
                />
            )}
            <div className={`${layoutMode === 'list' ? 'px-0' : 'px-4'}  relative pt-0 md:pt-6 w-full`}>
                {/* Header */}
                <div className="mb-10 text-center px-4 sm:px-8 relative z-30">
                    <h1 className="text-4xl md:text-6xl font-bold tracking-tighter text-foreground/85 mb-4">Catalog</h1>
                    <p className="text-muted max-w-sm mx-auto">
                        Discover the perfect typeface for your next project from our extensive collection of premium fonts.
                    </p>
                </div>

                {/* Sidebar */}
                <aside className="w-full shrink-0 transition-all duration-300 ease-in-out">
                    <Filters
                        filters={filters}
                        onChange={handleFiltersChange}
                        viewMode={viewMode}
                        onViewModeChange={setViewMode}
                        layoutMode={layoutMode}
                        onLayoutModeChange={setLayoutMode}
                        showExpandToggle={true} // Enable on all screens
                        allExpanded={globalExpanded}
                        onToggleAll={() => {
                            setGlobalExpanded(!globalExpanded);
                            setBulkToggleVersion(v => v + 1);
                            setIsBulkToggling(true);
                            if (bulkToggleTimeoutRef.current) clearTimeout(bulkToggleTimeoutRef.current);
                            bulkToggleTimeoutRef.current = setTimeout(() => setIsBulkToggling(false), 450);
                            setExpandedFontId(null); // Clear individual selections when toggling all
                        }}
                        customText={customText}
                        onCustomTextChange={setCustomText}
                        dockVisible={showDock}
                    />
                </aside>

                {/* Content */}
                <div className="w-full h-full">
                    {error && (
                        <div className="bg-warning/10 text-warning m-4 p-6 rounded-2xl text-center max-w-2xl mx-auto">
                            Error loading fonts: {error}
                        </div>
                    )}

                    <SkeletonReveal
                        loading={loading}
                        skeleton={
                            layoutMode === 'list' ? (
                                <FontSpecimenListSkeleton count={6} />
                            ) : (
                                <FontMasonrySkeleton count={16} expanded={!globalExpanded} columns={columns} />
                            )
                        }
                    >
                        {fonts.length > 0 ? (
                            <>
                                {layoutMode === 'list' ? (
                                    <div className={`${viewMode == "image" ? 'space-y-5' : ''} border-t border-foreground/10`}>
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
                                        <CatalogMasonryGrid
                                            items={masonryItems}
                                            columns={columns}
                                            windowWidth={width}
                                            windowHeight={height}
                                            embedded={embedded}
                                        />
                                    </div>
                                )}
                                {/* Invisible div that triggers intersection observer when user scrolls near the bottom */}
                                <div ref={bottomRef} className="h-1 w-full" />
                                {loadingMore && layoutMode === 'list' && (
                                    <FontSpecimenListSkeleton count={8} />
                                )}
                            </>
                        ) : (
                            <EmptyState
                                onReset={
                                    filters.query || (filters.categories && filters.categories.length > 0)
                                        ? () => handleFiltersChange({ ...filters, query: '', categories: [] })
                                        : undefined
                                }
                            />
                        )}
                    </SkeletonReveal>
                </div>
            </div>
        </div>
    );
}
