"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Mode = "dark" | "light";

export type DarkColor = "burgundy" | "matcha" | "sky" | "yellow" | "purple" | "titanium" | "lime" | "emerald" | "copper";
export type LightColor = "burgundy" | "matcha" | "sky" | "yellow" | "purple" | "obsidian" | "emerald" | "copper";
export type Color = DarkColor | LightColor;

interface ThemeContextType {
    mode: Mode;
    color: Color;
    setMode: (mode: Mode) => void;
    setColor: (color: Color) => void;
    toggleMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

const DEFAULT_DARK_COLOR: DarkColor = "burgundy";
const DEFAULT_LIGHT_COLOR: LightColor = "burgundy";

const STORAGE_MODE_KEY = "jiredoy-v4-mode";
const STORAGE_DARK_KEY = "jiredoy-v4-dark-color";
const STORAGE_LIGHT_KEY = "jiredoy-v4-light-color";

const VALID_DARK = new Set<string>(["burgundy", "matcha", "sky", "yellow", "purple", "titanium", "lime", "emerald", "copper"]);
const VALID_LIGHT = new Set<string>(["burgundy", "matcha", "sky", "yellow", "purple", "obsidian", "emerald", "copper"]);

function sanitizeDarkColor(raw: string | null): DarkColor {
    if (raw && VALID_DARK.has(raw)) return raw as DarkColor;
    if (raw === "amber") return "copper";
    if (raw === "violet") return "purple";
    return DEFAULT_DARK_COLOR;
}

function sanitizeLightColor(raw: string | null): LightColor {
    if (raw && VALID_LIGHT.has(raw)) return raw as LightColor;
    if (raw === "crimson") return "burgundy";
    if (raw === "violet") return "purple";
    return DEFAULT_LIGHT_COLOR;
}

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
    const [mode, setModeState] = useState<Mode>("dark");
    const [color, setColorState] = useState<Color>(DEFAULT_DARK_COLOR);

    useEffect(() => {
        const rafId = requestAnimationFrame(() => {
            const storedMode = localStorage.getItem(STORAGE_MODE_KEY);
            const initialMode: Mode = storedMode === "light" ? "light" : "dark";
            const initialColor: Color =
                initialMode === "dark"
                    ? sanitizeDarkColor(localStorage.getItem(STORAGE_DARK_KEY))
                    : sanitizeLightColor(localStorage.getItem(STORAGE_LIGHT_KEY));

            setModeState(initialMode);
            setColorState(initialColor);
            document.documentElement.setAttribute(
                "data-theme",
                `${initialMode}-${initialColor}`
            );
        });
        return () => cancelAnimationFrame(rafId);
    }, []);

    const applyTheme = (newMode: Mode, newColor: Color) => {
        document.documentElement.setAttribute("data-theme", `${newMode}-${newColor}`);
    };

    const setMode = (newMode: Mode) => {
        const newColor: Color =
            newMode === "dark"
                ? sanitizeDarkColor(localStorage.getItem(STORAGE_DARK_KEY))
                : sanitizeLightColor(localStorage.getItem(STORAGE_LIGHT_KEY));

        setModeState(newMode);
        setColorState(newColor);
        localStorage.setItem(STORAGE_MODE_KEY, newMode);
        applyTheme(newMode, newColor);
    };

    const setColor = (newColor: Color) => {
        setColorState(newColor);

        if (mode === "dark") {
            localStorage.setItem(STORAGE_DARK_KEY, newColor);
        } else {
            localStorage.setItem(STORAGE_LIGHT_KEY, newColor);
        }

        applyTheme(mode, newColor);
    };

    const toggleMode = () => {
        setMode(mode === "dark" ? "light" : "dark");
    };

    return (
        <ThemeContext.Provider
            value={{ mode, color, setMode, setColor, toggleMode }}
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
