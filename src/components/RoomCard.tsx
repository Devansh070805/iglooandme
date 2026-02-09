"use client";

import { Room } from "@/types";
import Link from "next/link";
import { Users, Heart } from "lucide-react";
import { useEffect, useState } from "react";
// import Image from "next/image"; // Avoiding Next Image for now to prevent domain config issues with signed URLs

interface RoomCardProps {
    room: Room;
}

export function RoomCard({ room }: RoomCardProps) {
    const [coverSrc, setCoverSrc] = useState<string>("");

    useEffect(() => {
        let active = true;

        if (!room.coverImage) return;

        // If it looks like a full URL (unlikely for our private S3, but good safety)
        if (room.coverImage.startsWith("http")) {
            Promise.resolve().then(() => {
                if (active) setCoverSrc(room.coverImage!);
            });
            return;
        }

        const fetchCover = async () => {
            try {
                const res = await fetch("/api/media-signed-url", {
                    method: "POST",
                    body: JSON.stringify({ key: room.coverImage }),
                });
                const data = await res.json();
                if (active && data.url) setCoverSrc(data.url);
            } catch (error) {
                console.error("Error fetching cover for room", room.id, error);
            }
        };

        fetchCover();

        return () => { active = false; };
    }, [room.coverImage, room.id]);

    return (
        <Link
            href={`/room/${room.id}`}
            className="h-64 bg-white rounded-xl shadow-sm border border-romantic-100 overflow-hidden flex flex-col hover:shadow-md hover:-translate-y-1 transition-all group"
        >
            <div className="flex-1 bg-romantic-100 flex items-center justify-center relative overflow-hidden">
                {coverSrc ? (
                    <img
                        src={coverSrc}
                        alt={room.name}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <Heart className="w-12 h-12 text-romantic-300 opacity-50 group-hover:scale-110 transition-transform duration-500" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
            </div>
            <div className="p-6">
                <h3 className="text-xl font-serif font-semibold text-romantic-900 truncate">{room.name}</h3>
                <p className="text-sm text-romantic-500 mt-1 line-clamp-2">
                    {room.description || "No description"}
                </p>
                <div className="mt-4 flex items-center text-xs text-romantic-400">
                    <Users className="w-3 h-3 mr-1" /> {room.memberIds.length} members
                </div>
            </div>
        </Link>
    );
}
