import { useLayoutEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

let lenis: Lenis | null = null;
const refs = new Set<symbol>();

export const useLenis = () => {
    useLayoutEffect(() => {
        if (
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }

        const symbol = Symbol();
        refs.add(symbol);

        if (!lenis) {
            lenis = new Lenis({
                autoRaf: true,
                lerp: 0.12,
                smoothWheel: true,
                syncTouch: false,
                allowNestedScroll: true,
                stopInertiaOnNavigate: true,
            });
        }

        return () => {
            refs.delete(symbol);
            if (refs.size === 0 && lenis) {
                lenis.destroy();
                lenis = null;
            }
        };
    }, []);

    return lenis;
};

export const getLenis = () => lenis;

export const stopLenis = () => {
    lenis?.stop();
};

export const startLenis = () => {
    lenis?.start();
};

export const syncLenisScroll = (y: number) => {
    const target = Math.max(0, y);
    if (lenis) {
        lenis.scrollTo(target, { immediate: true, force: true });
    } else if (typeof window !== 'undefined') {
        window.scrollTo(0, target);
    }
};
