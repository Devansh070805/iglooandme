"use client";

import { useState, useEffect } from "react";
import { MediaItem } from "@/types";
import { cn } from "@/lib/utils";
import { Play } from "lucide-react";
import { motion } from "framer-motion";

interface MasonryGridProps {
    items: MediaItem[];
    onItemClick: (index: number) => void;
}

const MediaCard = ({ item, onClick }: { item: MediaItem; onClick: () => void }) => {
    const [src, setSrc] = useState<string>("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isActive = true;

        const resolveUrl = async () => {
            if (item.url.startsWith("http")) {
                if (isActive) {
                    setSrc(item.url);
                    setLoading(false);
                }
            } else {
                try {
                    const res = await fetch("/api/media-signed-url", {
                        method: "POST",
                        body: JSON.stringify({ key: item.url }),
                    });
                    const data = await res.json();
                    if (isActive && data.url) setSrc(data.url);
                } catch (e) {
                    console.error(e);
                } finally {
                    if (isActive) setLoading(false);
                }
            }
        };

        resolveUrl();

        return () => { isActive = false; };
    }, [item.url]);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.4 }}
            className="relative break-inside-avoid mb-4 rounded-lg overflow-hidden group cursor-zoom-in"
            onClick={onClick}
        >
            <div className={cn("bg-romantic-100 min-h-[150px]", loading ? "animate-pulse" : "")}>
                {src && (
                    item.type === 'video' ? (
                        <div className="relative">
                            <video
                                src={src}
                                className="w-full h-auto object-cover rounded-lg"
                                muted
                                loop
                                playsInline
                                onMouseOver={(e) => e.currentTarget.play()}
                                onMouseOut={(e) => e.currentTarget.pause()}
                            />
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity">
                                <div className="bg-white/30 backdrop-blur-md p-3 rounded-full">
                                    <Play className="w-6 h-6 text-white fill-current" />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <img
                            src={src}
                            alt={item.caption || "Memory"}
                            className="w-full h-auto object-cover rounded-lg transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                        />
                    )
                )}
            </div>

            {/* Overlay gradient & Caption */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
                {item.caption && (
                    <p className="text-white text-sm font-medium line-clamp-2">{item.caption}</p>
                )}
                <p className="text-white/80 text-xs mt-1">
                    {new Date(item.uploadedAt).toLocaleDateString()}
                </p>
            </div>
        </motion.div>
    );
};

export function MasonryGrid({ items, onItemClick }: MasonryGridProps) {
    return (
        <div className="columns-2 md:columns-3 lg:columns-4 gap-4 px-2">
            {items.map((item, index) => (
                <MediaCard
                    key={item.id}
                    item={item}
                    onClick={() => onItemClick(index)}
                />
            ))}
        </div>
    );
}
