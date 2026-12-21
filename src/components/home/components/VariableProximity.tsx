import {
    forwardRef,
    memo,
    useMemo,
    useRef,
    useEffect,
    type MutableRefObject,
    type CSSProperties,
    type HTMLAttributes
} from 'react';

interface VariableProximityProps extends HTMLAttributes<HTMLSpanElement> {
    label: string;
    fromFontVariationSettings: string;
    toFontVariationSettings: string;
    containerRef: MutableRefObject<HTMLElement | null>;
    radius?: number;
    falloff?: 'linear' | 'exponential' | 'gaussian';
    className?: string;
    onClick?: () => void;
    style?: CSSProperties;
}

const VariableProximity = forwardRef<HTMLSpanElement, VariableProximityProps>((props, ref) => {
    const {
        label,
        fromFontVariationSettings,
        toFontVariationSettings,
        containerRef,
        radius = 50,
        falloff = 'linear',
        className = '',
        onClick,
        style,
        ...restProps
    } = props;

    const currentFalloffRef = useRef<number[]>([]);
    const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
    const letterCentersRef = useRef<{ x: number; y: number }[]>([]);
    const centersDirtyRef = useRef(true);
    const interpolatedSettingsRef = useRef<string[]>([]);
    const pointerRef = useRef({ x: -9999, y: -9999, active: false });
    const rafIdRef = useRef<number | null>(null);

    const parsedSettings = useMemo(() => {
        const parseSettings = (settingsStr: string) =>
            new Map(
                settingsStr
                    .split(',')
                    .map(s => s.trim())
                    .filter(Boolean)
                    .map(s => {
                        const [name, value] = s.split(/\s+/);
                        return [name.replace(/['"]/g, ''), parseFloat(value)];
                    })
            );

        const fromSettings = parseSettings(fromFontVariationSettings);
        const toSettings = parseSettings(toFontVariationSettings);

        return Array.from(fromSettings.entries()).map(([axis, fromValue]) => ({
            axis,
            fromValue,
            toValue: toSettings.get(axis) ?? fromValue
        }));
    }, [fromFontVariationSettings, toFontVariationSettings]);

    useEffect(() => {
        centersDirtyRef.current = true;
    }, [label]);

    useEffect(() => {
        const radiusSq = radius * radius;
        const sigmaSq2 = 2 * (radius / 2) * (radius / 2);

        const measureCenters = () => {
            const container = containerRef?.current;
            if (!container) return;
            const containerRect = container.getBoundingClientRect();
            const centers: { x: number; y: number }[] = [];
            for (let i = 0; i < letterRefs.current.length; i++) {
                const el = letterRefs.current[i];
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                centers[i] = {
                    x: rect.left + rect.width * 0.5 - containerRect.left,
                    y: rect.top + rect.height * 0.5 - containerRect.top,
                };
            }
            letterCentersRef.current = centers;
            centersDirtyRef.current = false;
        };

        const tick = () => {
            rafIdRef.current = null;
            const container = containerRef?.current;
            if (!container) return;

            // Batch-read all resting letter centers once before any style mutations.
            if (centersDirtyRef.current) {
                measureCenters();
            }

            const ptr = pointerRef.current;
            const centers = letterCentersRef.current;
            let needsAnotherFrame = ptr.active;

            for (let i = 0; i < letterRefs.current.length; i++) {
                const letterRef = letterRefs.current[i];
                const center = centers[i];
                if (!letterRef || !center) continue;

                let targetFalloff = 0;
                if (ptr.active) {
                    const dx = ptr.x - center.x;
                    const dy = ptr.y - center.y;
                    const distSq = dx * dx + dy * dy;
                    if (distSq < radiusSq) {
                        const dist = Math.sqrt(distSq);
                        if (falloff === 'exponential') {
                            const norm = Math.max(1 - dist / radius, 0);
                            targetFalloff = norm * norm;
                        } else if (falloff === 'gaussian') {
                            targetFalloff = Math.exp(-distSq / sigmaSq2);
                        } else {
                            targetFalloff = Math.max(1 - dist / radius, 0);
                        }
                    }
                }

                let currentFalloff = currentFalloffRef.current[i] ?? 0;
                if (Math.abs(targetFalloff - currentFalloff) > 0.002) {
                    currentFalloff += (targetFalloff - currentFalloff) * 0.18;
                    needsAnotherFrame = true;
                } else {
                    currentFalloff = targetFalloff;
                }
                currentFalloffRef.current[i] = currentFalloff;

                if (currentFalloff === 0 && interpolatedSettingsRef.current[i] === fromFontVariationSettings) {
                    continue;
                }

                const newSettings = currentFalloff === 0
                    ? fromFontVariationSettings
                    : parsedSettings
                        .map(({ axis, fromValue, toValue }) => {
                            const val = Math.round((fromValue + (toValue - fromValue) * currentFalloff) * 10) / 10;
                            return `'${axis}' ${val}`;
                        })
                        .join(', ');

                if (interpolatedSettingsRef.current[i] !== newSettings) {
                    interpolatedSettingsRef.current[i] = newSettings;
                    letterRef.style.fontVariationSettings = newSettings;
                }
            }

            if (needsAnotherFrame) {
                rafIdRef.current = requestAnimationFrame(tick);
            }
        };

        const scheduleTick = () => {
            if (rafIdRef.current === null) {
                rafIdRef.current = requestAnimationFrame(tick);
            }
        };

        const updatePointer = (clientX: number, clientY: number) => {
            const container = containerRef?.current;
            if (!container) return;
            const rect = container.getBoundingClientRect();
            const inside =
                clientX >= rect.left - radius &&
                clientX <= rect.right + radius &&
                clientY >= rect.top - radius &&
                clientY <= rect.bottom + radius;
            pointerRef.current.active = inside;
            if (inside) {
                pointerRef.current.x = clientX - rect.left;
                pointerRef.current.y = clientY - rect.top;
                scheduleTick();
            } else if (rafIdRef.current === null) {
                // Allow active letters to settle cleanly back to resting state.
                const hasNonZero = currentFalloffRef.current.some(v => v > 0);
                if (hasNonZero) scheduleTick();
            }
        };

        const handleMouseMove = (ev: MouseEvent) => updatePointer(ev.clientX, ev.clientY);
        const handleMouseLeave = () => {
            pointerRef.current.active = false;
            if (currentFalloffRef.current.some(v => v > 0)) scheduleTick();
        };
        const handleTouchMove = (ev: TouchEvent) => {
            const touch = ev.touches[0];
            if (touch) updatePointer(touch.clientX, touch.clientY);
        };
        const handleTouchEnd = () => {
            pointerRef.current.active = false;
            if (currentFalloffRef.current.some(v => v > 0)) scheduleTick();
        };
        const markDirty = () => {
            centersDirtyRef.current = true;
        };

        const container = containerRef?.current;
        const ro = typeof ResizeObserver !== 'undefined' && container
            ? new ResizeObserver(markDirty)
            : null;
        if (ro && container) ro.observe(container);

        window.addEventListener('mousemove', handleMouseMove, { passive: true });
        document.addEventListener('mouseleave', handleMouseLeave);
        window.addEventListener('touchmove', handleTouchMove, { passive: true });
        window.addEventListener('touchend', handleTouchEnd, { passive: true });
        window.addEventListener('resize', markDirty, { passive: true });

        // Re-measure after fonts and intro animations settle.
        document.fonts?.ready?.then(markDirty).catch(() => {});
        const settleTimer = window.setTimeout(markDirty, 1400);

        return () => {
            window.clearTimeout(settleTimer);
            if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
            ro?.disconnect();
            window.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseleave', handleMouseLeave);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleTouchEnd);
            window.removeEventListener('resize', markDirty);
        };
    }, [containerRef, falloff, fromFontVariationSettings, parsedSettings, radius]);

    const words = label.split(' ');
    let letterIndex = 0;

    return (
        <span
            ref={ref}
            onClick={onClick}
            style={{
                display: 'inline',
                ...style
            }}
            className={className}
            {...restProps}
        >
            {words.map((word, wordIndex) => (
                <span key={wordIndex} className="inline-block whitespace-nowrap">
                    {word.split('').map(letter => {
                        const currentLetterIndex = letterIndex++;
                        return (
                            <span
                                key={currentLetterIndex}
                                ref={el => {
                                    letterRefs.current[currentLetterIndex] = el;
                                }}
                                style={{
                                    display: 'inline-block',
                                    fontVariationSettings: interpolatedSettingsRef.current[currentLetterIndex] ?? fromFontVariationSettings
                                }}
                                aria-hidden="true"
                            >
                                {letter}
                            </span>
                        );
                    })}
                    {wordIndex < words.length - 1 && <span className="inline-block">&nbsp;</span>}
                </span>
            ))}
            <span className="sr-only">{label}</span>
        </span>
    );
});

VariableProximity.displayName = 'VariableProximity';
export default memo(VariableProximity);
