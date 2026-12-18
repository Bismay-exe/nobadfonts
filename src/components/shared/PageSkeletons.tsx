import { Skeleton } from '../ui/Skeleton';
import { getMasonryColumnCount, useWindowSize } from '../../hooks/useWindowSize';

const MASONRY_HEIGHTS = [
    'h-52',
    'h-68',
    'h-60',
    'h-76',
    'h-56',
    'h-64',
    'h-72',
    'h-54',
    'h-68',
    'h-60',
    'h-56',
    'h-74',
];

export function FontCardSkeleton({
    expanded = false,
    index = 0,
    cardStyle,
    className = '',
}: {
    expanded?: boolean;
    index?: number;
    cardStyle?: React.CSSProperties;
    className?: string;
}) {
    const heightClass = MASONRY_HEIGHTS[index % MASONRY_HEIGHTS.length];

    if (!expanded) {
        return (
            <div
                style={cardStyle}
                className={`rounded-4xl bg-card-background/70 border border-foreground/6 p-6 flex items-center justify-center skeleton-shimmer ${heightClass} ${className}`}
            />
        );
    }

    return (
        <div
            style={cardStyle}
            className={`rounded-4xl overflow-hidden space-y-2 ${className}`}
        >
            <div className={`rounded-4xl bg-card-background/70 border border-foreground/6 p-6 flex items-center justify-center skeleton-shimmer ${heightClass}`} />
            <div className="px-2 pb-4 pt-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                        <Skeleton rounded="full" className="h-6 w-2/3" />
                        <Skeleton rounded="full" className="h-3.5 w-1/3" />
                    </div>
                    <Skeleton rounded="2xl" className="h-8 w-20 shrink-0" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                    <Skeleton rounded="full" className="h-6 w-14" />
                    <Skeleton rounded="full" className="h-6 w-18" />
                    <Skeleton rounded="full" className="h-6 w-12" />
                </div>
            </div>
        </div>
    );
}

export function FontMasonrySkeleton({
    count = 12,
    expanded = false,
    columns,
    className = '',
    cardStyle,
}: {
    count?: number;
    expanded?: boolean;
    columns?: number;
    className?: string;
    cardStyle?: React.CSSProperties;
}) {
    const { width } = useWindowSize();
    const columnCount = columns ?? getMasonryColumnCount(width);

    return (
        <div
            style={{ columnCount, columnGap: '16px' }}
            className={`space-y-4 ${className}`}
            aria-busy="true"
            aria-label="Loading fonts"
        >
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="break-inside-avoid">
                    <FontCardSkeleton
                        expanded={expanded}
                        index={i}
                        cardStyle={cardStyle}
                    />
                </div>
            ))}
        </div>
    );
}

export function FontSpecimenListSkeleton({ count = 6 }: { count?: number }) {
    return (
        <div className="border-t border-foreground/10 divide-y divide-foreground/10" aria-busy="true" aria-label="Loading font specimens">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="px-4 sm:px-6 py-5 space-y-4">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Skeleton rounded="full" className="h-5 w-36" />
                            <Skeleton rounded="full" className="h-4 w-24 hidden sm:block" />
                        </div>
                        <div className="flex items-center gap-2">
                            <Skeleton rounded="full" className="h-9 w-16" />
                            <Skeleton rounded="lg" className="h-9 w-9" />
                            <Skeleton rounded="lg" className="h-9 w-20 hidden md:block" />
                        </div>
                    </div>
                    <Skeleton rounded="2xl" className="h-24 sm:h-28 w-full max-w-4xl" />
                </div>
            ))}
        </div>
    );
}

export function ProfilePageSkeleton() {
    return (
        <div className="relative z-10 w-full min-h-screen flex flex-col items-center justify-between px-6 pt-24 pb-10 md:pb-18 sm:px-10 lg:px-16" aria-busy="true" aria-label="Loading profile">
            <Skeleton rounded="full" className="h-8 w-56 mt-4" />
            <div className="w-full max-w-4xl mx-auto flex flex-col items-center text-center my-auto py-10">
                <Skeleton rounded="full" className="w-32 h-32 sm:w-36 sm:h-36" />
                <Skeleton rounded="full" className="mt-5 h-9 w-52" />
                <div className="flex flex-wrap items-center justify-center gap-6 mt-4">
                    <Skeleton rounded="full" className="h-4 w-24" />
                    <Skeleton rounded="full" className="h-4 w-20" />
                    <Skeleton rounded="full" className="h-4 w-28" />
                </div>
                <Skeleton rounded="full" className="mt-5 h-5 w-40" />
                <Skeleton rounded="full" className="mt-4 h-4 w-48" />
                <div className="flex items-center justify-center gap-6 mt-7">
                    <Skeleton rounded="full" className="h-12 w-32" />
                    <Skeleton rounded="xl" className="h-12 w-40" />
                </div>
                <div className="flex gap-2 mt-5">
                    <Skeleton rounded="full" className="h-11 w-32" />
                    <Skeleton rounded="full" className="h-11 w-12" />
                </div>
            </div>
        </div>
    );
}

export function UserProfileHeaderSkeleton({ showBack = false }: { showBack?: boolean }) {
    return (
        <div className="max-w-5xl mx-auto px-4 py-8" aria-busy="true">
            {showBack && <Skeleton rounded="full" className="h-5 w-32 mb-6" />}
            <div className="flex md:flex-row flex-col md:items-center gap-5">
                <Skeleton rounded="full" className="w-24 h-24 md:w-30 md:h-30 shrink-0" />
                <div className="flex-1 space-y-3">
                    <Skeleton rounded="full" className="h-7 w-52" />
                    <Skeleton rounded="full" className="h-4 w-40" />
                    <div className="flex gap-3 pt-1">
                        <Skeleton rounded="full" className="h-4 w-24" />
                        <Skeleton rounded="full" className="h-4 w-20" />
                    </div>
                </div>
            </div>
        </div>
    );
}

export function BoardsGridSkeleton({ count = 6 }: { count?: number }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading boards">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="h-72 rounded-4xl bg-card-background border border-foreground/8 p-6 flex flex-col justify-between overflow-hidden">
                    <div className="space-y-3">
                        <Skeleton rounded="full" className="h-6 w-2/3" />
                        <Skeleton rounded="full" className="h-4 w-1/3" />
                    </div>
                    <div className="flex justify-center gap-3 pt-6">
                        <Skeleton rounded="2xl" className="h-28 w-24 -rotate-6 translate-y-4" />
                        <Skeleton rounded="2xl" className="h-28 w-24" />
                        <Skeleton rounded="2xl" className="h-28 w-24 rotate-6 translate-y-4" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export function FontDetailsPageSkeleton() {
    return (
        <div className="min-h-screen bg-background text-foreground" aria-busy="true" aria-label="Loading font details">
            <div className="max-w-480 mx-auto pt-16 md:pt-24 px-4 md:px-8 space-y-8 md:space-y-12">
                {/* Hero title & actions */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-4">
                    <div className="space-y-3">
                        <Skeleton rounded="full" className="h-4 w-28" />
                        <Skeleton rounded="3xl" className="h-12 sm:h-16 w-64 sm:w-96" />
                        <Skeleton rounded="full" className="h-4 w-44" />
                    </div>
                    <div className="flex items-center gap-3">
                        <Skeleton rounded="full" className="h-11 w-11" />
                        <Skeleton rounded="full" className="h-11 w-11" />
                        <Skeleton rounded="full" className="h-11 w-36" />
                    </div>
                </div>

                {/* Gallery / Specimen Hero */}
                <Skeleton rounded="4xl" className="w-full h-[52vh] md:h-[60vh]" />

                {/* Tags */}
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <Skeleton key={i} rounded="full" className="h-8 w-20" />
                    ))}
                </div>

                {/* Variant list rows */}
                <div className="space-y-4 pt-6">
                    <Skeleton rounded="full" className="h-10 w-48 mx-auto mb-8" />
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="py-5 border-b border-foreground/10 space-y-4">
                            <div className="flex justify-between items-center">
                                <Skeleton rounded="full" className="h-6 w-24" />
                                <Skeleton rounded="full" className="h-8 w-28" />
                            </div>
                            <Skeleton rounded="2xl" className="h-16 w-full max-w-3xl" />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function BoardDetailPageSkeleton() {
    return (
        <div className="pt-24 min-h-screen bg-background" aria-busy="true" aria-label="Loading board">
            <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
                <div className="flex items-center gap-2">
                    <Skeleton rounded="full" className="w-5 h-5" />
                    <Skeleton rounded="full" className="h-4 w-28" />
                    <Skeleton rounded="full" className="h-4 w-24" />
                </div>
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="space-y-3">
                        <div className="flex items-center gap-3">
                            <Skeleton rounded="full" className="h-9 w-56" />
                            <Skeleton rounded="full" className="h-6 w-20" />
                        </div>
                        <Skeleton rounded="full" className="h-4 w-72 max-w-full" />
                    </div>
                    <div className="flex gap-2">
                        <Skeleton rounded="full" className="h-9 w-24" />
                        <Skeleton rounded="full" className="h-9 w-24" />
                    </div>
                </div>
            </div>
            <div className="px-4 py-6">
                <FontMasonrySkeleton count={8} />
            </div>
        </div>
    );
}

export function CuratedBoardDetailPageSkeleton() {
    return (
        <div className="min-h-screen pt-24 pb-28 bg-background" aria-busy="true" aria-label="Loading curated board">
            <div className="px-4 sm:px-6 lg:px-8 space-y-10">
                <div className="flex items-center justify-between gap-3">
                    <Skeleton rounded="full" className="h-5 w-36" />
                    <Skeleton rounded="full" className="h-9 w-24" />
                </div>
                <div className="space-y-4 max-w-3xl">
                    <Skeleton rounded="3xl" className="h-12 w-80 max-w-full" />
                    <Skeleton rounded="full" className="h-5 w-full max-w-xl" />
                    <Skeleton rounded="full" className="h-5 w-2/3 max-w-md" />
                </div>
                <FontSpecimenListSkeleton count={5} />
            </div>
        </div>
    );
}

export function MembersPageSkeleton() {
    return (
        <div className="pt-24 mx-auto" aria-busy="true" aria-label="Loading members">
            <div className="p-2 md:p-6 border-b border-border">
                <div className="px-4 py-12 md:py-20 flex items-end justify-center gap-6 md:gap-16 lg:gap-24">
                    <div className="flex flex-col items-center gap-3 scale-90">
                        <Skeleton rounded="full" className="w-24 h-24 md:w-32 md:h-32" />
                        <Skeleton rounded="full" className="h-5 w-28" />
                    </div>
                    <div className="flex flex-col items-center gap-3 -translate-y-8">
                        <Skeleton rounded="full" className="w-32 h-32 md:w-40 md:h-40" />
                        <Skeleton rounded="full" className="h-6 w-32" />
                    </div>
                    <div className="flex flex-col items-center gap-3 scale-90">
                        <Skeleton rounded="full" className="w-24 h-24 md:w-32 md:h-32" />
                        <Skeleton rounded="full" className="h-5 w-28" />
                    </div>
                </div>
            </div>
            <div className="divide-y divide-foreground/10">
                {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex items-center justify-between px-4 md:px-8 py-4">
                        <div className="flex items-center gap-4">
                            <Skeleton rounded="full" className="w-12 h-12" />
                            <div className="space-y-2">
                                <Skeleton rounded="full" className="h-5 w-36" />
                                <Skeleton rounded="full" className="h-3.5 w-24" />
                            </div>
                        </div>
                        <Skeleton rounded="full" className="h-8 w-20" />
                    </div>
                ))}
            </div>
        </div>
    );
}

export function MemberDetailsPageSkeleton() {
    return (
        <div className="pt-24 mx-auto" aria-busy="true" aria-label="Loading member profile">
            <div className="border-b border-border rounded-4xl px-4 md:px-8 pt-24 pb-8 flex flex-col md:flex-row items-center gap-8 relative">
                <Skeleton rounded="full" className="w-48 h-48 shrink-0" />
                <div className="space-y-3 flex-1 flex flex-col items-center md:items-start">
                    <Skeleton rounded="full" className="h-10 w-64" />
                    <div className="flex gap-3">
                        <Skeleton rounded="full" className="h-8 w-24" />
                        <Skeleton rounded="full" className="h-8 w-32" />
                    </div>
                    <div className="flex gap-3 pt-2">
                        <Skeleton rounded="full" className="h-9 w-9" />
                        <Skeleton rounded="full" className="h-9 w-9" />
                        <Skeleton rounded="full" className="h-9 w-9" />
                    </div>
                </div>
            </div>
            <div className="px-4 py-8">
                <FontMasonrySkeleton count={8} />
            </div>
        </div>
    );
}

export function AnalyticsSkeleton() {
    return (
        <div className="space-y-8" aria-busy="true" aria-label="Loading analytics">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                    <Skeleton key={i} rounded="4xl" className="h-36 w-full" />
                ))}
            </div>
            <div className="rounded-4xl border border-border/60 bg-card-background p-6 space-y-4">
                <Skeleton rounded="full" className="h-6 w-48" />
                {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} rounded="xl" className="h-12 w-full" />
                ))}
            </div>
        </div>
    );
}

export function RouteShellSkeleton() {
    return (
        <div className="w-screen h-screen flex items-center justify-center bg-background text-foreground" aria-busy="true" aria-label="Loading page">
            <svg
                className='overflow-visible hidden'
                width="120"
                height="120"
                viewBox="0 0 680 678"
                fill="currentColor"
                xmlns="http://www.w3.org/2000/svg"
            >
                <path d="M27.7539 678C27.7539 678 4.99807 663 0.500015 598C-3.99804 533 22 418 72.5 353.5C123 289 226.5 226 226.5 226C226.5 226 319.5 0 452.5 0C585.5 0 680 213.239 680 415.5C680 617.761 639.5 678 639.5 678H403C403 678 366.5 625 345 537C323.5 449 384.5 291 384.5 218.5C384.5 146 226.5 226 226.5 226C226.5 226 191 320.5 191 452C191 583.5 250 678 250 678H27.7539Z" />

                <path
                    className="origin-[113.5px_113px] animate-[spin_2s_linear_infinite]"
                    d="M30.508 20.5896C21.5794 14.4189 11.648 7.55723 0.503116 0.0105563C8.0698 11.1837 14.9155 21.091 21.0703 29.9942C49.3078 70.8509 63.4278 91.2869 63.4272 113.006C63.4278 134.69 49.3555 155.092 21.2122 195.813L21.0862 195.999C14.915 204.928 8.05273 214.86 0.506647 226.005C11.6816 218.44 21.5883 211.595 30.4915 205.439C71.3464 177.201 91.7824 163.081 113.501 163.081C135.187 163.079 155.588 177.152 196.309 205.297L196.497 205.42C205.425 211.592 215.356 218.456 226.5 226.002C218.935 214.827 212.09 204.92 205.935 196.016C177.698 155.16 163.576 134.726 163.576 113.006C163.576 91.3234 177.648 70.9203 205.792 30.199L205.918 30.0119C212.09 21.0839 218.952 11.1508 226.497 0.00820215C215.323 7.57253 205.417 14.4171 196.512 20.5731C155.657 48.8118 135.222 62.9323 113.502 62.9317C91.8183 62.9317 71.417 48.8582 30.6945 20.7161L30.508 20.5896Z"
                />
            </svg>
        </div>
    );
}
