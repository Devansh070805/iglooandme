"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { getRoom } from "@/lib/roomService";
import { getRoomMedia, deleteMediaItem } from "@/lib/mediaService";
import { Room, MediaItem } from "@/types";
import { UploadDropzone } from "@/components/UploadDropzone";
import { MasonryGrid } from "@/components/MasonryGrid";
import { Lightbox } from "@/components/Lightbox";
import { Button } from "@/components/ui/Button";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { RoomSettingsModal } from "@/components/RoomSettingsModal";
import { RoomInfoModal } from "@/components/RoomInfoModal";
import { Settings, Info } from "lucide-react";
import { Loader } from "@/components/ui/Loader";

export default function RoomPage() {
    const params = useParams();
    const { user, loading } = useAuth();
    const router = useRouter();

    const [room, setRoom] = useState<Room | null>(null);
    const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isInfoOpen, setIsInfoOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(-1);

    const roomId = params?.id as string;

    useEffect(() => {
        if (!loading && !user) router.push("/");
    }, [user, loading, router]);

    const loadData = useCallback(async () => {
        if (!user || !roomId) return;
        try {
            const roomData = await getRoom(roomId);
            if (roomData && roomData.memberIds.includes(user.uid)) {
                setRoom(roomData);
                const items = await getRoomMedia(roomId);
                setMediaItems(items);
            } else {
                setError("Access denied.");
            }
        } catch (err) {
            setError("Failed to load room.");
        }
    }, [user, roomId]);

    useEffect(() => {
        let active = true;
        setTimeout(() => {
            if (active) loadData();
        }, 0);
        return () => { active = false; };
    }, [loadData]);

    if (loading || !user) return (
        <div className="min-h-screen flex items-center justify-center bg-romantic-50">
            <Loader size="lg" className="w-12 h-12 text-romantic-500" />
        </div>
    );

    if (error) return <div className="p-8 text-center">{error}</div>;

    if (!room) return null;

    const isAdmin = room.adminId === user.uid;

    return (
        <div className="min-h-screen bg-romantic-50 pb-20">
            <header className="bg-white/80 backdrop-blur-md border-b border-romantic-100 sticky top-0 z-40 px-4 py-4 md:px-8 flex items-center justify-between pt-16">
                <div className="flex items-center gap-4">
                    <div>
                        <h1 className="text-2xl font-serif font-bold text-romantic-900 flex items-center gap-2">
                            {room.name}
                            <button onClick={() => setIsInfoOpen(true)} className="text-romantic-400 hover:text-romantic-600 transition-colors">
                                <Info className="w-5 h-5" />
                            </button>
                        </h1>
                        <p className="text-sm text-romantic-500 mt-1 font-medium">{mediaItems.length} memories captured</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {isAdmin && (
                        <Button variant="ghost" size="sm" onClick={() => setIsSettingsOpen(true)}>
                            <Settings className="w-5 h-5" />
                        </Button>
                    )}
                    <Button onClick={() => setIsUploadOpen(true)} size="sm">
                        <Plus className="w-4 h-4 mr-2" /> Add Memory
                    </Button>
                </div>
            </header>

            <main className="max-w-7xl mx-auto p-4 md:p-8">
                {mediaItems.length === 0 ? (
                    <div className="text-center py-20">
                        <h3 className="text-2xl font-serif text-romantic-800 mb-2">Empty Gallery</h3>
                        <Button onClick={() => setIsUploadOpen(true)}>Upload First</Button>
                    </div>
                ) : (
                    <MasonryGrid
                        items={mediaItems}
                        onItemClick={setLightboxIndex}
                    />
                )}
            </main>

            <Modal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} title="Upload">
                <UploadDropzone roomId={roomId} onUploadComplete={() => { loadData(); setIsUploadOpen(false); }} />
            </Modal>

            <RoomSettingsModal
                room={room}
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onRoomUpdated={loadData}
            />

            <RoomInfoModal
                room={room}
                isOpen={isInfoOpen}
                onClose={() => setIsInfoOpen(false)}
            />

            <Lightbox
                items={mediaItems}
                initialIndex={lightboxIndex}
                isOpen={lightboxIndex >= 0}
                onClose={() => setLightboxIndex(-1)}
                onDelete={async (mediaId, key) => {
                    await deleteMediaItem(mediaId, key);
                    setLightboxIndex(-1);
                    loadData();
                }}
            />
        </div>
    );
}
