"use client";

import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { cn } from "../../lib/utils";
import { Type, Combine, Terminal, Users, Shield, Plus, Sun, Moon, UserRound, BookOpen, Search, X, Menu, ShieldAlert, LayoutDashboard, Bot, Heart, ShoppingBag, LogOut, History, HelpCircle } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "../../contexts/ThemeContext";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { useUpdate } from "../../contexts/UpdateContext";
import { Download } from "lucide-react";
import { Squircle } from "react-ios-corners";
import { useBag } from "../../contexts/BagContext";
import { DocsSearchModal } from "../docs/DocsSearchModal";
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

export default function Navbar() {
    const { user, profile, signOut } = useAuth();
    const { adminControlsEnabled, toggleAdminControls } = useAdminControls();
    const { theme, setTheme, toggleTheme } = useTheme();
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
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const desktopMenuRef = useRef<HTMLDivElement | null>(null);
    const profileMenuRef = useRef<HTMLDivElement | null>(null);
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

    // Reset search expanded and desktop popovers when navigating between pages
    useEffect(() => {
        setIsSearchExpanded(false);
        setDesktopMenuOpen(false);
        setProfileMenuOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!desktopMenuOpen && !profileMenuOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setDesktopMenuOpen(false);
                setProfileMenuOpen(false);
            }
        };
        const handleMouseDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (desktopMenuOpen && desktopMenuRef.current && !desktopMenuRef.current.contains(target)) {
                setDesktopMenuOpen(false);
            }
            if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(target)) {
                setProfileMenuOpen(false);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        document.addEventListener("mousedown", handleMouseDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            document.removeEventListener("mousedown", handleMouseDown);
        };
    }, [desktopMenuOpen, profileMenuOpen]);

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
                                        className="md:hidden relative h-10 w-10 flex items-center justify-center gap-1 rounded-xl bg-foreground/10 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all  duration-300 ease-in-out cursor-pointer group"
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
                                                "relative px-4 py-2 rounded-lg text-sm font-inter transition-colors duration-300 ease-in-out items-center gap-2 flex",
                                                isActive ? "bg-foreground/10 backdrop-blur-sm text-foreground font-semibold" : "hover:bg-foreground/10 hover:backdrop-blur-sm text-muted hover:text-foreground/80"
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
                                    className="relative h-10 w-10 flex items-center justify-center rounded-full bg-foreground/10 border border-border/20 text-foreground hover:bg-foreground/10 transition-all cursor-pointer group"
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
                                className="h-10 w-10 flex items-center justify-center rounded-full bg-foreground/10 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all cursor-pointer group"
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
                                    className="relative h-10 px-4 flex items-center justify-center gap-1 rounded-lg bg-foreground/10 backdrop-blur-3xl text-muted hover:text-foreground hover:bg-foreground/10 transition-all duration-300 ease-in-out cursor-pointer group"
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
                                                stroke-width="3"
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
                                className="relative h-10 w-10 flex items-center justify-center rounded-lg bg-foreground/10 backdrop-blur-3xl text-foreground hover:bg-foreground/12 transition-all cursor-pointer group"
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
                                    {/* <Link
                                        to="/@me"
                                        onClick={async () => {
                                            await Haptics.impact({ style: ImpactStyle.Light });
                                        }}
                                        className="flex md:hidden h-10 w-10 rounded-full bg-foreground/10 backdrop-blur-3xl border border-border/20 items-center justify-center text-foreground overflow-hidden hover:bg-foreground/20 hover:scale-105 transition-transform duration-300 ease-in-out"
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
                                    </Link> */}
                                    <div ref={profileMenuRef} className="relative">
                                        <button
                                            type="button"
                                            onClick={async () => {
                                                await Haptics.impact({ style: ImpactStyle.Light });
                                                setDesktopMenuOpen(false);
                                                setProfileMenuOpen((prev) => !prev);
                                            }}
                                            className={cn(
                                                "flex h-10 w-10 rounded-full bg-foreground/10 backdrop-blur-3xl border border-border/20 items-center justify-center text-foreground overflow-hidden hover:bg-foreground/20 hover:scale-105 transition-all duration-300 ease-in-out cursor-pointer",
                                                profileMenuOpen && "ring-2 ring-foreground/30 bg-foreground/20"
                                            )}
                                            aria-label="Open profile menu"
                                            aria-expanded={profileMenuOpen}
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
                                        </button>

                                        <AnimatePresence>
                                            {profileMenuOpen && (
                                                <motion.div
                                                    className="absolute right-0 top-full mt-2.5 z-50 w-72 overflow-hidden rounded-3xl border border-border/50 bg-card-background/95 backdrop-blur-2xl shadow-2xl"
                                                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                                                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                                >
                                                    <div className="p-3.5">
                                                        <div
                                                            // to="/@me"
                                                            // onClick={async () => {
                                                            //     await Haptics.impact({ style: ImpactStyle.Light });
                                                            //     setProfileMenuOpen(false);
                                                            // }}
                                                            className="flex items-center gap-3 rounded-2xl p-1.5 ztransition-colors zhover:bg-foreground/6"
                                                        >
                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/30 bg-foreground/10">
                                                                {profile?.avatar_url ? (
                                                                    <img
                                                                        src={profile.avatar_url}
                                                                        alt={profile?.full_name ? `${profile.full_name}'s avatar` : "Profile"}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <UserRound size={18} />
                                                                )}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-sm font-semibold text-foreground">
                                                                    {profile?.full_name || profile?.username || "Your Profile"}
                                                                </p>
                                                                <p className="truncate text-xs text-muted capitalize">
                                                                    {profile?.email || "email"}
                                                                </p>
                                                                {/* <p className="truncate text-xs text-muted capitalize">
                                                                    {profile?.role || "Member"}
                                                                </p> */}
                                                            </div>
                                                        </div>

                                                        <div className="mt-2.5 space-y-0.5">
                                                            {[
                                                                { name: "Profile", path: "/@me", icon: UserRound },
                                                                { name: "Favourites", path: "/@me/favourites", icon: Heart },
                                                                { name: "My Boards", path: "/@me/boards", icon: LayoutDashboard },
                                                                { name: "Bag", path: "/bag", icon: ShoppingBag, count: bagCount },
                                                                { name: "Connected Apps", path: "/settings/connected-apps", icon: Bot },
                                                                ...(profile?.role === "member" || profile?.role === "admin"
                                                                    ? [{ name: "Upload Font", path: "/upload", icon: Plus }]
                                                                    : []),
                                                                ...(profile?.role === "admin"
                                                                    ? [{ name: "Admin Dashboard", path: "/admin", icon: Shield }]
                                                                    : []),
                                                            ].map((item) => {
                                                                // const Icon = item.icon;
                                                                const isActive = location.pathname === item.path;
                                                                return (
                                                                    <Link
                                                                        key={item.path}
                                                                        to={item.path}
                                                                        onClick={async () => {
                                                                            await Haptics.impact({ style: ImpactStyle.Light });
                                                                            setProfileMenuOpen(false);
                                                                        }}
                                                                        className={cn(
                                                                            "group flex items-center justify-between gap-2.5 rounded-xl px-2 py-1.5 text-sm font-medium",
                                                                            isActive
                                                                                ? "bg-foreground/10 text-foreground"
                                                                                : "text-foreground/85 hover:bg-foreground/6 hover:text-foreground"
                                                                        )}
                                                                    >
                                                                        <div className="flex justify-between items-center gap-3 min-w-0 w-full">
                                                                            <span className={cn("font-inter-tight truncate text-[18px]",
                                                                                    isActive
                                                                                        ? "text-foreground"
                                                                                        : "text-muted group-hover:text-foreground"
                                                                                )}>
                                                                                {item.name}
                                                                            </span>
                                                                            {/* <div
                                                                                className={cn(
                                                                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                                                                                    isActive
                                                                                        ? "zbg-background text-foreground"
                                                                                        : "zbg-foreground/10 text-muted zgroup-hover:bg-foreground/0 group-hover:text-foreground"
                                                                                )}
                                                                            >
                                                                                <Icon size={18} />
                                                                            </div> */}
                                                                        </div>
                                                                        {typeof item.count === "number" && item.count > 0 && (
                                                                            <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[13px] font-medium text-muted">
                                                                                {item.count > 99 ? "99+" : item.count}
                                                                            </span>
                                                                        )}
                                                                    </Link>
                                                                );
                                                            })}
                                                        </div>

                                                        {profile?.role === "admin" && (
                                                            <div className="mt-2.5 border-t border-border/50 pt-2.5">
                                                                <div className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-[13px] font-medium text-foreground">
                                                                    <span className="flex items-center gap-3">
                                                                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-foreground/10 text-muted">
                                                                            <ShieldAlert size={15} />
                                                                        </span>
                                                                        <span>Admin Controls</span>
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={toggleAdminControls}
                                                                        aria-label="Toggle admin controls"
                                                                        className={cn(
                                                                            "relative flex h-5 w-9 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-300 ease-in-out",
                                                                            adminControlsEnabled ? "bg-accent" : "bg-foreground/20"
                                                                        )}
                                                                    >
                                                                        <div
                                                                            className={cn(
                                                                                "h-4 w-4 rounded-full bg-background shadow transition-transform duration-300 ease-in-out",
                                                                                adminControlsEnabled ? "translate-x-4" : "translate-x-0"
                                                                            )}
                                                                        />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}

                                                        <div className="mt-3 flex items-center justify-between border-t border-border/50 pt-3 px-1">
                                                            <div className="inline-flex items-center gap-0.5 rounded-xl border border-border/40 bg-foreground/10 p-0.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        await Haptics.impact({ style: ImpactStyle.Light });
                                                                        setTheme("light");
                                                                    }}
                                                                    aria-label="Light theme"
                                                                    className={cn(
                                                                        "flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer",
                                                                        theme === "light"
                                                                            ? "bg-foreground/15 text-foreground shadow-xs"
                                                                            : "text-muted hover:text-foreground"
                                                                    )}
                                                                >
                                                                    <Sun size={14} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        await Haptics.impact({ style: ImpactStyle.Light });
                                                                        setTheme("dark");
                                                                    }}
                                                                    aria-label="Dark theme"
                                                                    className={cn(
                                                                        "flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer",
                                                                        theme === "dark"
                                                                            ? "bg-foreground/15 text-foreground shadow-xs"
                                                                            : "text-muted hover:text-foreground"
                                                                    )}
                                                                >
                                                                    <Moon size={14} />
                                                                </button>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    await Haptics.impact({ style: ImpactStyle.Light });
                                                                    setProfileMenuOpen(false);
                                                                    await signOut();
                                                                    navigate("/");
                                                                }}
                                                                className="flex items-center gap-1.5 rounded-lg px-2.5 h-7 text-xs font-medium text-muted transition-colors hover:bg-warning/8 hover:text-warning cursor-pointer"
                                                            >
                                                                <LogOut size={14} />
                                                                <span>Log out</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </>
                            ) : (
                                <div className="bg-foreground hover:bg-muted rounded-lg transition-colors duration-300 ease-in-out"
                                >
                                    <Link
                                        to="/auth"
                                        className="flex items-center justify-center text-background px-5 py-2 rounded-full font-bold text-sm"
                                    >
                                        Login
                                    </Link>
                                </div>
                            )}

                            <div ref={desktopMenuRef} className="relative">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        await Haptics.impact({
                                            style: ImpactStyle.Light,
                                        });
                                        setProfileMenuOpen(false);
                                        setDesktopMenuOpen((prev) => !prev);
                                    }}
                                    className={`flex h-10 w-10 rounded-lg bg-foreground/10 backdrop-blur-3xl border border-border/20 items-center justify-center text-foreground overflow-hidden hover:bg-foreground/20 transition-transform duration-300 ease-in-out cursor-pointer ${desktopMenuOpen ? "-rotate-90" : ""}`}
                                    aria-label="Open navigation menu"
                                    aria-expanded={desktopMenuOpen}
                                >
                                    {desktopMenuOpen ? (
                                        <X className="w-5 h-5 rotate-90" />
                                    ) : (
                                        <Menu className="w-5 h-5" />
                                    )}
                                </button>

                                <AnimatePresence>
                                    {desktopMenuOpen && (
                                        <motion.div
                                            className="absolute right-0 top-full mt-2.5 z-50 w-62 overflow-hidden rounded-3xl border border-border/50 bg-card-background/95 backdrop-blur-2xl shadow-2xl"
                                            initial={{ opacity: 0, y: -8, scale: 0.98 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: -8, scale: 0.98 }}
                                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                                        >
                                            <div className="max-h-[calc(100vh-6rem)] overflow-y-auto p-3.5">
                                                {[
                                                    {
                                                        title: "Explore",
                                                        items: [
                                                            { name: "Fonts", path: "/fonts", icon: Type },
                                                            { name: "Pairing", path: "/pairing", icon: Combine },
                                                            { name: "Boards", path: "/boards", icon: LayoutDashboard },
                                                            // { name: "Moods", path: "/moods", icon: Palette },
                                                        ],
                                                    },
                                                    {
                                                        title: "Tools",
                                                        items: [
                                                            { name: "CLI", path: "/cli", icon: Terminal, badge: "NEW" },
                                                            // { name: "Playground", path: "/playground", icon: Sparkles },
                                                            // { name: "Type Swap", path: "/type-swap", icon: Repeat },
                                                        ],
                                                    },
                                                    {
                                                        title: "Resources",
                                                        items: [
                                                            { name: "Docs", path: "/docs", icon: BookOpen },
                                                            // { name: "About", path: "/about", icon: Info },
                                                            { name: "Changelog", path: "/changelog", icon: History },
                                                            { name: "Support", path: "/support", icon: HelpCircle },
                                                            ...(profile?.role === "member" || profile?.role === "admin"
                                                                ? [
                                                                    { name: "Members", path: "/members", icon: Users },
                                                                    { name: "Upload", path: "/upload", icon: Plus },
                                                                    { name: "Admin", path: "/admin", icon: ShieldAlert },
                                                                ]
                                                                : []),
                                                        ],
                                                    },
                                                ].map((section, idx) => (
                                                    <div key={section.title} className={idx > 0 ? "mt-6.5" : ""}>
                                                        <p className="px-2 pb-1.5 text-[13px] font-inter-tight font-semibold uppercase tracking-wider text-muted/60">
                                                            {section.title}
                                                        </p>
                                                        <div className="space-y-0.5">
                                                            {section.items.map((item) => {
                                                                // const Icon = item.icon;
                                                                const isActive = location.pathname === item.path;
                                                                return (
                                                                    <Link
                                                                        key={item.path}
                                                                        to={item.path}
                                                                        onClick={async () => {
                                                                            await Haptics.impact({ style: ImpactStyle.Light });
                                                                            setDesktopMenuOpen(false);
                                                                        }}
                                                                        className={cn(
                                                                            "group flex items-center justify-between gap-2.5 rounded-xl px-2 py-1.5 text-sm font-medium transition-colors",
                                                                            isActive
                                                                                ? "bg-foreground/10 text-foreground"
                                                                                : "text-foreground/85 hover:bg-foreground/6 hover:text-foreground"
                                                                        )}
                                                                    >
                                                                        <div className="flex justify-between items-center gap-3 min-w-0 w-full">
                                                                            <span className={cn("font-inter-tight truncate text-[18px]",
                                                                            isActive
                                                                                ? "text-foreground"
                                                                                : "text-muted group-hover:text-foreground"
                                                                        )}>
                                                                                {item.name}
                                                                            </span>
                                                                            {/* <div
                                                                                className={cn(
                                                                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                                                                                    isActive
                                                                                        ? "zbg-background text-foreground"
                                                                                        : "zbg-background text-muted zgroup-hover:bg-foreground/12 group-hover:text-foreground"
                                                                                )}
                                                                            >
                                                                                <Icon size={18} />
                                                                            </div> */}
                                                                        </div>
                                                                        {/* {item.badge && <StatusBadge badge={item.badge} size="sm" />} */}
                                                                    </Link>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}

                                                {inDocs && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setDesktopMenuOpen(false);
                                                            setSearchOpen(true);
                                                        }}
                                                        className="mt-2 flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-sm font-medium text-foreground/85 hover:bg-foreground/6 hover:text-foreground transition-colors cursor-pointer"
                                                    >
                                                        <span className="flex items-center gap-3">
                                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-foreground/10 text-muted">
                                                                <Search size={15} />
                                                            </span>
                                                            <span className="font-inter-tight truncate text-[15px] text-foreground">Docs Search</span>
                                                        </span>
                                                        <kbd className="rounded-md bg-foreground/10 px-1.5 py-1 text-[12px] text-muted">
                                                            ⌘K
                                                        </kbd>
                                                    </button>
                                                )}

                                                <div className="my-3.5 h-px bg-border/50" />

                                                <div className="zgrid zgrid-cols-2 flex flex-wrap gap-x-3 gap-y-1.5 pl-2 pr-10 text-2xs text-muted">
                                                    {[
                                                        { label: "Terms", path: "/legal/terms" },
                                                        { label: "Privacy policy", path: "/legal/privacy" },
                                                        { label: "Cookies", path: "/legal/cookies" },
                                                        { label: "DMCA", path: "/legal/dmca" },
                                                    ].map((legal) => (
                                                        <Link
                                                            key={legal.path}
                                                            to={legal.path}
                                                            onClick={() => setDesktopMenuOpen(false)}
                                                            className="truncate py-0.5 transition-colors hover:text-foreground"
                                                        >
                                                            {legal.label}
                                                        </Link>
                                                    ))}
                                                </div>

                                                <div className="mt-3.5 flex items-center justify-between pl-2 zpr-19 py-3">
                                                    <div className="flex flex-wrap items-center gap-6 text-muted">
                                                        <a
                                                            href="https://x.com/NoBadFonts"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            aria-label="Follow us on X"
                                                            className="transition-colors hover:text-foreground"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                                <path fill="currentColor" d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584l-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
                                                            </svg>
                                                        </a>
                                                        <a
                                                            href="https://www.instagram.com/nobadfonts2026"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            aria-label="Follow us on Instagram"
                                                            className="transition-colors hover:text-foreground"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                                <path fill="currentColor" d="M12 2.163c3.204 0 3.584.012 4.85.07c3.252.148 4.771 1.691 4.919 4.919c.058 1.265.069 1.645.069 4.849s-.011 3.584-.069 4.849c-.149 3.225-1.664 4.771-4.919 4.919c-1.266.058-1.644.07-4.85.07s-3.584-.012-4.849-.07c-3.26-.149-4.771-1.699-4.919-4.92c-.058-1.265-.07-1.644-.07-4.849s.012-3.584.07-4.849c.149-3.227 1.664-4.771 4.919-4.919c1.266-.057 1.645-.069 4.849-.069M12 0C8.741 0 8.333.014 7.053.072C2.695.272.273 2.69.073 7.052C.014 8.333 0 8.741 0 12s.014 3.668.072 4.948c.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24s3.668-.014 4.948-.072c4.354-.2 6.782-2.618 6.979-6.98c.059-1.28.073-1.689.073-4.948s-.014-3.667-.072-4.947c-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0m0 5.838a6.162 6.162 0 1 0 0 12.324a6.162 6.162 0 0 0 0-12.324M12 16a4 4 0 1 1 0-8a4 4 0 0 1 0 8m6.406-11.845a1.44 1.44 0 1 0 0 2.881a1.44 1.44 0 0 0 0-2.881" />
                                                            </svg>
                                                        </a>
                                                        <a
                                                            href="https://github.com/Bismay-exe/nobadfonts"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            aria-label="GitHub repository"
                                                            className="transition-colors hover:text-foreground"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                                <path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12c0 5.303 3.438 9.8 8.205 11.385c.6.113.82-.258.82-.577c0-.285-.01-1.04-.015-2.04c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.07 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.76-1.605c-2.665-.3-5.466-1.332-5.466-5.93c0-1.31.465-2.38 1.235-3.22c-.135-.303-.54-1.523.105-3.176c0 0 1.005-.322 3.3 1.23c.96-.267 1.98-.399 3-.405c1.02.006 2.04.138 3 .405c2.28-1.552 3.285-1.23 3.285-1.23c.645 1.653.24 2.873.12 3.176c.765.84 1.23 1.91 1.23 3.22c0 4.61-2.805 5.625-5.475 5.92c.42.36.81 1.096.81 2.22c0 1.606-.015 2.896-.015 3.286c0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                                                            </svg>
                                                        </a>
                                                        <a
                                                            href="https://bsky.app/profile/nobadfonts.bsky.social"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            aria-label="Follow us on Bluesky"
                                                            className="transition-colors hover:text-foreground"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                                <path fill="currentColor" d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565C.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479c.815 2.736 3.713 3.66 6.383 3.364q.204-.03.415-.056q-.207.033-.415.056c-3.912.58-7.387 2.005-2.83 7.078c5.013 5.19 6.87-1.113 7.823-4.308c.953 3.195 2.05 9.271 7.733 4.308c4.267-4.308 1.172-6.498-2.74-7.078a9 9 0 0 1-.415-.056q.21.026.415.056c2.67.297 5.568-.628 6.383-3.364c.246-.828.624-5.79.624-6.478c0-.69-.139-1.861-.902-2.206c-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8" />
                                                            </svg>
                                                        </a>
                                                        <a
                                                            href="https://www.threads.com/@nobadfonts2026"
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            aria-label="Follow us on Threads"
                                                            className="transition-colors hover:text-foreground"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24">
                                                                <path fill="currentColor" d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098c1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015c-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164c1.43 1.783 3.631 2.698 6.54 2.717c2.623-.02 4.358-.631 5.8-2.045c1.647-1.613 1.618-3.593 1.09-4.798c-.31-.71-.873-1.3-1.634-1.75c-.192 1.352-.622 2.446-1.284 3.272c-.886 1.102-2.14 1.704-3.73 1.79c-1.202.065-2.361-.218-3.259-.801c-1.063-.689-1.685-1.74-1.752-2.964c-.065-1.19.408-2.285 1.33-3.082c.88-.76 2.119-1.207 3.583-1.291a13.9 13.9 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757c-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.18c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388q.163.07.321.142c1.49.7 2.58 1.761 3.154 3.07c.797 1.82.871 4.79-1.548 7.158c-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69q-.362 0-.739.021c-1.836.103-2.98.946-2.916 2.143c.067 1.256 1.452 1.839 2.784 1.767c1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221" />
                                                            </svg>
                                                        </a>

                                                        {/* <button
                                                            type="button"
                                                            onClick={async () => {
                                                                await Haptics.impact({ style: ImpactStyle.Light });
                                                                toggleTheme();
                                                            }}
                                                            aria-label="Toggle theme"
                                                            className="flex items-center justify-center rounded-lg text-muted transition-colors hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                                                        >
                                                            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
                                                        </button> */}
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            {/* <button
                                type="button"
                                onClick={async () => {
                                    await Haptics.impact({ style: ImpactStyle.Light });
                                    setMobileMenuOpen((prev) => !prev);
                                }}
                                className={`md:hidden relative h-10 w-10 zflex items-center justify-center rounded-xl bg-foreground/10 backdrop-blur-3xl text-foreground hover:bg-foreground/10 transition-all duration-300 cursor-pointer ${mobileMenuOpen ? "-rotate-45" : ""}`}
                                aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
                                aria-expanded={mobileMenuOpen}
                            >
                                {mobileMenuOpen ? (
                                    <X className="w-5 h-5 rotate-45" />
                                ) : (
                                    <Menu className="w-5 h-5" />
                                )}
                            </button> */}
                            {/* </>
                            )} */}
                        </div>

                    </div>
                </div>
            </nav >

            {/* Cmd+K Search Modal */}
            < DocsSearchModal
                isOpen={searchOpen}
                onClose={() => setSearchOpen(false)}
            />
        </>
    );
}
