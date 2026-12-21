'use client';

// import { useState } from "react";
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Link, useNavigate } from 'react-router-dom';
import VariableProximity from '../components/VariableProximity';
import CloudSky from '../components/CloudSky';

interface HeroProps {
    onSearch?: (query: string) => void;
}

const HeroSearchForm = ({ onSearch }: HeroProps) => {
    const [searchQuery, setSearchQuery] = useState("");
    const navigate = useNavigate();

    const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const query = searchQuery.trim();

        if (!query) return;

        if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }

        if (onSearch) {
            onSearch(query);
            return;
        }

        navigate(`/fonts?query=${encodeURIComponent(query)}`);
    };

    return (
        <form onSubmit={handleSearch} className="w-full max-w-md relative group szcale-75 md:scale-100 text-muted font-sans">
            <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Try 'Inter' or 'Geist'..."
                className="w-full h-14 pl-6 pr-14 bg-black/5 backdrop-blur-sm rounded-2xl focus:border-none! focus:ring-0! outline-none transition-all placeholder:text-white/50 text-white font-medium font-inter-tight"
            />

            <button
                type="submit"
                disabled={!searchQuery.trim()}
                aria-label="Search fonts"
                className="absolute right-2 top-2 h-10 w-10 bg-white text-black rounded-xl flex items-center justify-center group-focus-within:bg-whire transition-colors duration-300 ease-in-out disabled:opacity-70 disabled:cursor-not-allowed"
            >
                <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
            </button>
        </form>
    );
};

const Hero = ({ onSearch }: HeroProps = {}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);

    useLayoutEffect(() => {
        const ctx = gsap.context(() => {
            const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

            // 2. Main Title Stagger (Lines)
            tl.from('.hero-line', {
                y: 100,
                opacity: 0,
                duration: 1.2,
                stagger: 0.15,
                skewY: 2,
            }, '-=0.4');

            // 3. Subtext & Search Bar
            tl.from('.hero-content', {
                y: 20,
                opacity: 0,
                duration: 0.8,
            }, '-=0.8');



        }, containerRef);

        return () => ctx.revert();
    }, []);

    return (
        <div ref={containerRef} className="@container zmax-w-480 h-full text-foreground font-mono selection:bg-selection-bg selection:text-selection-text overflow-hidden flex flex-col">

            {/* Main Content */}
            <main className="flex-1 flex flex-col justify-center items-center relative py-14 bg-blackz mt-14 md:mt-18 mx-2 mb-2"
            >
                <div className='absolute w-full h-full rounded-4xl overflow-hidden zbg-[#0000FF]'>
                    {/* <img src="/noise/noisy-background.jpg" alt="" className='h-full w-full object-cover opacity-20 mix-blend-overlay pointer-events-none' /> */}
                    <CloudSky />
                    {/* <div
                        style={{ backgroundImage: "url('/noise/noise2.jpg')" }}
                        className="absolute inset-0 bg-contain bg-top opacity-20 mix-blend-overlay pointer-events-none"
                    /> */}
                    <div className="absolute inset-0 w-full h-full bg-black/20"></div>
                    {/* <SkyGradient /> */}
                    {/* <HalftoneBloom /> */}
                    {/* <div className="absolute inset-0 w-full h-full bg-linear-to-b from-transparent zvia-background/50 to-background" /> */}
                    {/* <img src="/gradients/sky.jpg" alt=""
                        className='h-full w-full object-cover opacity-75' /> */}
                </div>

                <div className="relative z-10 text-center mx-auto w-full h-full flex flex-col justify-between sm:justify-center">
                    <div></div>

                    {/* Heading */}
                    <h1 ref={titleRef} className="text-[10cqw] uppercase font-abc-gravity leading-[0.8] text-white" style={{ fontFamily: "'Abc Gravity Variable', sans-serif" }}>
                        <div>
                            <span className="hero-line block whitespace-nowrap cursor-text">
                                <VariableProximity
                                    label="No"
                                    className="text-[10cqw]"
                                    fromFontVariationSettings="'wght' 100, 'wdth' 59"
                                    toFontVariationSettings="'wght' 900, 'wdth' 150"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                                {' '}
                                <VariableProximity
                                    label="bad"
                                    className=""
                                    fromFontVariationSettings="'wght' 900, 'wdth' 150"
                                    toFontVariationSettings="'wght' 100, 'wdth' 50"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                                {' '}
                                <VariableProximity
                                    label="fonts"
                                    className="italic"
                                    fromFontVariationSettings="'wght' 200, 'wdth' 85"
                                    toFontVariationSettings="'wght' 900, 'wdth' 150"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                            </span>
                        </div>
                        <div>
                            <span className="hero-line block whitespace-nowrap cursor-text">
                                <VariableProximity
                                    label="Only"
                                    className="italic"
                                    fromFontVariationSettings="'wght' 100, 'wdth' 59"
                                    toFontVariationSettings="'wght' 900, 'wdth' 120"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                                {' '}
                                <VariableProximity
                                    label="good"
                                    className="tracking-tightz"
                                    fromFontVariationSettings="'wght' 700, 'wdth' 115"
                                    toFontVariationSettings="'wght' 900, 'wdth' 50"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                                {' '}
                                <VariableProximity
                                    label="Type."
                                    className=""
                                    fromFontVariationSettings="'wght' 200, 'wdth' 85"
                                    toFontVariationSettings="'wght' 900, 'wdth' 150"
                                    containerRef={containerRef}
                                    radius={120}
                                    falloff="gaussian"
                                />
                            </span>
                        </div>
                    </h1>

                    {/* Subtext & Actions */}
                    <div className="px-6 sm:px-8 md:px-26 hero-content mt-8 md:mt-12 max-w-3xl mx-auto flex flex-col items-center gap-8">
                        <p className="text-md md:text-2xl text-white/70 leading-none font-inter font-medium cursor-text">
                            A curated directory of open-source typefaces that actually look good.
                            <br className='md:hidden' />{" "}No clutter, just type.
                        </p>
                    </div>

                    {/* Search Bar / CTA */}
                    <div className="px-6 sm:px-8 md:px-26 hero-content mt-8 md:mt-12 max-w-2xl mx-auto flex flex-col items-center gap-8">
                        <HeroSearchForm onSearch={onSearch} />
                    </div>

                    {/* <div className="flex gap-4 text-sm text-muted font-inter font-bold">
                                <span className='text-muted/50'>Popular:</span>
                                <Link to={`/fonts?query=thunder`} className="cursor-pointer hover:text-foreground transition-all duration-300 ease-in-out">Thunder</Link>
                                <Link to={`/fonts?query=offbit`} className="cursor-pointer hover:text-foreground transition-all duration-300 ease-in-out">Offbit</Link>
                                <Link to={`/fonts?query=pilowlava`} className="cursor-pointer hover:text-foreground transition-all duration-300 ease-in-out">Pilowlava</Link>
                            </div> */}

                    <div className="hidden px-6 sm:px-8 md:px-26 hero-content mt-8 md:mt-12 max-w-2xl mx-auto zflex flex-col items-center gap-8">
                        <div className="flex font-inter gap-2 text-background">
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

                            <Link
                                to={`/pairing/`}
                                aria-label="View all fonts"
                                onClick={(e) => {
                                    e.stopPropagation();
                                }}
                                className={`group/arrow relative flex justify-end items-center gap-0`}>
                                <div
                                    className={`bg-foreground rounded-r-none group-hover/arrow:rounded-r-lg group-hover/arrow:rounded-l-lg flex justify-center items-center gap-1 group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 w-15z pl-4 pr-1 group-hover/arrow:pr-4 rounded-l-3xl pointer-events-auto cursor-pointer`}
                                >
                                    Generate fonts Pairings
                                </div>
                                <div
                                    className={`bg-foreground flex justify-center items-center group-hover/arrow:text-background transition-all duration-300 ease-in-out h-10 group-hover/arrow:rounded-l-3xl group-hover/arrow:rounded-r-3xl w-8z pl-1 pr-4 group-hover/arrow:pl-5 group-hover/arrow:pr-5 rounded-l-none rounded-r-3xl pointer-events-auto cursor-pointer`}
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

            </main>
        </div>
    );
};

export default Hero;