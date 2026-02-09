"use client";

import { useState, useRef, useEffect } from "react";
import { Modal } from "./ui/Modal";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import { updateRoom } from "@/lib/roomService";
import { Room } from "@/types";
import { Image as ImageIcon, X } from "lucide-react";
import { Loader } from "./ui/Loader";

interface RoomSettingsModalProps {
    room: Room;
    isOpen: boolean;
    onClose: () => void;
    onRoomUpdated: () => void;
}

export function RoomSettingsModal({ room, isOpen, onClose, onRoomUpdated }: RoomSettingsModalProps) {
    const [name, setName] = useState(room.name);
    const [description, setDescription] = useState(room.description || "");
    const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
    const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Fetch existing cover image if it exists
    useEffect(() => {
        if (room.coverImage && !coverImagePreview) {
            if (room.coverImage.startsWith("http")) {
                setCoverImagePreview(room.coverImage);
            } else {
                fetch("/api/media-signed-url", {
                    method: "POST",
                    body: JSON.stringify({ key: room.coverImage }),
                })
                    .then(res => res.json())
                    .then(data => { if (data.url) setCoverImagePreview(data.url) });
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [room.coverImage]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setCoverImageFile(file);
            setCoverImagePreview(URL.createObjectURL(file));
        }
    };

    const removeImage = () => {
        setCoverImageFile(null);
        if (coverImagePreview && !coverImagePreview.startsWith("http")) URL.revokeObjectURL(coverImagePreview);
        setCoverImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            let coverImageKey = room.coverImage;

            if (coverImageFile) {
                // Upload new cover image
                const res = await fetch("/api/s3-upload", {
                    method: "POST",
                    body: JSON.stringify({
                        filename: `covers/${room.id}-${Date.now()}-${coverImageFile.name}`,
                        filetype: coverImageFile.type,
                        roomId: "covers"
                    }),
                });

                if (!res.ok) throw new Error("Failed to upload cover image");

                const { url, key } = await res.json();

                await new Promise<void>((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    xhr.open("PUT", url);
                    xhr.onreadystatechange = () => {
                        if (xhr.readyState === 4) {
                            if (xhr.status === 200) resolve();
                            else reject(new Error("Upload failed"));
                        }
                    };
                    xhr.send(coverImageFile);
                });

                coverImageKey = key;
            } else if (coverImagePreview === null && room.coverImage) {
                // Image was removed
                coverImageKey = undefined; // How to unset in Firestore? updateDoc doesn't take undefined well
                // We will pass empty string or handled by optional check?
                // Firestore deleteField() is needed to remove field properly, 
                // but for now let's just assume we update what we have.
                // Ideally we should pass explicit null or deleteField import.
                // As a workaround, we'll keep it simple: if preview is null, we might not update if not explicitly requested to remove.
                // Actually this logic is tricky. Let's simplfy:
                if (!coverImagePreview) coverImageKey = ""; // empty string as "removed"
            }

            await updateRoom(room.id, {
                name,
                description,
                ...(coverImageKey !== undefined ? { coverImage: coverImageKey } : {})
            });

            onRoomUpdated();
            onClose();
        } catch (error) {
            console.error("Failed to update room", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Room Settings">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Room Name
                    </label>
                    <Input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Description
                    </label>
                    <Input
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Cover Image
                    </label>

                    {!coverImagePreview ? (
                        <div
                            onClick={() => fileInputRef.current?.click()}
                            className="border-2 border-dashed border-romantic-200 rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer hover:bg-romantic-50 transition-colors"
                        >
                            <div className="w-10 h-10 bg-romantic-100 rounded-full flex items-center justify-center mb-2 text-romantic-500">
                                <ImageIcon className="w-5 h-5" />
                            </div>
                            <span className="text-sm text-romantic-500">Click to upload thumbnail</span>
                        </div>
                    ) : (
                        <div className="relative w-full h-40 rounded-lg overflow-hidden group">
                            <img src={coverImagePreview} alt="Cover preview" className="w-full h-full object-cover" />
                            <button
                                type="button"
                                onClick={removeImage}
                                className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full hover:bg-black/70 transition-colors"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileSelect}
                    />
                </div>

                <div className="pt-4 flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={loading}>
                        {loading ? <Loader size="sm" className="w-4 h-4 text-white" /> : "Save Changes"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
