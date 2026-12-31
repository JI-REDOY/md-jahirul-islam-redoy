"use client";

import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { flushSync } from "react-dom";
import {
    DarkColor,
    DEFAULT_DARK_COLOR,
    DEFAULT_LIGHT_COLOR,
    DEFAULT_THEME_MODE,
    LightColor,
    sanitizeDarkColor,
    sanitizeLightColor,
    sanitizeThemeDefaults,
    THEME_DEFAULT_KEYS,
    THEME_STORAGE_KEYS,
    ThemeColor,
    ThemeDefaults,
    ThemeMode,
} from "@/lib/theme-registry";
import { subscribePortfolioUpdates } from "@/lib/live-sync";

export type Mode = ThemeMode;
export type Color = ThemeColor;
export type { DarkColor, LightColor };

export interface ThemeTransitionOrigin {
    x: number;
    y: number;
}

interface ThemeContextType {
    mode: Mode;
    color: Color;
    defaultMode: Mode;
    defaultDarkColor: DarkColor;
    defaultLightColor: LightColor;
    setMode: (mode: Mode, origin?: ThemeTransitionOrigin) => void;
    setColor: (color: Color) => void;
    toggleMode: (origin?: ThemeTransitionOrigin) => void;
    previewTheme: (mode: Mode, color: Color, origin?: ThemeTransitionOrigin) => void;
    resetToDefault: (origin?: ThemeTransitionOrigin) => void;
    syncDefaults: (next: ThemeDefaults, animate?: boolean) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

interface ThemeProviderProps {
    children: React.ReactNode;
    defaultMode?: Mode;
    defaultDarkColor?: DarkColor;
    defaultLightColor?: LightColor;
}

type ViewTransitionLike = {
    ready: Promise<void>;
    finished: Promise<void>;
};

type DocumentWithVT = Document & {
    startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

function readEffectiveFromStorage(defaults: ThemeDefaults): {
    mode: Mode;
    color: Color;
} {
    const storedMode = localStorage.getItem(THEME_STORAGE_KEYS.mode);
    const nextMode: Mode =
        storedMode === "light" || storedMode === "dark" ? storedMode : defaults.mode;
    const nextColor: Color =
        nextMode === "dark"
            ? sanitizeDarkColor(
                  localStorage.getItem(THEME_STORAGE_KEYS.dark),
                  defaults.darkColor
              )
            : sanitizeLightColor(
                  localStorage.getItem(THEME_STORAGE_KEYS.light),
                  defaults.lightColor
              );
    return { mode: nextMode, color: nextColor };
}

function reconcileDefaultKeys(defaults: ThemeDefaults): {
    changed: boolean;
    modeChanged: boolean;
} {
    let modeChanged = false;
    let changed = false;

    const prevMode = localStorage.getItem(THEME_DEFAULT_KEYS.mode);
    const prevDark = localStorage.getItem(THEME_DEFAULT_KEYS.dark);
    const prevLight = localStorage.getItem(THEME_DEFAULT_KEYS.light);

    if (prevMode !== defaults.mode) {
        localStorage.removeItem(THEME_STORAGE_KEYS.mode);
        localStorage.setItem(THEME_DEFAULT_KEYS.mode, defaults.mode);
        modeChanged = true;
        changed = true;
    }
    if (prevDark !== defaults.darkColor) {
        localStorage.removeItem(THEME_STORAGE_KEYS.dark);
        localStorage.setItem(THEME_DEFAULT_KEYS.dark, defaults.darkColor);
        changed = true;
    }
    if (prevLight !== defaults.lightColor) {
        localStorage.removeItem(THEME_STORAGE_KEYS.light);
        localStorage.setItem(THEME_DEFAULT_KEYS.light, defaults.lightColor);
        changed = true;
    }

    return { changed, modeChanged };
}

export const ThemeProvider = ({
    children,
    defaultMode = DEFAULT_THEME_MODE,
    defaultDarkColor = DEFAULT_DARK_COLOR,
    defaultLightColor = DEFAULT_LIGHT_COLOR,
}: ThemeProviderProps) => {
    const propDefaults: ThemeDefaults = {
        mode: defaultMode === "light" ? "light" : "dark",
        darkColor: sanitizeDarkColor(defaultDarkColor, DEFAULT_DARK_COLOR),
        lightColor: sanitizeLightColor(defaultLightColor, DEFAULT_LIGHT_COLOR),
    };

    const [activeDefaults, setActiveDefaults] = useState<ThemeDefaults>(propDefaults);
    const [mode, setModeState] = useState<Mode>(propDefaults.mode);
    const [color, setColorState] = useState<Color>(
        propDefaults.mode === "light" ? propDefaults.lightColor : propDefaults.darkColor
    );

    const defaultsRef = useRef<ThemeDefaults>(propDefaults);
    const modeRef = useRef<Mode>(propDefaults.mode);
    const colorRef = useRef<Color>(
        propDefaults.mode === "light" ? propDefaults.lightColor : propDefaults.darkColor
    );
    const hydratedRef = useRef(false);
    const vtSeqRef = useRef(0);
    const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const writeThemeAttr = useCallback((nextMode: Mode, nextColor: Color) => {
        document.documentElement.setAttribute("data-theme", `${nextMode}-${nextColor}`);
    }, []);

    const runSurfaceFade = useCallback((durationMs: number, applyFn: () => void) => {
        const root = document.documentElement;
        if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
        root.setAttribute("data-theme-transitioning", "true");
        applyFn();
        fadeTimerRef.current = setTimeout(() => {
            fadeTimerRef.current = null;
            root.removeAttribute("data-theme-transitioning");
        }, durationMs);
    }, []);

    const runThemeTransition = useCallback(
        (
            applyFn: () => void,
            options?: { modeChanged?: boolean; origin?: ThemeTransitionOrigin }
        ) => {
            if (typeof window === "undefined") {
                applyFn();
                return;
            }

            const reducedMotion = window.matchMedia?.(
                "(prefers-reduced-motion: reduce)"
            ).matches;

            if (reducedMotion) {
                runSurfaceFade(240, applyFn);
                return;
            }

            const doc = document as DocumentWithVT;
            if (typeof doc.startViewTransition === "function") {
                const isModeSwitch = Boolean(options?.modeChanged);
                const seq = ++vtSeqRef.current;
                const root = document.documentElement;
                root.classList.add("theme-vt-active");

                try {
                    const transition = doc.startViewTransition(() => {
                        flushSync(applyFn);
                    });

                    transition.ready
                        .then(() => {
                            if (seq !== vtSeqRef.current) return;
                            if (isModeSwitch) {
                                const originX =
                                    options?.origin?.x ??
                                    Math.max(48, window.innerWidth - 96);
                                const originY = options?.origin?.y ?? 30;
                                const endRadius = Math.hypot(
                                    Math.max(originX, window.innerWidth - originX),
                                    Math.max(originY, window.innerHeight - originY)
                                );
                                root.animate(
                                    {
                                        clipPath: [
                                            `circle(0px at ${originX}px ${originY}px)`,
                                            `circle(${endRadius}px at ${originX}px ${originY}px)`,
                                        ],
                                    },
                                    {
                                        duration: 380,
                                        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                                        pseudoElement: "::view-transition-new(root)",
                                    }
                                );
                            } else {
                                // Silky GPU crossfade for accent swatches — ZERO 1,500-node DOM reflow lag!
                                root.animate(
                                    { opacity: [0, 1] },
                                    {
                                        duration: 240,
                                        easing: "cubic-bezier(0.23, 1, 0.32, 1)",
                                        pseudoElement: "::view-transition-new(root)",
                                    }
                                );
                            }
                        })
                        .catch(() => {
                            // Interrupted view transition — safely ignored
                        });

                    transition.finished
                        .catch(() => {
                            // Interrupted view transition — safely ignored
                        })
                        .finally(() => {
                            if (seq === vtSeqRef.current) {
                                root.classList.remove("theme-vt-active");
                            }
                        });
                    return;
                } catch {
                    root.classList.remove("theme-vt-active");
                }
            }

            runSurfaceFade(260, applyFn);
        },
        [runSurfaceFade]
    );

    const commitTheme = useCallback(
        (
            nextMode: Mode,
            nextColor: Color,
            options?: { animate?: boolean; origin?: ThemeTransitionOrigin }
        ) => {
            const modeChanged = nextMode !== modeRef.current;
            const colorChanged = nextColor !== colorRef.current;
            if (!modeChanged && !colorChanged) return;

            const applyFn = () => {
                modeRef.current = nextMode;
                colorRef.current = nextColor;
                setModeState(nextMode);
                setColorState(nextColor);
                writeThemeAttr(nextMode, nextColor);
            };

            if (options?.animate === false) {
                applyFn();
            } else {
                runThemeTransition(applyFn, {
                    modeChanged,
                    origin: options?.origin,
                });
            }
        },
        [runThemeTransition, writeThemeAttr]
    );

    const syncDefaults = useCallback(
        (rawNext: ThemeDefaults, animate = true) => {
            const next = sanitizeThemeDefaults(rawNext);
            defaultsRef.current = next;
            setActiveDefaults((prev) =>
                prev.mode === next.mode &&
                prev.darkColor === next.darkColor &&
                prev.lightColor === next.lightColor
                    ? prev
                    : next
            );

            try {
                reconcileDefaultKeys(next);
                const resolved = readEffectiveFromStorage(next);
                commitTheme(resolved.mode, resolved.color, { animate });
            } catch {
                const fallbackColor =
                    next.mode === "light" ? next.lightColor : next.darkColor;
                commitTheme(next.mode, fallbackColor, { animate });
            }
        },
        [commitTheme]
    );

    // Sync initial storage/defaults on mount and whenever SSR server props update via router.refresh().
    useEffect(() => {
        const next: ThemeDefaults = {
            mode: defaultMode === "light" ? "light" : "dark",
            darkColor: sanitizeDarkColor(defaultDarkColor, DEFAULT_DARK_COLOR),
            lightColor: sanitizeLightColor(defaultLightColor, DEFAULT_LIGHT_COLOR),
        };
        const shouldAnimate = hydratedRef.current;
        const rafId = requestAnimationFrame(() => {
            hydratedRef.current = true;
            syncDefaults(next, shouldAnimate);
        });
        return () => cancelAnimationFrame(rafId);
    }, [defaultMode, defaultDarkColor, defaultLightColor, syncDefaults]);

    // Instant cross-tab live sync whenever Admin Studio saves a new Default Visitor Theme.
    useEffect(() => {
        return subscribePortfolioUpdates((payload) => {
            if (!payload.themeDefaults) return;
            syncDefaults(payload.themeDefaults, true);
        });
    }, [syncDefaults]);

    useEffect(() => {
        return () => {
            if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
        };
    }, []);

    const setMode = useCallback(
        (newMode: Mode, origin?: ThemeTransitionOrigin) => {
            const defs = defaultsRef.current;
            const newColor: Color =
                newMode === "dark"
                    ? sanitizeDarkColor(
                          localStorage.getItem(THEME_STORAGE_KEYS.dark),
                          defs.darkColor
                      )
                    : sanitizeLightColor(
                          localStorage.getItem(THEME_STORAGE_KEYS.light),
                          defs.lightColor
                      );

            localStorage.setItem(THEME_STORAGE_KEYS.mode, newMode);
            commitTheme(newMode, newColor, { animate: true, origin });
        },
        [commitTheme]
    );

    const setColor = useCallback(
        (newColor: Color) => {
            const curMode = modeRef.current;
            localStorage.setItem(
                curMode === "dark" ? THEME_STORAGE_KEYS.dark : THEME_STORAGE_KEYS.light,
                newColor
            );
            commitTheme(curMode, newColor, { animate: true });
        },
        [commitTheme]
    );

    const toggleMode = useCallback(
        (origin?: ThemeTransitionOrigin) => {
            setMode(modeRef.current === "dark" ? "light" : "dark", origin);
        },
        [setMode]
    );

    const previewTheme = useCallback(
        (nextMode: Mode, nextColor: Color, origin?: ThemeTransitionOrigin) => {
            const defs = defaultsRef.current;
            localStorage.removeItem(THEME_STORAGE_KEYS.mode);
            localStorage.removeItem(THEME_STORAGE_KEYS.dark);
            localStorage.removeItem(THEME_STORAGE_KEYS.light);
            localStorage.setItem(THEME_DEFAULT_KEYS.mode, defs.mode);
            localStorage.setItem(THEME_DEFAULT_KEYS.dark, defs.darkColor);
            localStorage.setItem(THEME_DEFAULT_KEYS.light, defs.lightColor);
            commitTheme(nextMode, nextColor, { animate: true, origin });
        },
        [commitTheme]
    );

    const resetToDefault = useCallback(
        (origin?: ThemeTransitionOrigin) => {
            const defs = defaultsRef.current;
            localStorage.removeItem(THEME_STORAGE_KEYS.mode);
            localStorage.removeItem(THEME_STORAGE_KEYS.dark);
            localStorage.removeItem(THEME_STORAGE_KEYS.light);
            localStorage.setItem(THEME_DEFAULT_KEYS.mode, defs.mode);
            localStorage.setItem(THEME_DEFAULT_KEYS.dark, defs.darkColor);
            localStorage.setItem(THEME_DEFAULT_KEYS.light, defs.lightColor);
            const nextColor: Color =
                defs.mode === "light" ? defs.lightColor : defs.darkColor;
            commitTheme(defs.mode, nextColor, { animate: true, origin });
        },
        [commitTheme]
    );

    return (
        <ThemeContext.Provider
            value={{
                mode,
                color,
                defaultMode: activeDefaults.mode,
                defaultDarkColor: activeDefaults.darkColor,
                defaultLightColor: activeDefaults.lightColor,
                setMode,
                setColor,
                toggleMode,
                previewTheme,
                resetToDefault,
                syncDefaults,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error("useTheme must be used inside ThemeProvider");
    }
    return context;
};
