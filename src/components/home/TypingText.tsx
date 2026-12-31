"use client";

import React, { useState, useEffect } from "react";

type TypingTextProps = {
    words: string[];
    typeSpeed?: number;
    deleteSpeed?: number;
    pauseTime?: number;
    className?: string;
};

const TypingText = ({
    words,
    typeSpeed = 75,
    deleteSpeed = 38,
    pauseTime = 1600,
    className = "",
}: TypingTextProps) => {
    const [wordIndex, setWordIndex] = useState(0);
    const [text, setText] = useState(words[0] ?? "");
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        const currentWord = words[wordIndex] ?? "";
        let pauseTimer: ReturnType<typeof setTimeout> | null = null;

        const timeout = setTimeout(
            () => {
                if (!isDeleting) {
                    if (text === currentWord) {
                        pauseTimer = setTimeout(() => setIsDeleting(true), pauseTime);
                        return;
                    }
                    const nextText = currentWord.substring(0, text.length + 1);
                    setText(nextText);
                    if (nextText === currentWord) {
                        pauseTimer = setTimeout(() => setIsDeleting(true), pauseTime);
                    }
                } else {
                    const nextText = currentWord.substring(0, text.length - 1);
                    setText(nextText);
                    if (nextText === "") {
                        setIsDeleting(false);
                        setWordIndex((prev) => (prev + 1) % words.length);
                    }
                }
            },
            isDeleting ? deleteSpeed : typeSpeed
        );

        return () => {
            clearTimeout(timeout);
            if (pauseTimer) clearTimeout(pauseTimer);
        };
    }, [text, isDeleting, wordIndex, words, typeSpeed, deleteSpeed, pauseTime]);

    return (
        <span className={className}>
            {text}
            <span className="ml-1 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-[var(--accent)]" />
        </span>
    );
};

export default TypingText;
