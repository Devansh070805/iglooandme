"use client";

import { useEffect, useState } from "react";
import { MediaItemWithRoom } from "@/lib/mediaService";
import { motion } from "framer-motion";

interface MemoriesGalleryProps {
    memories: MediaItemWithRoom[];
}

export function MemoriesGallery({ memories }: MemoriesGalleryProps) {
    const [isOpen, setIsOpen] = useState(false);

    // Split memories into 3 columns
    const rawColumns = [[], [], []] as MediaItemWithRoom[][];
    memories.forEach((item, i) => {
        rawColumns[i % 3].push(item);
    });

    // Ensure minimum length for smooth looping
    const columns = rawColumns.map(col => {
        if (col.length === 0) return [];
        let newCol = [...col];
        while (newCol.length < 15) {
            newCol = [...newCol, ...col];
        }
        return newCol;
    });

    return (
        <div className="h-full w-full bg-romantic-50 relative overflow-hidden group">

            {/* Gallery Content - Always Rendered for Preloading */}
            <motion.div
                initial={{ clipPath: "inset(50% 0 50% 0)", pointerEvents: "none" }}
                animate={{
                    clipPath: isOpen ? "inset(0% 0 0% 0)" : "inset(50% 0 50% 0)",
                    pointerEvents: isOpen ? "auto" : "none"
                }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
                className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none"
            >
                {/* Unified Film Strip Container - Gray Background */}
                <div className="h-full flex items-start justify-center py-4 lg:py-8 pointer-events-auto bg-[#1a1a1a] shadow-2xl border-x-4 border-[#111]">
                    {/* Left Film Border */}
                    <div className="h-full w-10 lg:w-12 flex flex-col items-center justify-start py-2 gap-4 lg:gap-6 border-r-2 border-white/20 bg-[#1a1a1a] relative z-20 shrink-0">
                        {Array.from({ length: 25 }).map((_, i) => (
                            <div key={i} className="w-4 h-3 lg:w-5 lg:h-4 bg-white rounded-[2px] shadow-[0_0_5px_rgba(255,255,255,0.5)]" />
                        ))}
                    </div>

                    {/* 3 Columns Grouped Tightly */}
                    <div className="h-full flex gap-1 lg:gap-1.5 px-1 bg-[#1a1a1a] overflow-hidden">
                        {columns.map((col, colIndex) => {
                            const isReverse = colIndex % 2 !== 0;
                            const duration = 600 + colIndex * 20;

                            return (
                                <div key={colIndex} className="h-full overflow-hidden relative w-[24vw] max-w-[200px] lg:max-w-[260px]">
                                    <div
                                        className="flex flex-col gap-1 lg:gap-1.5 absolute w-full"
                                        style={{
                                            animation: `scroll-${isReverse ? 'down' : 'up'} ${duration}s linear infinite`
                                        }}
                                    >
                                        {[...col, ...col].map((item, i) => (
                                            <div key={`${item.id}-${i}`} className="relative shrink-0">
                                                {/* Aspect Ratio Container - Black Background for "Slide" look */}
                                                <div className="aspect-[3/4] relative overflow-hidden bg-black border border-white/5">
                                                    <MemoryImage item={item} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Right Film Border */}
                    <div className="h-full w-10 lg:w-12 flex flex-col items-center justify-start py-2 gap-4 lg:gap-6 border-l-2 border-white/20 bg-[#1a1a1a] relative z-20 shrink-0">
                        {Array.from({ length: 25 }).map((_, i) => (
                            <div key={i} className="w-4 h-3 lg:w-5 lg:h-4 bg-white rounded-[2px] shadow-[0_0_5px_rgba(255,255,255,0.5)]" />
                        ))}
                    </div>
                </div>
            </motion.div>

            {/* Vinyl Record Controller */}
            <motion.div
                onClick={() => setIsOpen(!isOpen)}
                initial={{ top: "50%", left: "50%", x: "-50%", y: "-50%", scale: 1 }}
                animate={{
                    top: isOpen ? "100%" : "50%",
                    left: "50%",
                    x: "-50%",
                    y: "-50%", // Center on bottom edge (half visible)
                    scale: 1, // Keep scale consistent
                }}
                transition={{ type: "spring", damping: 15, stiffness: 70 }}
                className="absolute z-20 cursor-pointer"
                title={isOpen ? "Close Gallery" : "Open Memories"}
            >
                {/* Rotating Record */}
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                    className="w-64 h-64 md:w-96 md:h-96 rounded-full bg-black relative flex items-center justify-center shadow-2xl border-4 border-neutral-800"
                    style={{
                        background: 'repeating-radial-gradient(#111 0, #111 2px, #222 3px, #222 4px)'
                    }}
                >
                    {/* Record Grooves Overlay */}
                    <div className="absolute inset-0 rounded-full opacity-50 bg-[repeating-radial-gradient(transparent_0,transparent_2px,#ffffff05_3px)]" />

                    {/* Label */}
                    <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-romantic-600 flex items-center justify-center border-4 border-black relative overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent" />
                        <div className="text-center">
                            <p className="text-[10px] md:text-xs font-bold text-white/90 uppercase tracking-widest">Memories</p>
                            <p className="text-[8px] md:text-[10px] text-white/70">Vol. 1</p>
                        </div>
                    </div>
                </motion.div>
            </motion.div>

            <style jsx>{`
                @keyframes scroll-up {
                    0% { transform: translateY(0); }
                    100% { transform: translateY(-50%); }
                }
                @keyframes scroll-down {
                    0% { transform: translateY(-50%); }
                    100% { transform: translateY(0); }
                }
            `}</style>
        </div>
    );
}

function MemoryImage({ item }: { item: MediaItemWithRoom }) {
    const [src, setSrc] = useState<string>("");

    useEffect(() => {
        if (item.url.startsWith("http")) {
            setSrc(item.url);
        } else {
            fetch("/api/media-signed-url", {
                method: "POST",
                body: JSON.stringify({ key: item.url }),
            })
                .then(res => res.json())
                .then(data => setSrc(data.url))
                .catch(() => { });
        }
    }, [item.url]);

    if (!src) return <div className="w-full h-full bg-neutral-900 animate-pulse" />;

    if (item.type === 'video') {
        return (
            <video
                src={src}
                className="w-full h-full object-contain"
                muted
                loop
                playsInline
                onMouseEnter={e => e.currentTarget.play()}
                onMouseLeave={e => {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = 0;
                }}
            />
        );
    }

    return (
        <img
            src={src}
            alt={item.caption || "Memory"}
            className="w-full h-full object-contain"
            // Add loading eager to ensure immediate fetch
            loading="eager"
        />
    );
}
