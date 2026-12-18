import { useState, useEffect } from 'react';

export function useWindowSize() {
    const [windowSize, setWindowSize] = useState({
        width: typeof window !== 'undefined' ? window.innerWidth : 0,
        height: typeof window !== 'undefined' ? window.innerHeight : 0,
    });

    useEffect(() => {
        let timeoutId: ReturnType<typeof setTimeout>;
        
        function handleResize() {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                setWindowSize({
                    width: window.innerWidth,
                    height: window.innerHeight,
                });
            }, 150);
        }

        window.addEventListener('resize', handleResize);
        handleResize();

        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return windowSize;
}

export function getMasonryColumnCount(width: number): number {
    return width > 3000 ? 7
        : width > 2560 ? 6
            : width > 1920 ? 5
                : width > 1440 ? 4
                    : width > 1024 ? 3
                        : width > 768 ? 2
                            : width > 480 ? 2
                                : 1;
}
