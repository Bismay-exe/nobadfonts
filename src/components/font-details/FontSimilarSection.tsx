import { useCallback, useEffect, useState } from 'react';
import { Type, Image as ImageIcon } from 'lucide-react';
import FontCard from '../fonts/FontCard';
import { Skeleton, SkeletonReveal } from '../ui/Skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import type { Font } from '../../types/font';

interface FontSimilarSectionProps {
    similarFonts: Font[];
    loading?: boolean;
}

export default function FontSimilarSection({ similarFonts, loading = false }: FontSimilarSectionProps) {
    const { user } = useAuth();
    const [viewMode, setViewMode] = useState<'font' | 'image'>('font');
    const [expandedFontId, setExpandedFontId] = useState<string | null>(null);
    const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

    useEffect(() => {
        setExpandedFontId(null);
    }, [similarFonts]);

    useEffect(() => {
        if (!user || !similarFonts || similarFonts.length === 0) {
            setFavoriteIds(new Set());
            return;
        }

        let isMounted = true;
        const ids = similarFonts.map((f) => f.id);
        supabase
            .from('favorites')
            .select('font_id')
            .eq('user_id', user.id)
            .in('font_id', ids)
            .then(({ data, error }) => {
                if (!isMounted || error || !data) return;
                setFavoriteIds(new Set(data.map((row: { font_id: string }) => row.font_id)));
            });

        return () => {
            isMounted = false;
        };
    }, [user, similarFonts]);

    const handleFavoriteChange = useCallback((fontId: string, isFavorited: boolean) => {
        setFavoriteIds((prev) => {
            const next = new Set(prev);
            if (isFavorited) {
                next.add(fontId);
            } else {
                next.delete(fontId);
            }
            return next;
        });
    }, []);

    if (!loading && (!similarFonts || similarFonts.length === 0)) return null;

    return (
        <div className="space-y-8 pt-12 mt-12">
            <div className="flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center gap-4 py-4 sm:py-10">
                    <h2 className="text-4xl sm:text-6xl md:text-8xl font-inter-tight font-medium text-foreground">
                        You might also like
                    </h2>
                </div>

                <div className="flex items-center shrink-0">
                    <div className="flex items-center bg-foreground/5 backdrop-blur-md h-10 p-1 w-auto rounded-full border border-foreground/10">
                        <button
                            type="button"
                            onClick={() => setViewMode('font')}
                            aria-pressed={viewMode === 'font'}
                            aria-label="Font view"
                            className={`flex items-center justify-center h-8 w-8 rounded-full transition-all cursor-pointer ${viewMode === 'font'
                                ? 'bg-accent text-background shadow-[0_0_15px_rgba(255,144,232,0.3)]'
                                : 'text-muted hover:text-foreground'
                                }`}
                            title="Font View"
                        >
                            <Type size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('image')}
                            aria-pressed={viewMode === 'image'}
                            aria-label="Image view"
                            className={`flex items-center justify-center h-8 w-8 rounded-full transition-all cursor-pointer ${viewMode === 'image'
                                ? 'bg-accent text-background shadow-[0_0_15px_rgba(255,144,232,0.3)]'
                                : 'text-muted hover:text-foreground'
                                }`}
                            title="Image View"
                        >
                            <ImageIcon size={16} />
                        </button>
                    </div>
                </div>
            </div>

            <SkeletonReveal
                loading={loading}
                skeleton={
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="rounded-4xl bg-card-background/70 border border-foreground/6 p-5 space-y-4">
                                <Skeleton rounded="3xl" className="h-52 w-full" />
                                <Skeleton rounded="full" className="h-5 w-2/3" />
                            </div>
                        ))}
                    </div>
                }
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
                {similarFonts.map((f) => (
                    <FontCard
                        key={f.id}
                        font={f}
                        viewMode={viewMode}
                        isExpanded={expandedFontId === f.id}
                        onToggle={() =>
                            setExpandedFontId((prev) => (prev === f.id ? null : f.id))
                        }
                        isFavorited={user ? favoriteIds.has(f.id) : false}
                        onFavoriteChange={handleFavoriteChange}
                    />
                ))}
            </div>
            </SkeletonReveal>
        </div>
    );
}
