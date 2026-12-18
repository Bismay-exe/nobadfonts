import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Toast } from "@capacitor/toast";
import Like from "../ui/LikeEffect";
import SaveToBoardModal from "../boards/SaveToBoardModal";
import { Skeleton } from "../ui/Skeleton";
import { useAuth } from "../../contexts/AuthContext";
import { useBag } from "../../contexts/BagContext";
import { supabase } from "../../lib/supabase";
import type { Font } from "../../types/font";

interface FontSpecimenProps {
    font: Font;
    viewMode?: "font" | "image";
    customText?: string;
    hideLike?: boolean;
    isFavorited?: boolean;
    onFavoriteChange?: (fontId: string, isFavorited: boolean) => void;
    onClick?: (font: Font) => void;
    disableLink?: boolean;
    headerExtra?: React.ReactNode;
    footerExtra?: React.ReactNode;
}

const loadedSpecimenFontsCache = new Set<string>();

interface SpecimenInkMetrics {
    lineHeight: number;
    paddingTopEm: number;
    paddingBottomEm: number;
}

const specimenMeasurementCanvas =
    typeof document !== "undefined" ? document.createElement("canvas") : null;
const specimenMetricsCache = new Map<string, SpecimenInkMetrics>();

function measureSpecimenInkMetrics(
    fontId: string,
    text: string
): SpecimenInkMetrics | null {
    if (!specimenMeasurementCanvas || !text.trim()) return null;

    const cacheKey = `${fontId}:${text}`;
    const cached = specimenMetricsCache.get(cacheKey);
    if (cached) return cached;

    const ctx = specimenMeasurementCanvas.getContext("2d");
    if (!ctx) return null;

    const PROBE_SIZE = 100;
    const BASE_LINE_HEIGHT = 1.15;
    ctx.font = `${PROBE_SIZE}px 'font-${fontId}', sans-serif`;
    ctx.textBaseline = "alphabetic";

    const metrics = ctx.measureText(text);
    const actualAscent = metrics.actualBoundingBoxAscent;
    const actualDescent = metrics.actualBoundingBoxDescent;

    if (
        !Number.isFinite(actualAscent) ||
        !Number.isFinite(actualDescent) ||
        actualAscent + actualDescent <= 0
    ) {
        return null;
    }

    const fontAscent =
        typeof metrics.fontBoundingBoxAscent === "number" &&
        Number.isFinite(metrics.fontBoundingBoxAscent) &&
        metrics.fontBoundingBoxAscent > 0
            ? metrics.fontBoundingBoxAscent
            : PROBE_SIZE * 0.8;
    const fontDescent =
        typeof metrics.fontBoundingBoxDescent === "number" &&
        Number.isFinite(metrics.fontBoundingBoxDescent) &&
        metrics.fontBoundingBoxDescent >= 0
            ? metrics.fontBoundingBoxDescent
            : PROBE_SIZE * 0.2;

    const actualAscentEm = actualAscent / PROBE_SIZE;
    const actualDescentEm = actualDescent / PROBE_SIZE;
    const fontAscentEm = fontAscent / PROBE_SIZE;
    const fontDescentEm = fontDescent / PROBE_SIZE;

    const lineHeight = Math.max(
        BASE_LINE_HEIGHT,
        Number(((actualAscentEm + actualDescentEm) * 1.06).toFixed(3))
    );

    const halfLeadingEm = (lineHeight - (fontAscentEm + fontDescentEm)) / 2;
    const lineBoxTopEm = fontAscentEm + halfLeadingEm;
    const lineBoxBottomEm = fontDescentEm + halfLeadingEm;

    const topOverflowEm = Math.max(0, actualAscentEm - lineBoxTopEm);
    const bottomOverflowEm = Math.max(0, actualDescentEm - lineBoxBottomEm);

    const result: SpecimenInkMetrics = {
        lineHeight,
        paddingTopEm:
            topOverflowEm > 0 ? Number((topOverflowEm + 0.06).toFixed(3)) : 0,
        paddingBottomEm:
            bottomOverflowEm > 0
                ? Number((bottomOverflowEm + 0.06).toFixed(3))
                : 0,
    };

    specimenMetricsCache.set(cacheKey, result);
    return result;
}

function FontSpecimen({
    font,
    viewMode = "font",
    customText,
    hideLike = false,
    isFavorited: propIsFavorited,
    onFavoriteChange,
    onClick,
    disableLink = false,
    headerExtra,
    footerExtra,
}: FontSpecimenProps) {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { addToBag, isInBag } = useBag();

    const [isFontLoaded, setIsFontLoaded] = useState(() =>
        font ? loadedSpecimenFontsCache.has(font.id) : false
    );
    const [hasFontFailed, setHasFontFailed] = useState(false);
    const [localIsFavorited, setLocalIsFavorited] = useState(
        () => propIsFavorited ?? false
    );
    const [favoritesCount, setFavoritesCount] = useState(
        font?.favorites_count || 0
    );
    const [boardModalOpen, setBoardModalOpen] = useState(false);
    const imageStripRef = useRef<HTMLAnchorElement | null>(null);
    const [isDraggingStrip, setIsDraggingStrip] = useState(false);
    const dragScrollRef = useRef<{
        active: boolean;
        startX: number;
        startScrollLeft: number;
        moved: boolean;
    }>({
        active: false,
        startX: 0,
        startScrollLeft: 0,
        moved: false,
    });
    const didDragRef = useRef(false);

    const fontIsInBag = isInBag(font?.id);
    const isFavorited =
        propIsFavorited !== undefined ? propIsFavorited : localIsFavorited;

    useEffect(() => {
        if (propIsFavorited !== undefined) {
            setLocalIsFavorited(propIsFavorited);
        }
    }, [propIsFavorited]);

    useEffect(() => {
        if (propIsFavorited !== undefined || !user || !font) return;
        let isMounted = true;
        const checkFavorite = async () => {
            const { data } = await supabase
                .from("favorites")
                .select("id")
                .eq("font_id", font.id)
                .eq("user_id", user.id)
                .maybeSingle();
            if (data && isMounted) setLocalIsFavorited(true);
        };
        checkFavorite();
        return () => {
            isMounted = false;
        };
    }, [user, font, propIsFavorited]);

    useEffect(() => {
        setFavoritesCount(font?.favorites_count || 0);
    }, [font?.favorites_count]);

    const fontSource = useMemo(() => {
        if (!font) return null;
        if (
            font.og_image_variant_id &&
            font.font_variants &&
            font.font_variants.length > 0
        ) {
            const selectedVariant = font.font_variants.find(
                (v) => v.id === font.og_image_variant_id
            );
            if (selectedVariant) {
                if (selectedVariant.woff2_url)
                    return { url: selectedVariant.woff2_url, format: "woff2" };
                if (selectedVariant.woff_url)
                    return { url: selectedVariant.woff_url, format: "woff" };
                if (selectedVariant.ttf_url)
                    return { url: selectedVariant.ttf_url, format: "truetype" };
                if (selectedVariant.otf_url)
                    return { url: selectedVariant.otf_url, format: "opentype" };
            }
        }
        if (font.font_variants && font.font_variants.length > 0) {
            const regular = font.font_variants.find(
                (v) => v.variant_name === "Regular"
            );
            if (regular) {
                if (regular.woff2_url)
                    return { url: regular.woff2_url, format: "woff2" };
                if (regular.woff_url)
                    return { url: regular.woff_url, format: "woff" };
                if (regular.ttf_url)
                    return { url: regular.ttf_url, format: "truetype" };
                if (regular.otf_url)
                    return { url: regular.otf_url, format: "opentype" };
            }
        }
        if (font.woff2_url) return { url: font.woff2_url, format: "woff2" };
        if (font.woff_url) return { url: font.woff_url, format: "woff" };
        if (font.ttf_url) return { url: font.ttf_url, format: "truetype" };
        if (font.otf_url) return { url: font.otf_url, format: "opentype" };
        if (font.font_variants && font.font_variants.length > 0) {
            const anyVariant = font.font_variants[0];
            if (anyVariant.woff2_url)
                return { url: anyVariant.woff2_url, format: "woff2" };
            if (anyVariant.woff_url)
                return { url: anyVariant.woff_url, format: "woff" };
            if (anyVariant.ttf_url)
                return { url: anyVariant.ttf_url, format: "truetype" };
            if (anyVariant.otf_url)
                return { url: anyVariant.otf_url, format: "opentype" };
        }
        return null;
    }, [font]);

    useEffect(() => {
        if (!font) return;
        setHasFontFailed(false);
        if (!fontSource) {
            setHasFontFailed(true);
            return;
        }
        if (loadedSpecimenFontsCache.has(font.id)) {
            setIsFontLoaded(true);
            return;
        }

        let isMounted = true;
        const { url, format } = fontSource;
        const fontFamily = `font-${font.id}`;
        const source = `url(${url}) format('${format}')`;
        const fontFace = new FontFace(fontFamily, source);

        fontFace
            .load()
            .then((loadedFace) => {
                if (!isMounted) return;
                document.fonts.add(loadedFace);
                loadedSpecimenFontsCache.add(font.id);
                setIsFontLoaded(true);
            })
            .catch((err) => {
                if (!isMounted) return;
                console.error(`Failed to load font ${font.name}:`, err);
                setHasFontFailed(true);
            });

        return () => {
            isMounted = false;
        };
    }, [font, fontSource]);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            const drag = dragScrollRef.current;
            const el = imageStripRef.current;
            if (!drag.active || !el) return;

            const deltaX = e.clientX - drag.startX;
            if (!drag.moved && Math.abs(deltaX) >= 5) {
                drag.moved = true;
                didDragRef.current = true;
                setIsDraggingStrip(true);
            }
            if (drag.moved) {
                el.scrollLeft = drag.startScrollLeft - deltaX;
            }
        };

        const handleMouseUp = () => {
            if (!dragScrollRef.current.active) return;
            dragScrollRef.current.active = false;
            setIsDraggingStrip(false);
        };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);
        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, []);

    const specimenImages =
        font?.gallery_images && font.gallery_images.length > 0
            ? font.gallery_images
            : font?.preview_image_url
                ? [font.preview_image_url]
                : [];

    const showImages = viewMode === "image" && specimenImages.length > 0;
    const displayText = customText?.trim() || font?.name || "";

    const specimenInkMetrics = useMemo(() => {
        if (!font || !isFontLoaded || showImages) return null;
        return measureSpecimenInkMetrics(font.id, displayText);
    }, [font, isFontLoaded, showImages, displayText]);

    if (!font) return null;

    const creatorName =
        (font as { taxonomy?: { creator?: { foundry?: string; publisher?: string } } })
            .taxonomy?.creator?.foundry ||
        (font as { taxonomy?: { creator?: { foundry?: string; publisher?: string } } })
            .taxonomy?.creator?.publisher ||
        font.designer ||
        "Unknown";

    const fontHref = `/fonts/${font.slug || font.id}`;

    const toggleFavorite = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!user) {
            navigate("/auth");
            return;
        }

        const newStatus = !isFavorited;
        setLocalIsFavorited(newStatus);
        onFavoriteChange?.(font.id, newStatus);

        await Haptics.impact({ style: ImpactStyle.Medium });

        if (newStatus) {
            setFavoritesCount((prev) => prev + 1);
        } else {
            setFavoritesCount((prev) => Math.max(0, prev - 1));
        }

        try {
            if (newStatus) {
                const { error } = await supabase
                    .from("favorites")
                    .insert({ font_id: font.id, user_id: user.id });
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from("favorites")
                    .delete()
                    .eq("font_id", font.id)
                    .eq("user_id", user.id);
                if (error) throw error;
            }
        } catch (error) {
            console.error("Error updating favorite:", error);
            setLocalIsFavorited(!newStatus);
            onFavoriteChange?.(font.id, !newStatus);
            setFavoritesCount((prev) => (newStatus ? prev - 1 : prev + 1));
            await Toast.show({
                text: "Failed to update favorites",
                duration: "short",
            });
        }
    };

    const handleSpecimenNavigate = (e: React.MouseEvent) => {
        if (disableLink && onClick) {
            e.preventDefault();
            onClick(font);
        }
    };

    const handleImageStripMouseDown = (
        e: React.MouseEvent<HTMLAnchorElement>
    ) => {
        if (e.button !== 0 || !imageStripRef.current) return;
        didDragRef.current = false;
        dragScrollRef.current = {
            active: true,
            startX: e.clientX,
            startScrollLeft: imageStripRef.current.scrollLeft,
            moved: false,
        };
    };

    const handleImageStripClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (didDragRef.current) {
            e.preventDefault();
            didDragRef.current = false;
            return;
        }
        handleSpecimenNavigate(e);
    };

    return (
        <>
            <article className="w-full overflow-hidden border-b border-foreground/10 bg-background font-inter">
                {/* Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
                    <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                        <Link
                            to={fontHref}
                            onClick={handleSpecimenNavigate}
                            className="text-sm sm:text-base font-bold tracking-tight text-foreground hover:underline underline-offset-4 truncate"
                        >
                            {font.name}
                        </Link>
                        <span className="hidden md:block text-xs sm:text-sm text-muted truncate">
                            by{" "}
                            <Link
                                to={`/designers/${encodeURIComponent(creatorName)}`}
                                className="hover:text-foreground hover:underline underline-offset-4 transition-colors"
                            >
                                {creatorName}
                            </Link>
                        </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {headerExtra}

                        {/* Likes */}
                        {!hideLike && (
                            <div
                                className={`group/like flex items-center justify-center rounded-full transition-all duration-300 ease-in-out ${isFavorited
                                    ? "text-foreground bg-pink-500/15"
                                    : "text-foreground bg-foreground/6 hover:bg-foreground/10"
                                    }`}
                            >
                                <Like
                                    liked={isFavorited}
                                    count={favoritesCount}
                                    onClick={toggleFavorite}
                                    color="Pink"
                                    size={18}
                                    aria-label={
                                        isFavorited
                                            ? `Remove ${font.name} from favorites`
                                            : `Add ${font.name} to favorites`
                                    }
                                    className="flex justify-center items-center gap-1.5 h-9 px-3 pointer-events-auto cursor-pointer font-medium text-sm"
                                />
                                <span className="max-w-0 group-hover/like:pr-3 overflow-hidden font-medium text-sm whitespace-nowrap opacity-0 ml-0 group-hover/like:max-w-24 group-hover/like:opacity-100 group-hover/like:-ml-1 transition-all duration-300 ease-out">
                                    Likes
                                </span>
                            </div>
                        )}

                        {/* Save to Board */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!user) {
                                    navigate("/auth");
                                    return;
                                }
                                setBoardModalOpen(true);
                            }}
                            aria-label={`Save ${font.name} to a board`}
                            title="Save to board"
                            className="group/save flex items-center justify-center h-9 px-2.5 rounded-lg overflow-hidden cursor-pointer transition-all duration-300 ease-out bg-foreground/8 hover:bg-foreground/12 text-foreground max-w-9 hover:max-w-36"
                        >
                            <svg
                                className="flex h-9 w-4 shrink-0 items-center justify-center"
                                xmlns="http://www.w3.org/2000/svg"
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                            >
                                <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
                                    <path d="M21 16.0909V11.0975C21 6.80891 21 4.6646 19.682 3.3323C18.364 2 16.2426 2 12 2C7.75736 2 5.63604 2 4.31802 3.3323C3 4.6646 3 6.80891 3 11.0975V16.0909C3 19.1875 3 20.7358 3.73411 21.4123C4.08421 21.735 4.52615 21.9377 4.99692 21.9915C5.98402 22.1045 7.13673 21.0849 9.44216 19.0458C10.4612 18.1445 10.9708 17.6938 11.5603 17.5751C11.8506 17.5166 12.1494 17.5166 12.4397 17.5751C13.0292 17.6938 13.5388 18.1445 14.5578 19.0458C16.8633 21.0849 18.016 22.1045 19.0031 21.9915C19.4739 21.9377 19.9158 21.735 20.2659 21.4123C21 20.7358 21 19.1875 21 16.0909Z" />
                                </g>
                            </svg>
                            <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 ml-0 group-hover/save:max-w-28 group-hover/save:opacity-100 group-hover/save:ml-2 transition-all duration-300 ease-out text-xs font-medium">
                                Save to board
                            </span>
                        </button>

                        {/* Add to Bag */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (fontIsInBag) {
                                    navigate("/bag");
                                } else {
                                    addToBag(font);
                                }
                            }}
                            aria-label={
                                fontIsInBag
                                    ? `${font.name} is in your bag — view bag`
                                    : `Add ${font.name} to bag`
                            }
                            title={fontIsInBag ? "View in bag" : "Add to bag"}
                            className="flex justify-center items-center group/bag h-9 px-2.5 rounded-lg overflow-hidden cursor-pointer transition-all duration-500 ease-out bg-foreground/8 hover:bg-foreground/12 text-foreground max-w-9 hover:max-w-36"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="flex h-9 w-4 shrink-0 items-center justify-center"
                            >
                                <path
                                    d="M2.048 18.566A2 2 0 0 0 4 21h16a2 2 0 0 0 1.952-2.434l-2-9A2 2 0 0 0 18 8H6a2 2 0 0 0-1.952 1.566z"
                                    className={`${fontIsInBag ? "fill-current" : "fill-transparent"} transition-all duration-300 ease-in-out`}
                                />
                                <path d="M8 11V6a4 4 0 0 1 8 0v5" />
                            </svg>
                            <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 ml-0 group-hover/bag:max-w-28 group-hover/bag:opacity-100 group-hover/bag:ml-2 transition-all duration-500 ease-out text-xs font-medium">
                                {fontIsInBag ? "View in bag" : "Add to bag"}
                            </span>
                        </button>

                        {/* View Font Button (matches FontCard) */}
                        <div className="group/arrow relative hidden md:flex justify-end items-center gap-0">
                            <Link
                                to={fontHref}
                                aria-label={`View ${font.name} font details and specimen`}
                                onClick={handleSpecimenNavigate}
                                className="rounded-r-none group-hover/arrow:rounded-r-lg group-hover/arrow:rounded-l-lg flex justify-center items-center gap-1 text-card-background bg-card-foreground group-hover/arrow:text-background transition-all duration-300 ease-in-out h-8 pl-3 pr-1 group-hover/arrow:pr-3 rounded-l-lg text-sm font-medium cursor-pointer"
                            >
                                View
                            </Link>
                            <Link
                                to={fontHref}
                                aria-label={`View ${font.name} font details and specimen`}
                                onClick={handleSpecimenNavigate}
                                className="flex justify-center items-center text-card-background bg-card-foreground group-hover/arrow:text-background transition-all duration-300 ease-in-out h-8 group-hover/arrow:rounded-l-2xl pl-1 pr-3 group-hover/arrow:pl-3 rounded-l-none rounded-r-lg group-hover/arrow:rounded-r-2xl cursor-pointer"
                            >
                                <svg
                                    className="group-hover/arrow:rotate-45 transition-transform duration-300 ease-in-out"
                                    width="12"
                                    height="12"
                                    viewBox="0 0 70 70"
                                    fill="none"
                                    xmlns="http://www.w3.org/2000/svg"
                                >
                                    <path
                                        d="M0 65.5L49 16.5C49 16.5 40 17.5 30.5 16.5C21 15.5 13 10.5 13 10.5L15 4.5C15 4.5 27 11.5 43 10.5C59 9.5 65 0 65 0L70 4.5C70 4.5 60 14 59.5 28.5C59 43 65 54.5 65 54.5L60 57.5C60 57.5 56 49 54 40.5C52 32 53 20.5 53 20.5L4 69.5H3L0 66.5V65.5Z"
                                        fill="currentColor"
                                    />
                                </svg>
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Body: Natural-height Specimen Text OR Horizontal Image Strip */}
                {showImages ? (
                    <Link
                        ref={imageStripRef}
                        to={fontHref}
                        draggable={false}
                        onMouseDown={handleImageStripMouseDown}
                        onClick={handleImageStripClick}
                        className={`block w-full overflow-x-auto bg-foreground/4 select-none ${
                            isDraggingStrip ? "cursor-grabbing" : "cursor-grab"
                        }`}
                    >
                        <div className="flex items-stretch w-max min-w-full">
                            {specimenImages.map((imgUrl, idx) => (
                                <img
                                    key={`${font.id}-img-${idx}`}
                                    src={imgUrl}
                                    alt={`${font.name} specimen ${idx + 1}`}
                                    loading="lazy"
                                    decoding="async"
                                    draggable={false}
                                    className="h-52 sm:h-64 md:h-72 w-auto object-cover shrink-0 pointer-events-none select-none"
                                />
                            ))}
                        </div>
                    </Link>
                ) : (
                    <Link
                        to={fontHref}
                        onClick={handleSpecimenNavigate}
                        className="relative block w-full overflow-hidden px-4 sm:px-6 py-4 sm:py-6"
                    >
                        <div
                            aria-hidden={isFontLoaded || hasFontFailed}
                            className={`absolute inset-x-4 sm:inset-x-6 inset-y-4 sm:inset-y-6 flex items-center transition-opacity duration-300 pointer-events-none ${
                                isFontLoaded || hasFontFailed ? "opacity-0" : "opacity-100"
                            }`}
                        >
                            <Skeleton rounded="2xl" className="h-14 sm:h-20 md:h-24 w-3/4 max-w-3xl" />
                        </div>
                        <div
                            className="text-foreground text-5xl sm:text-7xl md:text-8xl leading-[1.15] wrap-break-word transition-opacity duration-300"
                            style={{
                                fontFamily: isFontLoaded
                                    ? `'font-${font.id}', sans-serif`
                                    : "sans-serif",
                                opacity: isFontLoaded || hasFontFailed ? 1 : 0,
                                lineHeight: specimenInkMetrics?.lineHeight,
                                paddingTop: specimenInkMetrics?.paddingTopEm
                                    ? `${specimenInkMetrics.paddingTopEm}em`
                                    : undefined,
                                paddingBottom: specimenInkMetrics?.paddingBottomEm
                                    ? `${specimenInkMetrics.paddingBottomEm}em`
                                    : undefined,
                            }}
                        >
                            {displayText}
                        </div>
                    </Link>
                )}

                {footerExtra && (
                    <div className="px-4 sm:px-6 pb-4">{footerExtra}</div>
                )}
            </article>

            {user && (
                <SaveToBoardModal
                    fontId={font.id}
                    fontName={font.name}
                    isOpen={boardModalOpen}
                    onClose={() => setBoardModalOpen(false)}
                />
            )}
        </>
    );
}

export default React.memo(FontSpecimen);
