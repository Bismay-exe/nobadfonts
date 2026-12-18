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

function HomeHeroSection({ onHeroExited }: { onHeroExited: (overscroll: number, dockVisible: boolean) => void }) {
    const heroRef = useRef<HTMLElement | null>(null);
    const exitedRef = useRef(false);

    useEffect(() => {
        const lenisInstance = getLenis();

        const checkHeroScroll = () => {
            if (exitedRef.current) return;
            const heroEl = heroRef.current;
            if (!heroEl) return;

            const rect = heroEl.getBoundingClientRect();
            const dockVisible = rect.bottom < window.innerHeight * 0.75;

            if (rect.bottom <= 0) {
                exitedRef.current = true;
                const overscroll = Math.max(0, -rect.bottom);
                onHeroExited(overscroll, true);
                return;
            }

            onHeroExited(-1, dockVisible);
        };

        window.addEventListener('scroll', checkHeroScroll, { passive: true });
        window.addEventListener('resize', checkHeroScroll, { passive: true });
        lenisInstance?.on('scroll', checkHeroScroll);

        return () => {
            window.removeEventListener('scroll', checkHeroScroll);
            window.removeEventListener('resize', checkHeroScroll);
            lenisInstance?.off('scroll', checkHeroScroll);
        };
    }, [onHeroExited]);

    return (
        <section ref={heroRef} className="h-screen w-full overflow-hidden">
            <Hero />
        </section>
    );
}

export default function HomeCatalogRoute() {
    const navigate = useNavigate();
    const location = useLocation();
    const { displayLocation } = usePageTransition();

    const [showHero, setShowHero] = useState(() => displayLocation.pathname === '/');
    const [showCatalogDock, setShowCatalogDock] = useState(() => displayLocation.pathname !== '/');
    const pendingSilentScrollYRef = useRef<number | null>(null);
    const isSilentHandoffRef = useRef(false);

    useEffect(() => {
        if (displayLocation.pathname === '/') {
            isSilentHandoffRef.current = false;
            setShowHero(true);
            setShowCatalogDock(false);
        } else if (displayLocation.pathname === '/fonts' && !isSilentHandoffRef.current) {
            setShowHero(false);
            setShowCatalogDock(true);
        }
    }, [displayLocation.pathname]);

    useLayoutEffect(() => {
        if (!showHero && pendingSilentScrollYRef.current !== null) {
            const targetY = pendingSilentScrollYRef.current;
            pendingSilentScrollYRef.current = null;
            syncLenisScroll(targetY);
        }
    }, [showHero]);

    const handleHeroExited = useCallback((overscroll: number, dockVisible: boolean) => {
        setShowCatalogDock((prev) => (prev === dockVisible ? prev : dockVisible));
        if (overscroll < 0) return;

        isSilentHandoffRef.current = true;
        pendingSilentScrollYRef.current = overscroll;
        setShowHero(false);
        navigate(
            { pathname: '/fonts', search: location.search },
            {
                replace: true,
                state: {
                    silentTransition: true,
                    preserveScroll: true,
                },
            }
        );
    }, [navigate, location.search]);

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
                    <HomeHeroSection onHeroExited={handleHeroExited} />
                </>
            )}
            <FontsCatalog embedded={showHero} showDock={!showHero || showCatalogDock} />
        </div>
    );
}
