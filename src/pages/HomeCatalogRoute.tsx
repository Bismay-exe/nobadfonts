"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SEO from '../components/shared/SEO';
import { getLenis, syncLenisScroll } from '../hooks/useLenis';
import Hero from '../components/home/Hero/1';
import FontsCatalog from './FontsCatalog';
import { usePageTransition } from '../components/transitions/PageTransition';

const HOME_SCHEMAS = [
    {
        '@type': 'WebSite',
        '@id': 'https://nobadfonts.in/#website',
        name: 'NoBadFonts',
        url: 'https://nobadfonts.in',
        description: 'A curated archive of free and open-source typography. Preview, test, and download high-quality fonts for modern interfaces.',
        potentialAction: {
            '@type': 'SearchAction',
            target: {
                '@type': 'EntryPoint',
                urlTemplate: 'https://nobadfonts.in/fonts?query={search_term_string}'
            },
            'query-input': 'required name=search_term_string'
        }
    },
    {
        '@type': 'Organization',
        '@id': 'https://nobadfonts.in/#organization',
        name: 'NoBadFonts',
        url: 'https://nobadfonts.in',
        logo: 'https://nobadfonts.in/logo/logo.png',
        sameAs: [
            'https://github.com',
            'https://twitter.com',
            'https://instagram.com'
        ]
    }
];

function createCubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
    const ax = 1 - 3 * x2 + 3 * x1;
    const bx = 3 * x2 - 6 * x1;
    const cx = 3 * x1;

    const ay = 1 - 3 * y2 + 3 * y1;
    const by = 3 * y2 - 6 * y1;
    const cy = 3 * y1;

    const sampleCurveX = (u: number) => ((ax * u + bx) * u + cx) * u;
    const sampleCurveY = (u: number) => ((ay * u + by) * u + cy) * u;
    const sampleCurveDerivativeX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

    return (t: number) => {
        if (t <= 0) return 0;
        if (t >= 1) return 1;

        let u = t;
        for (let i = 0; i < 6; i++) {
            const xErr = sampleCurveX(u) - t;
            if (Math.abs(xErr) < 1e-6) break;
            const dx = sampleCurveDerivativeX(u);
            if (Math.abs(dx) < 1e-6) break;
            u -= xErr / dx;
        }

        if (u < 0 || u > 1 || Number.isNaN(u)) {
            let low = 0;
            let high = 1;
            u = t;
            while (low < high) {
                const x = sampleCurveX(u);
                if (Math.abs(x - t) < 1e-6) break;
                if (t > x) low = u;
                else high = u;
                u = (low + high) * 0.5;
            }
        }

        return sampleCurveY(Math.min(1, Math.max(0, u)));
    };
}

// Fast takeoff that decelerates smoothly as /fonts reaches the top of the viewport.
const HERO_SEARCH_EASING = createCubicBezier(0.16, 1, 0.3, 1);

function HomeHeroSection({
    onHeroExited,
    onHeroSearch,
    sectionRef,
}: {
    onHeroExited: (overscroll: number) => void;
    onHeroSearch: (query: string) => void;
    sectionRef: React.RefObject<HTMLElement | null>;
}) {
    const exitedRef = useRef(false);

    useEffect(() => {
        const lenisInstance = getLenis();

        const checkHeroScroll = () => {
            if (exitedRef.current) return;
            const heroEl = sectionRef.current;
            if (!heroEl) return;

            const rect = heroEl.getBoundingClientRect();
            if (rect.bottom <= 0) {
                exitedRef.current = true;
                const overscroll = Math.max(0, -rect.bottom);
                onHeroExited(overscroll);
            }
        };

        window.addEventListener('scroll', checkHeroScroll, { passive: true });
        window.addEventListener('resize', checkHeroScroll, { passive: true });
        lenisInstance?.on('scroll', checkHeroScroll);

        return () => {
            window.removeEventListener('scroll', checkHeroScroll);
            window.removeEventListener('resize', checkHeroScroll);
            lenisInstance?.off('scroll', checkHeroScroll);
        };
    }, [onHeroExited, sectionRef]);

    return (
        <section ref={sectionRef} className="h-screen w-full overflow-hidden">
            <Hero onSearch={onHeroSearch} />
        </section>
    );
}

export default function HomeCatalogRoute() {
    const navigate = useNavigate();
    const location = useLocation();
    const { displayLocation } = usePageTransition();

    const [showHero, setShowHero] = useState(() => displayLocation.pathname === '/');
    const heroSectionRef = useRef<HTMLElement | null>(null);
    const pendingSilentScrollYRef = useRef<number | null>(null);
    const isSilentHandoffRef = useRef(false);
    const showHeroRef = useRef(showHero);
    const latestSearchRef = useRef(location.search);

    showHeroRef.current = showHero;
    latestSearchRef.current = location.search;

    useEffect(() => {
        if (displayLocation.pathname === '/') {
            isSilentHandoffRef.current = false;
            setShowHero(true);
        } else if (displayLocation.pathname === '/fonts' && !isSilentHandoffRef.current) {
            setShowHero(false);
        }
    }, [displayLocation.pathname]);

    useLayoutEffect(() => {
        if (!showHero && pendingSilentScrollYRef.current !== null) {
            const targetY = pendingSilentScrollYRef.current;
            pendingSilentScrollYRef.current = null;
            syncLenisScroll(targetY);
        }
    }, [showHero]);

    const handleHeroExited = useCallback((overscroll: number) => {
        if (!showHeroRef.current) return;
        showHeroRef.current = false;
        isSilentHandoffRef.current = true;
        pendingSilentScrollYRef.current = Math.max(0, overscroll);
        setShowHero(false);
        navigate(
            { pathname: '/fonts', search: latestSearchRef.current },
            {
                replace: true,
                state: {
                    silentTransition: true,
                    preserveScroll: true,
                },
            }
        );
    }, [navigate]);

    const handleHeroSearch = useCallback((query: string) => {
        const nextSearch = `?query=${encodeURIComponent(query)}`;
        latestSearchRef.current = nextSearch;

        // Filter the embedded catalog immediately on '/' before scrolling down to it.
        navigate(
            { pathname: '/', search: nextSearch },
            {
                replace: true,
                state: {
                    silentTransition: true,
                    preserveScroll: true,
                },
            }
        );

        const heroEl = heroSectionRef.current;
        if (!heroEl) {
            handleHeroExited(0);
            return;
        }

        const targetY = Math.ceil(heroEl.getBoundingClientRect().bottom + window.scrollY) + 1;
        const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        if (prefersReducedMotion) {
            handleHeroExited(0);
            return;
        }

        const lenisInstance = getLenis();
        if (lenisInstance) {
            lenisInstance.scrollTo(targetY, {
                duration: 1.05,
                easing: HERO_SEARCH_EASING,
                lock: true,
                force: true,
                onComplete: () => {
                    if (showHeroRef.current) {
                        handleHeroExited(0);
                    }
                },
            });
            return;
        }

        const startY = window.scrollY;
        const distance = targetY - startY;
        if (distance <= 0) {
            handleHeroExited(0);
            return;
        }

        const startTime = performance.now();
        const durationMs = 1050;
        const step = (now: number) => {
            if (!showHeroRef.current) return;
            const t = Math.min(1, (now - startTime) / durationMs);
            window.scrollTo(0, startY + distance * HERO_SEARCH_EASING(t));
            if (t < 1) {
                requestAnimationFrame(step);
            } else if (showHeroRef.current) {
                handleHeroExited(0);
            }
        };
        requestAnimationFrame(step);
    }, [navigate, handleHeroExited]);

    const dockVisible = !showHero && displayLocation.pathname === '/fonts';

    return (
        <div className="flex flex-col">
            {showHero && (
                <>
                    <SEO
                        title="NoBadFonts — Free Curated Typography for Modern Interfaces"
                        description="Browse, preview, and download 100% free and open-source fonts. Interactive glyph maps, live type testing, and zero-dependency ZIP packages."
                        url="/"
                        schema={HOME_SCHEMAS}
                    />
                    <HomeHeroSection
                        sectionRef={heroSectionRef}
                        onHeroExited={handleHeroExited}
                        onHeroSearch={handleHeroSearch}
                    />
                </>
            )}
            <FontsCatalog embedded={showHero} showDock={dockVisible} />
        </div>
    );
}
