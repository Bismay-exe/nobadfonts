import { useLayoutEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import SEO from '../components/shared/SEO';
import VariableProximity from '../components/home/components/VariableProximity';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

export default function NotFound() {
    const containerRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    const navigate = useNavigate();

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
        <>
            <SEO
                title="404 — Glyph Not Found | NoBadFonts"
                description="The page or font specimen you are looking for does not exist on NoBadFonts. Explore our curated catalog of free and open-source fonts."
                noindex
            />
            <div
                ref={containerRef}
                className="@container min-h-screen text-foreground font-mono selection:bg-selection-bg selection:text-selection-text overflow-hidden flex flex-col"
            >
                <main className="flex-1 flex flex-col justify-center items-center relative py-14 mt-14 md:mt-18 mx-2 mb-0 md:mb-2">
                    <div className="relative z-10 text-center mx-auto w-full">
                        {/* Heading */}
                        <h1
                            ref={titleRef}
                            className="text-[15cqw] uppercase font-abc-gravity leading-[0.8]"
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
                            {/* <div>
                                <span className="hero-line block whitespace-nowrap">
                                    <VariableProximity
                                        label="Glyph"
                                        className="italic"
                                        fromFontVariationSettings="'wght' 100, 'wdth' 59"
                                        toFontVariationSettings="'wght' 900, 'wdth' 120"
                                        containerRef={containerRef}
                                        radius={120}
                                        falloff="gaussian"
                                    />
                                    {' '}
                                    <VariableProximity
                                        label="Off"
                                        className=""
                                        fromFontVariationSettings="'wght' 700, 'wdth' 115"
                                        toFontVariationSettings="'wght' 900, 'wdth' 50"
                                        containerRef={containerRef}
                                        radius={120}
                                        falloff="gaussian"
                                    />
                                    {' '}
                                    <VariableProximity
                                        label="Grid."
                                        className=""
                                        fromFontVariationSettings="'wght' 200, 'wdth' 85"
                                        toFontVariationSettings="'wght' 900, 'wdth' 150"
                                        containerRef={containerRef}
                                        radius={120}
                                        falloff="gaussian"
                                    />
                                </span>
                            </div> */}
                        </h1>

                        {/* Subtext & Actions */}
                        <div className="px-6 sm:px-8 md:px-26">
                            <div className="hero-content mt-8 md:mt-12 max-w-xl mx-auto flex flex-col items-center gap-8">
                                <p className="text-md md:text-xl text-muted leading-none font-medium font-inter">
                                    This page or specimen you are looking
                                    <br className="zmd:hidden" /> for doesn't exist.
                                </p>

                                <div className="flex font-inter gap-2 text-background">
                                    <button
                                        onClick={async (e) => {
                                            e.preventDefault();
                                            await Haptics.impact({ style: ImpactStyle.Light });
                                            navigate(-1);
                                        }}
                                        aria-label="Go back to previous page"
                                        className={`group/arrow relative flex justify-end items-center gap-0`}>
                                        <div
                                            className={`bg-foreground flex justify-center items-center group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 group-hover/arrow:rounded-r-3xl group-hover/arrow:rounded-l-3xl w-8z pr-1 pl-4 group-hover/arrow:pr-5 group-hover/arrow:pl-5 rounded-r-none rounded-l-3xl pointer-events-auto cursor-pointer`}
                                        >
                                            <svg className="h-3 w-3 group-hover/arrow:h-3.5 group-hover/arrow:w-3.5 group-hover/arrow: -rotate-135 transition-transform duration-300 ease-in-out"
                                            viewBox="0 0 70 70" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M0 65.5L49 16.5C49 16.5 40 17.5 30.5 16.5C21 15.5 13 10.5 13 10.5L15 4.5C15 4.5 27 11.5 43 10.5C59 9.5 65 0 65 0L70 4.5C70 4.5 60 14 59.5 28.5C59 43 65 54.5 65 54.5L60 57.5C60 57.5 56 49 54 40.5C52 32 53 20.5 53 20.5L4 69.5H3L0 66.5V65.5Z" fill="currentColor" />
                                            </svg>
                                        </div>
                                        <div
                                            className={`bg-foreground rounded-l-none group-hover/arrow:rounded-l-lg group-hover/arrow:rounded-r-lg flex justify-center items-center gap-1 group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 w-15z pl-1 pr-4 group-hover/arrow:pl-4 rounded-r-3xl pointer-events-auto cursor-pointer`}
                                        >
                                            Go back
                                        </div>
                                    </button>

                                    <Link
                                        to={`/fonts/`}
                                        aria-label="View all fonts"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                        }}
                                        className={`group/arrow relative flex justify-end items-center gap-0`}>
                                        <div
                                            className={`bg-foreground rounded-r-none group-hover/arrow:rounded-r-lg group-hover/arrow:rounded-l-lg flex justify-center items-center gap-1 group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 w-15z pl-4 pr-1 group-hover/arrow:pr-4 rounded-l-lg pointer-events-auto cursor-pointer`}
                                        >
                                            Browse fonts
                                        </div>
                                        <div
                                            className={`bg-foreground flex justify-center items-center group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 group-hover/arrow:rounded-l-3xl group-hover/arrow:rounded-r-3xl w-8z pl-1 pr-4 group-hover/arrow:pl-5 group-hover/arrow:pr-5 rounded-l-none rounded-r-lg pointer-events-auto cursor-pointer`}
                                        >
                                            <svg className="h-3 w-3 group-hover/arrow:h-3.5 group-hover/arrow:w-3.5 group-hover/arrow:rotate-45 transition-transform duration-300 ease-in-out" 
                                            // width="12" height="12"
                                            viewBox="0 0 70 70" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                <path d="M0 65.5L49 16.5C49 16.5 40 17.5 30.5 16.5C21 15.5 13 10.5 13 10.5L15 4.5C15 4.5 27 11.5 43 10.5C59 9.5 65 0 65 0L70 4.5C70 4.5 60 14 59.5 28.5C59 43 65 54.5 65 54.5L60 57.5C60 57.5 56 49 54 40.5C52 32 53 20.5 53 20.5L4 69.5H3L0 66.5V65.5Z" fill="currentColor" />
                                            </svg>
                                        </div>
                                    </Link>
                                    {/* <button className="flex bg-foreground text-background border-border border-2 rounded-xl px-4 py-2 cursor-pointer">
                                        Back to home
                                    </button> */}
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </>
    );
}
