"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
    DarkColor,
    DEFAULT_DARK_COLOR,
    DEFAULT_LIGHT_COLOR,
    DEFAULT_THEME_MODE,
    LightColor,
    sanitizeDarkColor,
    sanitizeLightColor,
    THEME_STORAGE_KEYS,
    ThemeColor,
    ThemeMode,
} from "@/lib/theme-registry";

export type Mode = ThemeMode;
export type Color = ThemeColor;
export type { DarkColor, LightColor };

interface ThemeContextType {
    mode: Mode;
    color: Color;
    defaultMode: Mode;
    defaultDarkColor: DarkColor;
    defaultLightColor: LightColor;
    setMode: (mode: Mode) => void;
    setColor: (color: Color) => void;
    toggleMode: () => void;
    previewTheme: (mode: Mode, color: Color) => void;
    resetToDefault: () => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

interface ThemeProviderProps {
    children: React.ReactNode;
    defaultMode?: Mode;
    defaultDarkColor?: DarkColor;
    defaultLightColor?: LightColor;
}

export const ThemeProvider = ({
    children,
    defaultMode = DEFAULT_THEME_MODE,
    defaultDarkColor = DEFAULT_DARK_COLOR,
    defaultLightColor = DEFAULT_LIGHT_COLOR,
}: ThemeProviderProps) => {
    const safeDefDark = sanitizeDarkColor(defaultDarkColor, DEFAULT_DARK_COLOR);
    const safeDefLight = sanitizeLightColor(defaultLightColor, DEFAULT_LIGHT_COLOR);
    const safeDefMode: Mode = defaultMode === "light" ? "light" : "dark";

    const [mode, setModeState] = useState<Mode>(safeDefMode);
    const [color, setColorState] = useState<Color>(
        safeDefMode === "light" ? safeDefLight : safeDefDark
    );

    useEffect(() => {
        const rafId = requestAnimationFrame(() => {
            const storedMode = localStorage.getItem(THEME_STORAGE_KEYS.mode);
            const initialMode: Mode =
                storedMode === "light" || storedMode === "dark"
                    ? storedMode
                    : safeDefMode;
            const initialColor: Color =
                initialMode === "dark"
                    ? sanitizeDarkColor(localStorage.getItem(THEME_STORAGE_KEYS.dark), safeDefDark)
                    : sanitizeLightColor(localStorage.getItem(THEME_STORAGE_KEYS.light), safeDefLight);

            setModeState(initialMode);
            setColorState(initialColor);
            document.documentElement.setAttribute(
                "data-theme",
                `${initialMode}-${initialColor}`
            );
        });
        return () => cancelAnimationFrame(rafId);
    }, [safeDefDark, safeDefLight, safeDefMode]);

    const applyTheme = useCallback((newMode: Mode, newColor: Color) => {
        document.documentElement.setAttribute("data-theme", `${newMode}-${newColor}`);
    }, []);

    const setMode = useCallback(
        (newMode: Mode) => {
            const newColor: Color =
                newMode === "dark"
                    ? sanitizeDarkColor(localStorage.getItem(THEME_STORAGE_KEYS.dark), safeDefDark)
                    : sanitizeLightColor(localStorage.getItem(THEME_STORAGE_KEYS.light), safeDefLight);

            setModeState(newMode);
            setColorState(newColor);
            localStorage.setItem(THEME_STORAGE_KEYS.mode, newMode);
            applyTheme(newMode, newColor);
        },
        [applyTheme, safeDefDark, safeDefLight]
    );

    const setColor = useCallback(
        (newColor: Color) => {
            setColorState(newColor);
            localStorage.setItem(
                mode === "dark" ? THEME_STORAGE_KEYS.dark : THEME_STORAGE_KEYS.light,
                newColor
            );
            applyTheme(mode, newColor);
        },
        [applyTheme, mode]
    );

    const toggleMode = useCallback(() => {
        setMode(mode === "dark" ? "light" : "dark");
    }, [mode, setMode]);

    const previewTheme = useCallback(
        (nextMode: Mode, nextColor: Color) => {
            localStorage.removeItem(THEME_STORAGE_KEYS.mode);
            localStorage.removeItem(THEME_STORAGE_KEYS.dark);
            localStorage.removeItem(THEME_STORAGE_KEYS.light);
            setModeState(nextMode);
            setColorState(nextColor);
            applyTheme(nextMode, nextColor);
        },
        [applyTheme]
    );

    const resetToDefault = useCallback(() => {
        localStorage.removeItem(THEME_STORAGE_KEYS.mode);
        localStorage.removeItem(THEME_STORAGE_KEYS.dark);
        localStorage.removeItem(THEME_STORAGE_KEYS.light);
        const nextColor: Color = safeDefMode === "light" ? safeDefLight : safeDefDark;
        setModeState(safeDefMode);
        setColorState(nextColor);
        applyTheme(safeDefMode, nextColor);
    }, [applyTheme, safeDefDark, safeDefLight, safeDefMode]);

    return (
        <ThemeContext.Provider
            value={{
                mode,
                color,
                defaultMode: safeDefMode,
                defaultDarkColor: safeDefDark,
                defaultLightColor: safeDefLight,
                setMode,
                setColor,
                toggleMode,
                previewTheme,
                resetToDefault,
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
