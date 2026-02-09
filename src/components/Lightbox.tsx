"use client";

import { useEffect, useState } from "react";
import { MediaItem } from "@/types";
// Using custom overlay similar to Modal but full screen.
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, Play, Pause, Trash2 } from "lucide-react";
import { Button } from "./ui/Button";

interface LightboxProps {
    items: MediaItem[];
    initialIndex: number;
    isOpen: boolean;
    onClose: () => void;
    onDelete?: (mediaId: string, storageKey: string) => Promise<void>;
}

export function Lightbox({ items, initialIndex, isOpen, onClose, onDelete }: LightboxProps) {
    const [index, setIndex] = useState(initialIndex);
    const [src, setSrc] = useState<string>("");
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setIndex(initialIndex);
    }, [initialIndex]);

    // Handle URL resolving for current item
    const currentItem = items[index];

    useEffect(() => {
        if (!currentItem) return;

        // Reset src to show loading state while resolving new URL
        setSrc("");

        if (currentItem.url.startsWith("http")) {
            setSrc(currentItem.url);
        } else {
            fetch("/api/media-signed-url", {
                method: "POST",
                body: JSON.stringify({ key: currentItem.url }),
            })
                .then((res) => res.json())
                .then((data) => {
                    if (data.url) setSrc(data.url);
                })
                .catch(err => console.error("Failed to load media:", err));
        }
    }, [currentItem]);

    const handleNext = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        setIndex((prev) => (prev + 1) % items.length);
    };

    const handlePrev = (e?: React.MouseEvent) => {
        e?.stopPropagation();
        setIndex((prev) => (prev - 1 + items.length) % items.length);
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "ArrowRight") {
                e.preventDefault();
                setIndex((prev) => (prev + 1) % items.length);
            }
            if (e.key === "ArrowLeft") {
                e.preventDefault();
                setIndex((prev) => (prev - 1 + items.length) % items.length);
            }
            if (e.key === "Escape") {
                e.preventDefault();
                onClose();
            }
        };

        if (isOpen) {
            window.addEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "hidden";
        }

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = "unset";
        };
    }, [isOpen, items, onClose]);

    if (!isOpen || !currentItem) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[10000] bg-black/95 backdrop-blur-md flex items-center justify-center"
                onClick={onClose}
            >
                {/* Controls */}
                <div className="absolute top-4 right-4 z-[60] flex gap-2">
                    {onDelete && (
                        <button
                            onClick={async (e) => {
                                e.stopPropagation();
                                if (!window.confirm("Delete this memory forever?")) return;
                                setIsDeleting(true);
                                await onDelete(currentItem.id, currentItem.url);
                                setIsDeleting(false);
                            }}
                            disabled={isDeleting}
                            className="text-white/70 hover:text-red-500 p-2 rounded-full hover:bg-white/10 transition-colors pointer-events-auto"
                        >
                            <Trash2 className="w-8 h-8" />
                        </button>
                    )}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                        }}
                        className="text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors pointer-events-auto"
                    >
                        <X className="w-8 h-8" />
                    </button>
                </div>

                <button
                    onClick={handlePrev}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white p-2 z-[60] rounded-full hover:bg-white/10 transition-colors hidden md:block pointer-events-auto"
                >
                    <ChevronLeft className="w-10 h-10" />
                </button>

                <button
                    onClick={handleNext}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70 hover:text-white p-2 z-[60] rounded-full hover:bg-white/10 transition-colors hidden md:block pointer-events-auto"
                >
                    <ChevronRight className="w-10 h-10" />
                </button>

                {/* Content */}
                <div
                    className="relative w-full h-full flex items-center justify-center p-4 md:p-12"
                    onClick={(e) => e.stopPropagation()} // Prevent closing when clicking content
                >
                    {src ? (
                        currentItem.type === 'video' ? (
                            <video
                                src={src}
                                controls
                                autoPlay
                                className="max-h-full max-w-full rounded-sm shadow-2xl"
                            />
                        ) : (
                            <img
                                src={src}
                                alt={currentItem.caption || "Full screen memory"}
                                className="max-h-full max-w-full object-contain rounded-sm shadow-2xl"
                            />
                        )
                    ) : (
                        <div className="text-white/50 animate-pulse">Loading memory...</div>
                    )}

                    {/* Caption overlay */}
                    {(currentItem.caption || currentItem.uploadedAt) && (
                        <div className="absolute bottom-8 left-0 right-0 text-center pointer-events-none">
                            <div className="bg-black/50 backdrop-blur-sm inline-block px-6 py-2 rounded-full">
                                {currentItem.caption && <p className="text-white font-medium">{currentItem.caption}</p>}
                                <p className="text-white/60 text-xs mt-1">
                                    {new Date(currentItem.uploadedAt).toLocaleString()}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
