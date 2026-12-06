import { memo, useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import VariableProximity from '../home/components/VariableProximity';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface EmptyStateProps {
    title?: string;
    description?: string;
    onReset?: () => void;
    actionLabel?: string;
}

const EmptyState = memo(({
    title = "Nothing in this typeface.",
    description,
    onReset,
    actionLabel,
}: EmptyStateProps) => {
    const navigate = useNavigate();
    const containerRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    useLayoutEffect(() => {
        const ctx = gsap.context(() => {
            const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

            tl.from('.hero-line', {
                y: 100,
                opacity: 0,
                duration: 1.2,
                stagger: 0.15,
                skewY: 2,
            }, '-=0.4');

            tl.from('.hero-content', {
                y: 20,
                opacity: 0,
                duration: 0.8,
            }, '-=0.8');
        }, containerRef);

        return () => ctx.revert();
    }, []);

    return (
        <div
            ref={containerRef}
            className="@container absolute z-40 h-[80vh] bg-background w-full inset-0 flex flex-col gap-4 items-center justify-center py-20 text-center">

            {/* Heading */}
            <h1
                ref={titleRef}
                className="text-[28cqw] md:text-[15cqw] uppercase font-abc-gravity leading-none"
                style={{ fontFamily: "'Abc Gravity Variable', sans-serif" }}
            >
                <div>
                    <span className="hero-line block whitespace-nowrap">
                        <VariableProximity
                            label="4"
                            className=""
                            fromFontVariationSettings="'wght' 100, 'wdth' 59"
                            toFontVariationSettings="'wght' 900, 'wdth' 150"
                            containerRef={containerRef}
                            radius={120}
                            falloff="gaussian"
                        />
                        <VariableProximity
                            label="0"
                            className=""
                            fromFontVariationSettings="'wght' 900, 'wdth' 150"
                            toFontVariationSettings="'wght' 100, 'wdth' 50"
                            containerRef={containerRef}
                            radius={120}
                            falloff="gaussian"
                        />
                        <VariableProximity
                            label="4"
                            className="italic"
                            fromFontVariationSettings="'wght' 200, 'wdth' 85"
                            toFontVariationSettings="'wght' 900, 'wdth' 150"
                            containerRef={containerRef}
                            radius={120}
                            falloff="gaussian"
                        />
                    </span>
                </div>
            </h1>

            <h3 className="text-2xl sm:text-4xl md:text-5xl font-inter font-bold text-foreground mb-2 leading-tight sm:leading-normal">
                {title}
            </h3>
            <p className="text-base sm:text-lg md:text-xl font-inter text-muted mx-auto max-w-md sm:max-w-xl leading-relaxed px-4 sm:px-0">
                {description ?? (
                    <>
                        We couldn’t find any fonts matching your search.
                        <br /> Try a different name or adjust your filters.
                    </>
                )}
            </p>

            <button
                type="button"
                onClick={async (e) => {
                    e.preventDefault();
                    await Haptics.impact({ style: ImpactStyle.Light });
                    if (onReset) {
                        onReset();
                    } else {
                        navigate(-1);
                    }
                }}
                aria-label={actionLabel || (onReset ? 'Clear search and filters' : 'Go back to previous page')}
                className={`group/arrow relative text-background flex justify-end items-center gap-0`}>
                <div
                    className={`bg-foreground rounded-r-none group-hover/arrow:rounded-r-lg group-hover/arrow:rounded-l-lg flex justify-center items-center gap-1 group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 w-15z pl-4 pr-1 group-hover/arrow:pr-4 rounded-l-3xl pointer-events-auto cursor-pointer`}
                >
                    Clear Search
                </div>
                <div
                    className={`bg-foreground flex justify-center items-center group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 group-hover/arrow:rounded-l-3xl group-hover/arrow:rounded-r-3xl w-8z pl-1 pr-4 group-hover/arrow:pl-3 group-hover/arrow:pr-3 rounded-l-none rounded-r-3xl pointer-events-auto cursor-pointer`}
                >
                    {/* <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 rotate-90 group-hover/arrow:rotate-135 transition-transform duration-300 ease-in-out"
                        viewBox="0 0 24 24">
                        <path fill="currentColor" d="M2 12c0 5.523 4.477 10 10 10s10-4.477 10-10S17.523 2 12 2v2a8 8 0 1 1-4.5 1.385V8h2V2h-6v2H6a9.99 9.99 0 0 0-4 8" />
                    </svg> */}
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 rotate-90 group-hover/arrow:rotate-180 transition-transform duration-300 ease-in-out"
                    viewBox="0 0 24 24">
                        <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 19L5 5.001M19 5L5 18.999" />
                    </svg>

                </div>
            </button>
        </div>
    );
});

export default EmptyState;
