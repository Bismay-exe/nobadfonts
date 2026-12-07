import { useState, useEffect } from 'react';

export type ViewMode = 'font' | 'image';
export type LayoutMode = 'masonry' | 'list';

export function useViewMode() {
    const [viewMode, setViewMode] = useState<ViewMode>(() => {
        const saved = localStorage.getItem('viewMode');
        return (saved === 'font' || saved === 'image') ? saved : 'font';
    });

    useEffect(() => {
        localStorage.setItem('viewMode', viewMode);
    }, [viewMode]);

    return [viewMode, setViewMode] as const;
}

export function useLayoutMode(defaultMode: LayoutMode = 'masonry') {
    const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => {
        const saved = localStorage.getItem('layoutMode');
        if (saved === 'grid' || saved === 'masonry') return 'masonry';
        if (saved === 'list') return 'list';
        return defaultMode;
    });

    useEffect(() => {
        localStorage.setItem('layoutMode', layoutMode === 'masonry' ? 'grid' : 'list');
    }, [layoutMode]);

    return [layoutMode, setLayoutMode] as const;
}

export function useExpandedMode(defaultExpanded = true) {
    const [expanded, setExpanded] = useState<boolean>(() => {
        const saved = localStorage.getItem('expanded');
        if (saved === 'true') return true;
        if (saved === 'false') return false;
        return defaultExpanded;
    });

    useEffect(() => {
        localStorage.setItem('expanded', String(expanded));
    }, [expanded]);

    return [expanded, setExpanded] as const;
}
