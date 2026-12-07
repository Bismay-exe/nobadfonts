"use client";

import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { cn } from "../../lib/utils";
import { Type, Combine, Terminal, Users, Shield, Plus, Sun, Moon, UserRound, BookOpen, Search, X, Menu, Star, ShieldAlert, LayoutDashboard, Bot } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "../../contexts/ThemeContext";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { useUpdate } from "../../contexts/UpdateContext";
import { Download } from "lucide-react";
import { Squircle } from "react-ios-corners";
import { useBag } from "../../contexts/BagContext";
import { DocsSearchModal } from "../docs/DocsSearchModal";
import Switch from "../ui/ThemeToggle";
import { useAdminControls } from "../../hooks/useAdminControls";
import { MorphingSearchChips } from "../motion/morphing-search-chips";

export interface NavLinkItem {
    name: string;
    path: string;
    icon: any;
    svg: React.ReactNode;
    badge?: string;
    status?: "soon" | "beta" | (string & {});
    disabled?: boolean;
}

export interface DesktopNavLinkItem {
    name: string;
    path: string;
    badge?: string;
}

function StatusBadge({
    status,
    badge,
    size = "sm",
}: {
    status?: "soon" | "beta" | (string & {});
    badge?: string;
    size?: "sm" | "md" | "lg";
}) {
    const text = status || badge;
    if (!text) return null;

    const lower = text.toLowerCase();
    const isSoon = lower === "soon";
    const isBeta = lower === "beta";

    const sizeClasses =
        size === "lg"
            ? "ml-2.5 text-xs px-2.5 py-0.5"
            : size === "md"
                ? "ml-2 text-[10px] px-2 py-0.5"
                : "ml-1.5 text-[10px] px-1.5 py-0.5";

    const colorClasses = isSoon
        ? "bg-foreground/10 backdrop-blur-2xl text-muted border border-border/40"
        : isBeta
            ? "bg-accent/15 text-accent border border-accent/30"
            : "bg-muted/20 text-foreground/80 border border-border/40";

    return (
        <span
            className={cn(
                "rounded-full font-medium uppercase tracking-wider inline-flex items-center justify-center leading-none select-none",
                sizeClasses,
                colorClasses
            )}
        >
            {text}
        </span>
    );
}

export default function Navbar() {
    const { user, profile } = useAuth();
    const { adminControlsEnabled, toggleAdminControls } = useAdminControls();
    const { theme, toggleTheme } = useTheme();
    const {
        hasUpdate,
        isDownloading,
        progress,
        openModal,
        closeModal,
        isModalOpen,
    } = useUpdate();
    const { count: bagCount } = useBag();
    const [isScrolled, setIsScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const location = useLocation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const isFontsPage = location.pathname === "/fonts";

    const [isSearchExpanded, setIsSearchExpanded] = useState(false);
    const [navQuery, setNavQuery] = useState(
        isFontsPage ? (searchParams.get("query") || "") : ""
    );
    const [navChips, setNavChips] = useState<string[]>(
        isFontsPage && searchParams.get("categories")
            ? searchParams.get("categories")!.split(",").filter(Boolean)
            : []
    );

    // Reset search expanded when navigating between pages
    useEffect(() => {
        setIsSearchExpanded(false);
    }, [location.pathname]);

    // Keep navbar search state in sync when URL parameters change on /fonts page
    useEffect(() => {
        if (location.pathname === "/fonts") {
            setNavQuery(searchParams.get("query") || "");
            setNavChips(
                searchParams.get("categories")
                    ? searchParams.get("categories")!.split(",").filter(Boolean)
                    : []
            );
        }
    }, [location.pathname, searchParams]);

    const queryNavTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (queryNavTimeoutRef.current) {
                clearTimeout(queryNavTimeoutRef.current);
            }
        };
    }, []);

    const handleNavbarQueryChange = useCallback(
        (q: string) => {
            setNavQuery(q);
            if (location.pathname === "/fonts") {
                if (queryNavTimeoutRef.current) {
                    clearTimeout(queryNavTimeoutRef.current);
                }
                queryNavTimeoutRef.current = setTimeout(() => {
                    const nextParams = new URLSearchParams(searchParams);
                    if (q.trim()) nextParams.set("query", q.trim());
                    else nextParams.delete("query");
                    navigate(`/fonts?${nextParams.toString()}`, { replace: true });
                }, 300);
            }
        },
        [location.pathname, searchParams, navigate],
    );

    const handleNavbarChipsChange = useCallback(
        (c: string[]) => {
            setNavChips(c);
            if (location.pathname === "/fonts") {
                const nextParams = new URLSearchParams(searchParams);
                if (c.length > 0) nextParams.set("categories", c.join(","));
                else nextParams.delete("categories");
                navigate(`/fonts?${nextParams.toString()}`, { replace: true });
            }
        },
        [location.pathname, searchParams, navigate],
    );

    // Checks if path starts with '/docs/' and ensures it isn't just '/docs' or '/docs/'
    const inDocs = location.pathname.startsWith("/docs");
    // const isMobile = window.innerWidth < 768;

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    // Global Cmd+K / Ctrl+K keyboard shortcut
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "k") {
                e.preventDefault();
                setIsSearchExpanded((prev) => !prev);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    const navLinks: NavLinkItem[] = useMemo(
        () => [
            {
                name: "Fonts",
                path: "/fonts",
                icon: Type,
                disabled: false,
                status: undefined,
                svg: (
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 16 16">
                        <path fill="currentColor" d="M12.494.253C11.08.253 10.172 0 8.715 0C4.007 0 1.812 2.681 1.812 5.404c0 1.604.76 2.132 2.259 2.132c-.106-.232-.296-.486-.296-1.626c0-3.188 1.203-4.117 2.744-4.18c0 0-1.264 12.396-4.934 13.883v.385h4.947l1.688-8h3.091l.689-2H8.642l.812-3.847c.929.19 1.837.38 2.618.38c.971 0 1.858-.296 2.343-2.533c-.591.19-1.224.253-1.921.253z" />
                    </svg>
                ),
            },
            {
                name: "Pairing",
                path: "/pairing",
                icon: Combine,
                disabled: false,
                status: undefined,
                svg: (
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 15 15">
                        <path fill="currentColor" d="M3.5 5A1.5 1.5 0 0 0 2 6.5V8h3V6.5A1.5 1.5 0 0 0 3.5 5" />
                        <path fill="currentColor" fill-rule="evenodd" d="M0 2.5A1.5 1.5 0 0 1 1.5 1h4A1.5 1.5 0 0 1 7 2.5v10A1.5 1.5 0 0 1 5.5 14h-4A1.5 1.5 0 0 1 0 12.5zM2 11V9h3v2h1V6.5a2.5 2.5 0 0 0-5 0V11z" clip-rule="evenodd" />
                        <path fill="currentColor" d="M12 7h-2V5h2a1 1 0 1 1 0 2m0 3h-2V8h2a1 1 0 1 1 0 2" />
                        <path fill="currentColor" fill-rule="evenodd" d="M8 2.5A1.5 1.5 0 0 1 9.5 1h4A1.5 1.5 0 0 1 15 2.5v10a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 8 12.5zM12 4H9v7h3a2 2 0 0 0 1.323-3.5A2 2 0 0 0 12 4" clip-rule="evenodd" />
                    </svg>
                ),
            },
            {
                name: "Boards",
                path: "/boards",
                icon: LayoutDashboard,
                disabled: false,
                status: undefined,
                svg: (
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                        <path fill="currentColor" fillRule="evenodd" d="M14.748 0a1.75 1.75 0 0 0-1.75 1.75v4.5c0 .966.784 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-4.5A1.75 1.75 0 0 0 22.248 0zm0 10a1.75 1.75 0 0 0-1.75 1.75v10.5c0 .967.784 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-10.5a1.75 1.75 0 0 0-1.75-1.75zM.002 1.75C.002.784.785 0 1.752 0h7.5c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 9.252 14h-7.5a1.75 1.75 0 0 1-1.75-1.75zM1.752 16a1.75 1.75 0 0 0-1.75 1.75v4.5c0 .966.783 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-4.5A1.75 1.75 0 0 0 9.252 16z" clipRule="evenodd" />
                    </svg>
                ),
            },
            {
                name: "CLI",
                path: "/cli",
                icon: Terminal,
                svg: (
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 12 12">
                        <path fill="currentColor" d="M11 1H1c-.55 0-1 .45-1 1v8c0 .55.45 1 1 1h10c.55 0 1-.45 1-1V2c0-.55-.45-1-1-1M9.5 9h-4c-.28 0-.5-.22-.5-.5s.22-.5.5-.5h4c.28 0 .5.22.5.5s-.22.5-.5.5m-7 .12a.62.62 0 0 1-.44-.18a.63.63 0 0 1 0-.88L4.12 6L2.06 3.94a.63.63 0 0 1 0-.88c.24-.24.64-.24.88 0L5.09 5.2c.44.44.44 1.15 0 1.59L2.94 8.94a.62.62 0 0 1-.44.18" />
                    </svg>
                ),
                badge: "NEW",
                disabled: false,
                status: undefined,
            },
            {
                name: "Docs",
                path: "/docs",
                icon: BookOpen,
                disabled: false,
                status: undefined,
                svg: (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20.25" height="18" viewBox="0 0 576 512">
                        <path fill="currentColor" d="M528.3 46.5H388.5c-48.1 0-89.9 33.3-100.4 80.3c-10.6-47-52.3-80.3-100.4-80.3H48c-26.5 0-48 21.5-48 48v245.8c0 26.5 21.5 48 48 48h89.7c102.2 0 132.7 24.4 147.3 75c.7 2.8 5.2 2.8 6 0c14.7-50.6 45.2-75 147.3-75H528c26.5 0 48-21.5 48-48V94.6c0-26.4-21.3-47.9-47.7-48.1M242 311.9c0 1.9-1.5 3.5-3.5 3.5H78.2c-1.9 0-3.5-1.5-3.5-3.5V289c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5v22.9zm0-60.9c0 1.9-1.5 3.5-3.5 3.5H78.2c-1.9 0-3.5-1.5-3.5-3.5v-22.9c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5V251zm0-60.9c0 1.9-1.5 3.5-3.5 3.5H78.2c-1.9 0-3.5-1.5-3.5-3.5v-22.9c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5v22.9zm259.3 121.7c0 1.9-1.5 3.5-3.5 3.5H337.5c-1.9 0-3.5-1.5-3.5-3.5v-22.9c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5v22.9zm0-60.9c0 1.9-1.5 3.5-3.5 3.5H337.5c-1.9 0-3.5-1.5-3.5-3.5V228c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5v22.9zm0-60.9c0 1.9-1.5 3.5-3.5 3.5H337.5c-1.9 0-3.5-1.5-3.5-3.5v-22.8c0-1.9 1.5-3.5 3.5-3.5h160.4c1.9 0 3.5 1.5 3.5 3.5V190z" />
                    </svg>
                ),
            },
            // {
            //     name: "Moods",
            //     path: "/moods",
            //     icon: BookOpen,
            //     status: "soon",
            //     svg: (
            //         <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 64 64">
            //             <path fill="currentColor" d="M31.096 62h-4.891s5.02-18.473 5.213-30.574c.014-.838 1.164-.838 1.164 0C32.582 48.862 31.096 62 31.096 62m26.889-40.164c-9.24-6.425-22.98 7.2-24.522 9.138c.873 1.571 6.095 21.527 16.962 20.817c10.104-.658 8.646-12.536 4.267-14.841c5.278.041 11.593-9.343 3.293-15.114" />
            //             <path fill="currentColor" d="M46.571 7.935c-3.203-9.883-13.61-5.449-14.572-.513c-1.323-5.26-11.473-9.185-14.57.521c-3.449 10.808 13.355 20.356 14.56 21.946c1.2-1.264 18.032-11.321 14.582-21.954" />
            //             <path fill="currentColor" d="M6.013 21.836c-8.298 5.771-1.98 15.155 3.295 15.114c-4.38 2.306-5.836 14.183 4.267 14.841c10.868.709 16.065-19.245 16.937-20.816c-1.596-1.938-15.317-15.52-24.499-9.139" />
            //         </svg>
            //     ),
            //     disabled: true,
            // },
            ...(profile?.role === "member" || profile?.role === "admin"
                ? [
                    {
                        name: "Members",
                        path: "/members",
                        icon: Users,
                        disabled: false,
                        status: undefined,
                        svg: (
                            <svg xmlns="http://www.w3.org/2000/svg" width="22.5" height="18" viewBox="0 0 640 512">
                                <path fill="currentColor" d="M96 224c35.3 0 64-28.7 64-64s-28.7-64-64-64s-64 28.7-64 64s28.7 64 64 64m448 0c35.3 0 64-28.7 64-64s-28.7-64-64-64s-64 28.7-64 64s28.7 64 64 64m32 32h-64c-17.6 0-33.5 7.1-45.1 18.6c40.3 22.1 68.9 62 75.1 109.4h66c17.7 0 32-14.3 32-32v-32c0-35.3-28.7-64-64-64m-256 0c61.9 0 112-50.1 112-112S381.9 32 320 32S208 82.1 208 144s50.1 112 112 112m76.8 32h-8.3c-20.8 10-43.9 16-68.5 16s-47.6-6-68.5-16h-8.3C179.6 288 128 339.6 128 403.2V432c0 26.5 21.5 48 48 48h288c26.5 0 48-21.5 48-48v-28.8c0-63.6-51.6-115.2-115.2-115.2m-223.7-13.4C161.5 263.1 145.6 256 128 256H64c-35.3 0-64 28.7-64 64v32c0 17.7 14.3 32 32 32h65.9c6.3-47.4 34.9-87.3 75.2-109.4" />
                            </svg>
                        ),
                    },
                    {
                        name: "Admin",
                        path: "/admin",
                        icon: ShieldAlert,
                        disabled: false,
                        status: undefined,
                        svg: (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 16 16">
                                <path fill="currentColor" fill-rule="evenodd" d="M8 0c-.69 0-1.843.265-2.928.56c-1.11.3-2.229.655-2.887.87a1.54 1.54 0 0 0-1.044 1.262c-.596 4.477.787 7.795 2.465 9.99a11.8 11.8 0 0 0 2.517 2.453c.386.273.744.482 1.048.625c.28.132.581.24.829.24s.548-.108.829-.24a7 7 0 0 0 1.048-.625a11.8 11.8 0 0 0 2.517-2.453c1.678-2.195 3.061-5.513 2.465-9.99a1.54 1.54 0 0 0-1.044-1.263a63 63 0 0 0-2.887-.87C9.843.266 8.69 0 8 0m2.146 5.146a.5.5 0 0 1 .708.708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 7.793z" />
                            </svg>


                        ),
                    },
                    {
                        name: "Upload",
                        path: "/upload",
                        icon: Plus,
                        disabled: false,
                        status: undefined,
                        svg: (
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 512 512">
                                <path fill="currentColor" d="M288 109.3V352c0 17.7-14.3 32-32 32s-32-14.3-32-32V109.3l-73.4 73.4c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3l128-128c12.5-12.5 32.8-12.5 45.3 0l128 128c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0zM64 352h128c0 35.3 28.7 64 64 64s64-28.7 64-64h128c35.3 0 64 28.7 64 64v32c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64v-32c0-35.3 28.7-64 64-64m368 104a24 24 0 1 0 0-48a24 24 0 1 0 0 48" />
                            </svg>

                        ),
                    },
                ]
                : []),
        ],
        [profile?.role],
    );

    const userLinks: NavLinkItem[] = [
        {
            name: "Favourites",
            path: user ? "/@me/favourites" : "/auth",
            icon: Star,
            disabled: false,
            status: undefined,
            svg: (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 16 16">
                    <path fill="currentColor" fill-rule="evenodd" d="M8 1.314C12.438-3.248 23.534 4.735 8 15C-7.534 4.736 3.562-3.248 8 1.314" />
                </svg>

            ),
        },
        {
            name: "My Boards",
            path: user ? "/@me/boards" : "/auth",
            icon: LayoutDashboard,
            disabled: false,
            status: undefined,
            svg: (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                    <path fill="currentColor" fill-rule="evenodd" d="M14.748 0a1.75 1.75 0 0 0-1.75 1.75v4.5c0 .966.784 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-4.5A1.75 1.75 0 0 0 22.248 0zm0 10a1.75 1.75 0 0 0-1.75 1.75v10.5c0 .967.784 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-10.5a1.75 1.75 0 0 0-1.75-1.75zM.002 1.75C.002.784.785 0 1.752 0h7.5c.966 0 1.75.784 1.75 1.75v10.5A1.75 1.75 0 0 1 9.252 14h-7.5a1.75 1.75 0 0 1-1.75-1.75zM1.752 16a1.75 1.75 0 0 0-1.75 1.75v4.5c0 .966.783 1.75 1.75 1.75h7.5a1.75 1.75 0 0 0 1.75-1.75v-4.5A1.75 1.75 0 0 0 9.252 16z" clip-rule="evenodd" />
                </svg>
            ),
        },
        {
            name: "Bag",
            path: "/bag",
            icon: Users,
            disabled: false,
            status: undefined,
            svg: (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M2.048 18.566A2 2 0 0 0 4 21h16a2 2 0 0 0 1.952-2.434l-2-9A2 2 0 0 0 18 8H6a2 2 0 0 0-1.952 1.566z"
                        className="fill-current" />
                    <path d="M8 11V6a4 4 0 0 1 8 0v5" />
                </svg>
            ),
        },
        // {
        //     name: "MCP",
        //     path: "/mcp",
        //     icon: Bot,
        //     svg: (
        //         <svg width="18" height="13" viewBox="0 0 18 13" fill="none" xmlns="http://www.w3.org/2000/svg">
        //             <path d="M0.5 6.5C0.5 3.18629 3.13463 0.5 6.38461 0.5H13.359C15.646 0.5 17.5 2.39035 17.5 4.72222C17.5 7.05409 15.646 8.94444 13.359 8.94444H6.26007C4.93601 8.94444 3.86264 7.85003 3.86264 6.5C3.86264 5.14997 4.93601 4.05556 6.26007 4.05556H13.1099C13.471 4.05556 13.7637 4.35403 13.7637 4.72222C13.7637 5.09041 13.471 5.38889 13.1099 5.38889H6.26007C5.65822 5.38889 5.17033 5.88635 5.17033 6.5C5.17033 7.11365 5.65822 7.61111 6.26007 7.61111H13.359C14.9238 7.61111 16.1923 6.31771 16.1923 4.72222C16.1923 3.12673 14.9238 1.83333 13.359 1.83333H6.38461C3.85685 1.83333 1.80769 3.92267 1.80769 6.5C1.80769 9.07733 3.85685 11.1667 6.38462 11.1667H13.1099C13.471 11.1667 13.7637 11.4651 13.7637 11.8333C13.7637 12.2015 13.471 12.5 13.1099 12.5H6.38462C3.13463 12.5 0.5 9.81371 0.5 6.5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke-linecap="round" stroke="currentColor" />
        //         </svg>
        //     ),
        //     status: "soon",
        //     disabled: false,
        // },
        {
            name: "Connected Apps",
            path: "/connected-apps",
            icon: Bot,
            svg: (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 1792 1792">
                    <path fill="currentColor" d="M1755 453q37 38 37 90.5t-37 90.5l-401 400l150 150l-160 160q-163 163-389.5 186.5T543 1430l-362 362H0v-181l362-362q-124-185-100.5-411.5T448 448l160-160l150 150l400-401q38-37 91-37t90 37t37 90.5t-37 90.5L939 619l234 234l401-400q38-37 91-37t90 37" />
                </svg>
            ),
            disabled: false,
        },
    ]

    const desktopNavLinks: DesktopNavLinkItem[] = useMemo(
        () => [
            {
                name: "Fonts",
                path: "/fonts",
            },
            {
                name: "Pairing",
                path: "/pairing",
            },
            {
                name: "CLI",
                path: "/cli",
                badge: "NEW",
            },
            {
                name: "Boards",
                path: "/boards",
            },
            ...(profile?.role === "member" || profile?.role === "admin"
                ? [
                    {
                        name: "Members",
                        path: "/members"
                    },
                    {
                        name: "Admin",
                        path: "/admin",
                    },
                    {
                        name: "Upload",
                        path: "/upload",
                    },
                ]
                : []),
        ],
        [profile?.role],
    );

    return (
        <>
            <nav
                className={cn(
                    "fixed top-0 w-full left-1/2 -translate-x-1/2 z-50 transition-all duration-300",
                    isScrolled
                        ? "max-w-full md:rounded-none bg-linear-to-b from-background via-background/60 to-background/0 py-2 md:py-4 px-3 sm:px-6 md:px-10"
                        : "max-w-full md:rounded-none bg-red-500z zbg-linear-to-b from-background via-background/60 to-background/0 py-2 md:py-4 px-3 sm:px-6 md:px-10",
                    // : "md:top-4 max-w-7xl md:rounded-3xl bg-transparent border-none py-4 px-4"
                )}
            >
                <div className="flex items-center pt-[env(safe-area-inset-top)] md:pt-0">
                    <div className="max-w-480 w-full mx-auto md:grid grid-cols-2 flex items-center justify-between gap-1.5 sm:gap-4">
                        {/* Left Side Actions */}
                        <div className={cn("flex gap-4 sm:gap-10 transition-all duration-300 shrink-0", isSearchExpanded ? "hidden md:flex" : "flex")}>
                            <div className="flex gap-4">
                                {inDocs && (
                                    <button
                                        type="button"
                                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                        className="md:hidden relative h-10 w-10 flex items-center justify-center gap-1 rounded-xl bg-foreground/5 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all  duration-300 ease-in-out cursor-pointer group"
                                        style={{ color: "var(--color-muted)" }}
                                        aria-label="Toggle docs navigation"
                                    >
                                        {mobileMenuOpen ? (
                                            <X className="w-4 h-4" />
                                        ) : (
                                            <Menu className="w-4 h-4" />
                                        )}
                                        {/* <span>{mobileMenuOpen ? 'Close Menu' : 'Documentation'}</span> */}
                                    </button>
                                )}
                                <Link
                                    to="/"
                                    onClick={async () => {
                                        await Haptics.impact({ style: ImpactStyle.Light });
                                    }}
                                    className={`items-center gap-2 group ${inDocs ? "hidde flex" : "flex"}`}
                                >
                                    <div
                                        className={`${inDocs ? "hidden sm:block" : ""} w-10 h-10 flex justify-center items-center text-foreground rounded-xl`}
                                    >
                                        <svg
                                            className='overflow-visible'
                                            width="28"
                                            height="28"
                                            viewBox="0 0 680 678"
                                            fill="currentColor"
                                            xmlns="http://www.w3.org/2000/svg"
                                        >
                                            <path d="M27.7539 678C27.7539 678 4.99807 663 0.500015 598C-3.99804 533 22 418 72.5 353.5C123 289 226.5 226 226.5 226C226.5 226 319.5 0 452.5 0C585.5 0 680 213.239 680 415.5C680 617.761 639.5 678 639.5 678H403C403 678 366.5 625 345 537C323.5 449 384.5 291 384.5 218.5C384.5 146 226.5 226 226.5 226C226.5 226 191 320.5 191 452C191 583.5 250 678 250 678H27.7539Z" />

                                            <path
                                                className="origin-[113.5px_113px] group-hover:animate-[spin_2s_linear_infinite]"
                                                d="M30.508 20.5896C21.5794 14.4189 11.648 7.55723 0.503116 0.0105563C8.0698 11.1837 14.9155 21.091 21.0703 29.9942C49.3078 70.8509 63.4278 91.2869 63.4272 113.006C63.4278 134.69 49.3555 155.092 21.2122 195.813L21.0862 195.999C14.915 204.928 8.05273 214.86 0.506647 226.005C11.6816 218.44 21.5883 211.595 30.4915 205.439C71.3464 177.201 91.7824 163.081 113.501 163.081C135.187 163.079 155.588 177.152 196.309 205.297L196.497 205.42C205.425 211.592 215.356 218.456 226.5 226.002C218.935 214.827 212.09 204.92 205.935 196.016C177.698 155.16 163.576 134.726 163.576 113.006C163.576 91.3234 177.648 70.9203 205.792 30.199L205.918 30.0119C212.09 21.0839 218.952 11.1508 226.497 0.00820215C215.323 7.57253 205.417 14.4171 196.512 20.5731C155.657 48.8118 135.222 62.9323 113.502 62.9317C91.8183 62.9317 71.417 48.8582 30.6945 20.7161L30.508 20.5896Z"
                                            />
                                        </svg>
                                    </div>
                                    {/* <span
                                        className={cn(
                                            `${inDocs ? "" : "hidden zsm:block"}`,
                                            "font-inter-tight text-3xl transition-all duration-300 ease-in-out",
                                            "text-foreground",
                                        )}
                                    >
                                        NoBadFonts
                                    </span> */}
                                </Link>
                            </div>

                            {/* Desktop Navigation */}
                            <div className={cn(
                                "hidden xl:flex items-center gap-1 ",
                                isScrolled ? "" : "",
                            )}
                            >
                                {desktopNavLinks.map((link) => {
                                    const isActive = location.pathname === link.path;

                                    return (
                                        <Link
                                            key={link.path}
                                            to={link.path}
                                            className={cn(
                                                "relative px-4 py-2 rounded-full text-sm font-inter zfont-medium transition-colors duration-300 ease-in-out items-center gap-2 flex",
                                                isActive ? "text-foreground font-semibold" : "text-muted/50 hover:text-foreground/80"
                                            )}
                                        >
                                            {link.name}
                                            {link.badge && (
                                                <span className="text-[10px] font-normal font-muted bg-foreground/15 rounded-full px-2 py-1">{link.badge}</span>
                                            )}
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="hidden zflex gap-1.5 sm:gap-3 w-full justify-center md:justify-end">
                            <div className={cn("flex-1 md:hidden", isSearchExpanded ? "hidden" : "")}></div>

                            <div className={cn(
                                "transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] z-40 flex justify-center",
                                isSearchExpanded
                                    ? "w-full flex-1 max-w-none mx-0"
                                    : "w-10 md:w-auto md:flex-1 md:min-w-0 md:max-w-sm lg:max-w-md xl:max-w-xl md:mx-2"
                            )}>
                                <MorphingSearchChips
                                    size="default"
                                    open={isSearchExpanded}
                                    onOpenChange={setIsSearchExpanded}
                                    query={navQuery}
                                    onQueryChange={handleNavbarQueryChange}
                                    chips={navChips}
                                    onChipsChange={handleNavbarChipsChange}
                                    side="bottom"
                                    className="w-full"
                                />
                            </div>
                        </div>

                        {/* Right Side Actions */}
                        <div
                            className={cn(
                                "flex justify-end items-center gap-1.5 sm:gap-3 transition-all duration-300 shrink-0",
                                isSearchExpanded ? "hidden md:flex" : "flex"
                            )}
                        >
                            {/* Update Download Icon */}
                            {hasUpdate && (
                                <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    onClick={async () => {
                                        await Haptics.impact({ style: ImpactStyle.Light });
                                        if (isModalOpen) {
                                            closeModal();
                                        } else {
                                            openModal();
                                        }
                                    }}
                                    className="relative h-10 w-10 flex items-center justify-center rounded-full bg-foreground/5 border border-border/20 text-foreground hover:bg-foreground/10 transition-all cursor-pointer group"
                                    title="Software Update Available"
                                >
                                    {isDownloading && (
                                        <svg
                                            className="absolute inset-0 w-full h-full -rotate-90"
                                            viewBox="0 0 40 40"
                                        >
                                            <circle
                                                cx="20"
                                                cy="20"
                                                r="18"
                                                fill="none"
                                                stroke="color-mix(in srgb, var(--color-foreground) 10%, transparent)"
                                                strokeWidth="2"
                                            />
                                            <motion.circle
                                                cx="20"
                                                cy="20"
                                                r="18"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeDasharray="113.1"
                                                initial={{ strokeDashoffset: 113.1 }}
                                                animate={{
                                                    strokeDashoffset: 113.1 - (113.1 * progress) / 100,
                                                }}
                                                transition={{
                                                    type: "spring",
                                                    bounce: 0,
                                                    duration: 0.5,
                                                }}
                                            />
                                        </svg>
                                    )}
                                    <Download
                                        size={18}
                                        className={cn(
                                            "transition-transform duration-300 group-hover:-translate-y-0.5",
                                            isDownloading && "animate-pulse",
                                        )}
                                    />
                                    {!isDownloading && (
                                        <span className="absolute top-0 right-0 flex h-3 w-3">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                                            <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                                        </span>
                                    )}
                                </motion.button>
                            )}

                            {/* Theme Switcher */}
                            <motion.button
                                whileTap={{ scale: 0.95 }}
                                onClick={async () => {
                                    await Haptics.impact({ style: ImpactStyle.Light });
                                    toggleTheme();
                                }}
                                className="h-10 w-10 flex items-center justify-center rounded-full bg-foreground/5 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all cursor-pointer group"
                                title={`Switch Theme (Current: ${theme.charAt(0).toUpperCase() + theme.slice(1)})`}
                            >
                                <div className="">
                                    {theme === "light" && (
                                        <Sun
                                            size={18}
                                            fill="black"
                                            className="transition-transform duration-700 group-hover:rotate-360 group-active:scale-90"
                                        />
                                    )}
                                    {theme === "dark" && (
                                        <Moon
                                            size={18}
                                            fill="white"
                                            className="transition-transform duration-700 group-hover:rotate-360 group-active:scale-90"
                                        />
                                    )}
                                </div>
                            </motion.button>

                            {/* Docs Search */}
                            {inDocs && (
                                <motion.button
                                    whileTap={{ scale: 0.95 }}
                                    onClick={async () => {
                                        await Haptics.impact({ style: ImpactStyle.Light });
                                        setSearchOpen(true)
                                    }}
                                    className="relative h-10 px-4 flex items-center justify-center gap-1 rounded-xl bg-foreground/5 backdrop-blur-3xl text-muted hover:text-foreground hover:bg-foreground/10 transition-all duration-300 ease-in-out cursor-pointer group"
                                >
                                    <Search size={18} strokeWidth={3} />
                                    <span className="text-sm font-inter-tight tracking-wider">
                                        Search
                                    </span>
                                    <kbd
                                        className="hidden sm:flex bg-foreground/10 text-[10px] font-mono px-1 py-0.5 rounded-md"
                                    >
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                        >
                                            <g id="Interface / Command">
                                                <path
                                                    id="Vector"
                                                    d="M9 15V18C9 19.6569 7.65685 21 6 21C4.34315 21 3 19.6569 3 18C3 16.3431 4.34315 15 6 15H9ZM9 15H15M9 15V9M15 15V18C15 19.6569 16.3431 21 18 21C19.6569 21 21 19.6569 21 18C21 16.3431 19.6569 15 18 15H15ZM15 15V9M15 9H9M15 9V6C15 4.34315 16.3431 3 18 3C19.6569 3 21 4.34315 21 6C21 7.65685 19.6569 9 18 9H15ZM9 9V6C9 4.34315 7.65685 3 6 3C4.34315 3 3 4.34315 3 6C3 7.65685 4.34315 9 6 9H9Z"
                                                    stroke="currentColor"
                                                    stroke-width="2"
                                                    stroke-linecap="round"
                                                    stroke-linejoin="round"
                                                />
                                            </g>
                                        </svg>
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                fill="none"
                                                stroke="currentColor"
                                                stroke-linecap="round"
                                                stroke-linejoin="round"
                                                stroke-width="2.5"
                                                d="M7 4v16m0-8h2l8-8m-8 8 8 8"
                                            />
                                        </svg>
                                    </kbd>
                                </motion.button>
                            )}

                            {/* {!inDocs && (
                                <> */}
                            {/* Bag Button */}
                            <motion.button
                                whileTap={{ scale: 0.95 }}
                                onClick={async () => {
                                    await Haptics.impact({ style: ImpactStyle.Light });
                                    navigate("/bag");
                                }}
                                className="relative h-10 w-10 flex items-center justify-center rounded-full bg-foreground/5 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all cursor-pointer group"
                                title="Font Bag"
                                aria-label={`Font Bag — ${bagCount} font${bagCount !== 1 ? "s" : ""}`}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M2.048 18.566A2 2 0 0 0 4 21h16a2 2 0 0 0 1.952-2.434l-2-9A2 2 0 0 0 18 8H6a2 2 0 0 0-1.952 1.566z"
                                        className="fill-current" />
                                    <path d="M8 11V6a4 4 0 0 1 8 0v5" />
                                </svg>
                                {bagCount > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 bg-foreground text-background text-[12px] font-inter-tight font-semibold rounded-full flex items-center justify-center">
                                        {bagCount > 99 ? "99+" : bagCount}
                                    </span>
                                )}
                            </motion.button>

                            {user ? (
                                <>
                                    {profile?.role === "admin" && (
                                        <>
                                            <Squircle
                                                radius={20}
                                                className="hidden zsm:block bg-accent/20 backdrop-blur-3xl hover:bg-accent/30 transition-all duration-300 ease-in-out"
                                            >
                                                <Link
                                                    to="/admin"
                                                    onClick={async () => {
                                                        await Haptics.impact({
                                                            style: ImpactStyle.Light,
                                                        });
                                                    }}
                                                    className="flex items-center justify-center h-10 w-10 text-accent"
                                                >
                                                    <Shield
                                                        size={18}
                                                        className="fill-accent"
                                                    />
                                                </Link>
                                            </Squircle>
                                            <Squircle
                                                radius={20}
                                                className="hidden zsm:block bg-foreground hover:bg-muted transition-colors duration-300 ease-in-out"
                                            >
                                                <Link
                                                    to="/upload"
                                                    onClick={async () => {
                                                        await Haptics.impact({ style: ImpactStyle.Light });
                                                    }}
                                                    className="flex items-center gap-2 text-background px-4 h-10 text-sm font-medium"
                                                >
                                                    <Plus size={16} />
                                                    <span>Upload</span>
                                                </Link>
                                            </Squircle>
                                        </>
                                    )}
                                    <Link
                                        to="/@me"
                                        onClick={async () => {
                                            await Haptics.impact({ style: ImpactStyle.Light });
                                        }}
                                        className="h-10 w-10 rounded-full bg-foreground/10 backdrop-blur-3xl border border-border/20 flex items-center justify-center text-foreground overflow-hidden hover:bg-foreground/20 hover:scale-105 transition-transform duration-300 ease-in-out"
                                    >
                                        {profile?.avatar_url ? (
                                            <img
                                                src={profile.avatar_url}
                                                alt={
                                                    profile?.full_name
                                                        ? `${profile.full_name}'s avatar`
                                                        : "User profile avatar"
                                                }
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <UserRound size={18} className="fill-current" />
                                        )}
                                    </Link>
                                </>
                            ) : (
                                <Squircle
                                    radius={20}
                                    className="bg-foreground hover:bg-muted transition-colors duration-300 ease-in-out"
                                >
                                    <Link
                                        to="/auth"
                                        className="flex items-center justify-center text-background px-5 py-2 rounded-full font-bold text-sm"
                                    >
                                        Login
                                    </Link>
                                </Squircle>
                            )}

                            <button
                                type="button"
                                onClick={async () => {
                                    await Haptics.impact({
                                        style: ImpactStyle.Light,
                                    });
                                    setDesktopMenuOpen((prev) => !prev);
                                }}
                                className={`hidden md:flex h-10 w-10 rounded-full bg-foreground/10 backdrop-blur-3xl border border-border/20 items-center justify-center text-foreground overflow-hidden hover:bg-foreground/20 hover:scale-105 transition-transform duration-300 ease-in-out cursor-pointer ${desktopMenuOpen ? "-rotate-45" : ""}`}
                                aria-label="Open account menu"
                                aria-expanded={desktopMenuOpen}
                            >
                                {desktopMenuOpen ? (
                                    <X className="w-5 h-5 rotate-45" />
                                ) : (
                                    <Menu className="w-5 h-5" />
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={async () => {
                                    await Haptics.impact({ style: ImpactStyle.Light });
                                    setMobileMenuOpen((prev) => !prev);
                                }}
                                className={`md:hidden relative h-10 w-10 flex items-center justify-center rounded-xl bg-foreground/5 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all duration-300 cursor-pointer ${mobileMenuOpen ? "-rotate-45" : ""}`}
                                aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
                                aria-expanded={mobileMenuOpen}
                            >
                                {mobileMenuOpen ? (
                                    <X className="w-5 h-5 rotate-45" />
                                ) : (
                                    <Menu className="w-5 h-5" />
                                )}
                            </button>
                            {/* </>
                            )} */}
                        </div>

                    </div>
                </div>
            </nav >

            <AnimatePresence>
                {desktopMenuOpen && (
                    <>
                        <motion.div
                            className="fixed inset-0 z-40 hidden md:block"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setDesktopMenuOpen(false)}
                        />

                        <motion.div
                            className="fixed right-4 top-18 z-50 hidden md:block w-75 overflow-hidden rounded-3xl border border-border/50 bg-card-background shadow-2xl"
                            initial={{ opacity: 0, y: -8, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.98 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <div className="p-2">

                                {/* Navigation */}
                                <div className="space-y-0.5">
                                    {navLinks.map((link) => {
                                        const isActive = location.pathname === link.path;
                                        if (link.disabled) {
                                            return (
                                                <div
                                                    key={link.path}
                                                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium opacity-40 cursor-not-allowed select-none text-muted"
                                                >
                                                    <span className="font-inter-tight flex items-center gap-1.5 text-muted">
                                                        {link.name}
                                                        <StatusBadge status={link.status} badge={link.badge} size="sm" />
                                                    </span>
                                                    <span className="text-muted/60">{link.svg}</span>
                                                </div>
                                            );
                                        }

                                        return (
                                            <Link
                                                key={link.path}
                                                to={link.path}
                                                onClick={async () => {
                                                    await Haptics.impact({
                                                        style: ImpactStyle.Light,
                                                    });
                                                    setDesktopMenuOpen(false);
                                                }}
                                                className={cn(
                                                    "flex items-center justify-betweenz gap-4 rounded-xl px-1 py-1 text-sm font-medium transition-colors duration-100 ease-in-out",
                                                    isActive
                                                        ? "bg-border text-foreground"
                                                        : "text-foreground hover:bg-foreground/10"
                                                )}
                                            >
                                                <span className={cn("bg-foreground/0 p-2.5 rounded-lg", isActive ? "text-foreground" : "text-muted group-hover:text-foreground text-[16px]")}>
                                                    {link.svg}
                                                </span>
                                                <span className={cn(
                                                    "font-inter-tight flex items-center gap-1.5 transition-colors duration-200",
                                                    isActive ? "text-foreground" : "text-muted group-hover:text-foreground"
                                                )}>
                                                    {link.name}
                                                    <StatusBadge status={link.status} badge={link.badge} size="sm" />
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>

                                <div className="w-full h-px bg-border/50 my-4" />

                                {/* other links */}
                                <div className="space-y-0.5">
                                    {userLinks.map((link) => {
                                        const isActive = location.pathname === link.path;
                                        if (link.disabled) {
                                            return (
                                                <div
                                                    key={link.path}
                                                    className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium opacity-40 cursor-not-allowed select-none text-muted"
                                                >
                                                    <span className="text-muted/60">{link.svg}</span>
                                                    <span className="font-inter-tight flex items-center gap-1.5 text-muted">
                                                        {link.name}
                                                        {link.name === "Bag" && bagCount > 0 && (
                                                            <span className="ml-2 text-xs bg-border text-muted px-1.5 py-0.5 rounded-full">
                                                                {bagCount > 99 ? "99+" : bagCount} <span className='ml-0.5 tracking-normal'>fonts</span>
                                                            </span>
                                                        )}
                                                        <StatusBadge status={link.status} badge={link.badge} size="sm" />
                                                    </span>
                                                </div>
                                            );
                                        }

                                        return (
                                            <Link
                                                key={link.path}
                                                to={link.path}
                                                onClick={async () => {
                                                    await Haptics.impact({
                                                        style: ImpactStyle.Light,
                                                    });
                                                    setDesktopMenuOpen(false);
                                                }}
                                                className={cn(
                                                    "flex items-center justify-betweenz gap-4 rounded-xl px-1 py-1 text-sm font-medium transition-colors duration-100 ease-in-out",
                                                    isActive
                                                        ? "bg-border text-foreground"
                                                        : "text-foreground hover:bg-foreground/10"
                                                )}
                                            >
                                                <span className={cn("bg-foreground/0 p-2.5 rounded-lg", isActive ? "text-foreground" : "text-muted group-hover:text-foreground text-[16px]")}>
                                                    {link.svg}
                                                </span>
                                                <span className={cn(
                                                    "font-inter-tight flex items-center gap-1.5 transition-colors duration-200",
                                                    isActive ? "text-foreground" : "text-muted group-hover:text-foreground"
                                                )}>
                                                    {link.name}
                                                    {link.name === "Bag" && bagCount > 0 && (
                                                        <span className="ml-2 text-xs bg-border text-muted px-1.5 py-0.5 rounded-full">
                                                            {bagCount > 99 ? "99+" : bagCount} <span className='ml-0.5 tracking-normal'>fonts</span>
                                                        </span>
                                                    )}
                                                    <StatusBadge status={link.status} badge={link.badge} size="sm" />
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>

                                {/* Theme + Docs Search */}
                                <div className="mt-2 border-t border-border/50 pt-2">

                                    {profile?.role === 'admin' && (
                                        <div className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/5 transition-colors">
                                            <span className="flex items-center gap-3 text-sm font-medium">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                    <g fill="currentColor">
                                                        <path d="M12 22C10.9807 22 10.6199 21.8425 9.89844 21.5273C7.23883 20.3655 3 17.6292 3 11.9912V11L12 8V22Z" />
                                                        <path d="M12 2C12.8114 2 13.595 2.26825 15.1621 2.80469L15.7354 3.00098C18.7409 4.02979 20.244 4.54434 20.6221 5.08203C20.9996 5.6199 21 7.21941 21 10.417V11L12 8V2Z" />
                                                        <g opacity=".5">
                                                            <path d="M21 11V11.9912C21 17.6292 16.7612 20.3655 14.1016 21.5273C13.3801 21.8425 13.0193 22 12 22V8L21 11Z" />
                                                            <path d="M12 8L3 11V10.417C3 7.21941 3.00041 5.6199 3.37793 5.08203C3.75595 4.54434 5.25909 4.02979 8.26465 3.00098L8.83789 2.80469C10.405 2.26825 11.1886 2 12 2V8Z" />
                                                        </g>
                                                    </g>
                                                </svg>

                                                Admin Controls
                                            </span>
                                            <button
                                                type="button"
                                                onClick={toggleAdminControls}
                                                className={cn(
                                                    "w-9 h-5 rounded-full transition-colors duration-300 ease-in-out relative flex items-center p-0.5 cursor-pointer",
                                                    adminControlsEnabled ? "bg-accent" : "bg-foreground/20"
                                                )}>
                                                <div className={cn(
                                                    "w-4 h-4 rounded-full bg-background shadow transition-transform duration-300 ease-in-out",
                                                    adminControlsEnabled ? "translate-x-4" : "translate-x-0"
                                                )} />
                                            </button>
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-foreground">
                                        <span className="flex items-center gap-3 text-sm font-medium">
                                            Theme
                                        </span>
                                        <div className="border px-2 aspect-square flex justify-center items-center zpy-2 rounded-full bg-border border-border">
                                            <Switch />
                                        </div>
                                    </div>


                                    {inDocs && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDesktopMenuOpen(false);
                                                setSearchOpen(true);
                                            }}
                                            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
                                        >
                                            <span className="flex items-center gap-3">
                                                <Search size={18} />
                                                Docs Search
                                            </span>

                                            <kbd className="rounded-md bg-foreground/5 px-2 py-1 text-[10px] text-muted">
                                                ⌘K
                                            </kbd>
                                        </button>
                                    )}
                                </div>

                                {/* Account */}
                                <div className="border-t border-border/50 pt-2">
                                    {user ? (
                                        <Link
                                            to="/@me"
                                            onClick={async () => {
                                                await Haptics.impact({
                                                    style: ImpactStyle.Light,
                                                });
                                                setDesktopMenuOpen(false);
                                            }}
                                            className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-foreground/5 transition-colors"
                                        >
                                            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-foreground/10 flex items-center justify-center">
                                                {profile?.avatar_url ? (
                                                    <img
                                                        src={profile.avatar_url}
                                                        alt={profile?.full_name ? `${profile.full_name}'s avatar` : "Profile"}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <UserRound size={17} />
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-semibold text-foreground">
                                                    {profile?.full_name || "Profile"}
                                                </p>
                                                <p className="truncate text-sm font-normal text-muted">
                                                    {profile?.email || "email"}
                                                </p>
                                            </div>
                                        </Link>
                                    ) : (
                                        <Link
                                            to="/auth"
                                            onClick={() => setDesktopMenuOpen(false)}
                                            className="flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold text-foreground hover:bg-foreground/5 transition-colors"
                                        >
                                            <span className="flex items-center gap-3">
                                                <UserRound size={18} />
                                                Login
                                            </span>

                                            <span className="text-muted">
                                                →
                                            </span>
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {mobileMenuOpen && (
                    <>
                        <motion.aside
                            className="md:hidden fixed z-60 inset-0 md:inset-auto md:right-4 md:top-4 md:bottom-4 md:w-90 bg-background text-foreground md:rounded-[28px] border border-foreground/10 overflow-hidden shadow-2xl"
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        >
                            <div className="relative h-full flex flex-col justify-start overflow-y-auto">

                                {/* Header */}
                                <div className="sticky top-0 flex items-center justify-between px-6 md:px-7 pt-[calc(1.5rem+env(safe-area-inset-top))] md:pt-6">

                                    <Link
                                        to="/"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center gap-2"
                                    >
                                        <div className="w-8 h-8 flex items-center justify-center text-foreground">
                                            <svg
                                                className="overflow-visible"
                                                width="30"
                                                height="30"
                                                viewBox="0 0 680 678"
                                                fill="currentColor"
                                                xmlns="http://www.w3.org/2000/svg"
                                            >
                                                <path d="M27.7539 678C27.7539 678 4.99807 663 0.500015 598C-3.99804 533 22 418 72.5 353.5C123 289 226.5 226 226.5 226C226.5 226 319.5 0 452.5 0C585.5 0 680 213.239 680 415.5C680 617.761 639.5 678 639.5 678H403C403 678 366.5 625 345 537C323.5 449 384.5 291 384.5 218.5C384.5 146 226.5 226 226.5 226C226.5 226 191 320.5 191 452C191 583.5 250 678 250 678H27.7539Z" />
                                                <path d="M30.508 20.5896C21.5794 14.4189 11.648 7.55723 0.503116 0.0105563C8.0698 11.1837 14.9155 21.091 21.0703 29.9942C49.3078 70.8509 63.4278 91.2869 63.4272 113.006C63.4278 134.69 49.3555 155.092 21.2122 195.813L21.0862 195.999C14.915 204.928 8.05273 214.86 0.506647 226.005C11.6816 218.44 21.5883 211.595 30.4915 205.439C71.3464 177.201 91.7824 163.081 113.501 163.081C135.187 163.079 155.588 177.152 196.309 205.297L196.497 205.42C205.425 211.592 215.356 218.456 226.5 226.002C218.935 214.827 212.09 204.92 205.935 196.016C177.698 155.16 163.576 134.726 163.576 113.006C163.576 91.3234 177.648 70.9203 205.792 30.199L205.918 30.0119C212.09 21.0839 218.952 11.1508 226.497 0.00820215C215.323 7.57253 205.417 14.4171 196.512 20.5731C155.657 48.8118 135.222 62.9323 113.502 62.9317C91.8183 62.9317 71.417 48.8582 30.6945 20.7161L30.508 20.5896Z" />
                                            </svg>
                                        </div>

                                        {/* <span className="font-advine text-2xl text-foreground">
                                            NoBadFonts
                                        </span> */}
                                    </Link>

                                    <button
                                        type="button"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="h-10 w-10 rounded-full flex items-center justify-center text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
                                        aria-label="Close menu"
                                    >
                                        <X size={25} strokeWidth={1.5} />
                                    </button>

                                </div>

                                {/* Navigation */}
                                <div className="px-6 md:px-7 pt-10 md:pt-12">

                                    <nav className="flex flex-col sm:flex-row sm:gap-4 justify-between sm:items-start">
                                        <div className="flex-1">
                                            {navLinks.map((link, index) => {
                                                const isActive = location.pathname === link.path;
                                                if (link.disabled) {
                                                    return (
                                                        <div key={link.path} className="opacity-40 cursor-not-allowed select-none">
                                                            <motion.div
                                                                initial={{ opacity: 0, x: 15 }}
                                                                animate={{ opacity: 1, x: 0 }}
                                                                transition={{ delay: index * 0.035, duration: 0.3 }}
                                                                className="flex sm:flex-row-reverse items-center justify-between sm:justify-end sm:gap-4 py-2 md:py-2.5"
                                                            >
                                                                <span className="font-inter-tight text-[2rem] sm:text-[2rem] leading-none text-muted/50 flex items-center">
                                                                    {link.name}
                                                                    <StatusBadge status={link.status} badge={link.badge} size="lg" />
                                                                </span>

                                                                <span className="text-muted/40 sm:hiddenz">
                                                                    {link.svg}
                                                                </span>
                                                            </motion.div>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <Link
                                                        key={link.path}
                                                        to={link.path}
                                                        onClick={async () => {
                                                            await Haptics.impact({
                                                                style: ImpactStyle.Light,
                                                            });

                                                            setMobileMenuOpen(false);
                                                        }}
                                                        className="group"
                                                    >
                                                        <motion.div
                                                            initial={{ opacity: 0, x: 15 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            transition={{ delay: index * 0.035, duration: 0.3 }}
                                                            className="flex items-center justify-betweenz gap-4 sm:gap-4 py-2 md:py-2.5"
                                                        >
                                                            <span className={cn("bg-foreground/10 p-2.5 rounded-lg", isActive ? "text-foreground" : "text-muted group-hover:text-foreground text-[16px]")}>
                                                                {link.svg}
                                                            </span>
                                                            <span
                                                                className={cn(
                                                                    "font-inter text-[22px] leading-none transition-colors duration-200 flex items-center",
                                                                    isActive ? "text-foreground" : "text-muted/60 group-hover:text-foreground"
                                                                )}
                                                            >
                                                                {link.name}
                                                                <StatusBadge status={link.status} badge={link.badge} size="lg" />
                                                            </span>
                                                        </motion.div>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                        <div className="mt-6 sm:mt-0 flex-1 sm:bg-card-background sm:px-4 sm:py-2 sm:rounded-3xl">
                                            {userLinks.map((link, index) => {
                                                const isActive = location.pathname === link.path;
                                                if (link.disabled) {
                                                    return (
                                                        <div key={link.path} className="opacity-40 cursor-not-allowed select-none">
                                                            <motion.div
                                                                initial={{ opacity: 0, x: 15 }}
                                                                animate={{ opacity: 1, x: 0 }}
                                                                transition={{ delay: index * 0.035, duration: 0.3 }}
                                                                className="flex items-center justify-between py-2 md:py-2.5"
                                                            >
                                                                <span className="font-inter-tight text-[2rem] sm:text-[2rem] leading-none text-muted/50 flex items-center">
                                                                    {link.name}
                                                                    {link.name === "Bag" && bagCount > 0 && (
                                                                        <span className="ml-2 text-lg bg-foreground/90 text-background tracking-normal px-2 py-0 rounded-full">
                                                                            {bagCount > 99 ? "99+" : bagCount} <span className='ml-1'>fonts</span>
                                                                        </span>
                                                                    )}
                                                                    <StatusBadge status={link.status} badge={link.badge} size="lg" />
                                                                </span>

                                                                <span className="text-muted/40">
                                                                    {link.svg}
                                                                </span>
                                                            </motion.div>
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <Link
                                                        key={link.path}
                                                        to={link.path}
                                                        onClick={async () => {
                                                            await Haptics.impact({
                                                                style: ImpactStyle.Light,
                                                            });

                                                            setMobileMenuOpen(false);
                                                        }}
                                                        className="group"
                                                    >
                                                        <motion.div
                                                            initial={{ opacity: 0, x: 15 }}
                                                            animate={{ opacity: 1, x: 0 }}
                                                            transition={{ delay: index * 0.035, duration: 0.3 }}
                                                            className="flex items-center justify-betweenz gap-4 py-2 md:py-2.5"
                                                        >
                                                            <span className={cn("bg-foreground/10 p-2.5 rounded-lg", isActive ? "text-foreground" : "text-muted group-hover:text-foreground text-[16px]")}>
                                                                {link.svg}
                                                            </span>
                                                            <span className={cn(
                                                                "font-inter text-[22px] leading-none transition-colors duration-200 flex items-center",
                                                                isActive ? "text-foreground" : "text-muted/60 group-hover:text-foreground"
                                                            )}>
                                                                {link.name}
                                                                {link.name === "Bag" && bagCount > 0 && (
                                                                    <span className="ml-2 text-lg bg-foreground/90 text-background tracking-normal px-2 py-0 rounded-full">
                                                                        {bagCount > 99 ? "99+" : bagCount} <span className='ml-1'>fonts</span>
                                                                    </span>
                                                                )}
                                                                <StatusBadge status={link.status} badge={link.badge} size="lg" />
                                                            </span>
                                                        </motion.div>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </nav>

                                    {/* Utilities */}
                                    {/* <div className="mt-6">
                                        <div className="grid grid-cols-1 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setMobileMenuOpen(false);
                                                    setSearchOpen(true);
                                                }}
                                                className="h-12 rounded-2xl bg-foreground/5 flex items-center justify-between px-4 text-sm hover:bg-foreground/10 transition-colors cursor-pointer"
                                            >
                                                <span className="flex items-center gap-2">
                                                    <Search size={17} />
                                                    Search
                                                </span>

                                                <span className="text-[10px] text-muted">
                                                    ⌘K
                                                </span>
                                            </button>

                                            <div className="flex items-center justify-between sm:justify-start gap-4 rounded-xl py-2.5 transition-colors text-foreground">
                                                <span className="font-inter-tight text-[2rem] sm:text-[2rem] md:text-[2rem] leading-none transition-colors duration-200 flex items-center">
                                                    Theme
                                                </span>

                                                <div className="sm:bg-card-background sm:aspect-square sm:h-full sm:p-3 flex justify-center items-center rounded-full">
                                                    <Switch />
                                                </div>
                                            </div>
                                        </div>
                                    </div> */}

                                    {/* Admin Controls for Mobile */}
                                    {profile?.role === 'admin' && (
                                        <div className="mt-6 rounded-3xl bg-card-background p-2">
                                            <button
                                                type="button"
                                                onClick={toggleAdminControls}
                                                className="flex w-full items-center justify-between px-4 py-3 rounded-2xl text-foreground hover:bg-foreground/5 transition-colors cursor-pointer"
                                            >
                                                <span className="flex items-center gap-3 font-inter-tight text-xl font-medium">
                                                    <ShieldAlert size={20} className={adminControlsEnabled ? "text-accent" : "text-muted"} />
                                                    Admin Controls
                                                </span>
                                                <div className={cn(
                                                    "w-11 h-6 rounded-full transition-colors duration-300 ease-in-out relative flex items-center p-0.5",
                                                    adminControlsEnabled ? "bg-accent" : "bg-foreground/20"
                                                )}>
                                                    <div className={cn(
                                                        "w-5 h-5 rounded-full bg-background shadow transition-transform duration-300 ease-in-out",
                                                        adminControlsEnabled ? "translate-x-5" : "translate-x-0"
                                                    )} />
                                                </div>
                                            </button>
                                        </div>
                                    )}

                                    {/* Account / Social Panel */}
                                    <div className="mt-6 mb-4 md:mb-5 rounded-3xl bg-card-background hover:bg-foreground/8 transition-colors duration-300 ease-in-out overflow-hidden">
                                        {user ? (
                                            <>
                                                {/* Profile */}
                                                <Link
                                                    to="/@me"
                                                    onClick={async () => {
                                                        await Haptics.impact({
                                                            style: ImpactStyle.Light,
                                                        });

                                                        setMobileMenuOpen(false);
                                                    }}
                                                    className="flex items-center gap-3 px-5 py-4 transition-colors"
                                                >
                                                    <div className="h-14 w-14 rounded-full overflow-hidden bg-foreground/10 flex items-center justify-center shrink-0">
                                                        {profile?.avatar_url ? (
                                                            <img
                                                                src={profile.avatar_url}
                                                                alt={profile?.full_name ? `${profile.full_name}'s avatar` : "User profile avatar"}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            <UserRound size={19} />
                                                        )}
                                                    </div>

                                                    <div className="min-w-0">
                                                        <p className="font-medium truncate">
                                                            {profile?.full_name || "Your profile"}
                                                        </p>

                                                        <p className="text-sm text-muted truncate">
                                                            {profile?.email || "Your email"}
                                                        </p>
                                                    </div>
                                                </Link>
                                            </>
                                        ) : (
                                            <>
                                                {/* Login */}
                                                <Link
                                                    to="/auth"
                                                    onClick={async () => {
                                                        await Haptics.impact({
                                                            style: ImpactStyle.Light,
                                                        });

                                                        setMobileMenuOpen(false);
                                                    }}
                                                    className="flex items-center justify-between px-5 py-5 font-medium hover:bg-foreground/5 transition-colors"
                                                >
                                                    <span>Sign in</span>
                                                    <span>→</span>
                                                </Link>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>

            {/* Cmd+K Search Modal */}
            < DocsSearchModal
                isOpen={searchOpen}
                onClose={() => setSearchOpen(false)}
            />
        </>
    );
}
