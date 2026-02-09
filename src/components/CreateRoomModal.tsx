"use client";

import { useState, useRef } from "react";
import { Modal } from "./ui/Modal";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import { createRoom } from "@/lib/roomService";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, X, Upload } from "lucide-react";

interface CreateRoomModalProps {
    isOpen: boolean;
    onClose: () => void;
    onRoomCreated?: () => void;
}

export function CreateRoomModal({ isOpen, onClose, onRoomCreated }: CreateRoomModalProps) {
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
    const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { user } = useAuth();
    const router = useRouter();

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setCoverImageFile(file);
            setCoverImagePreview(URL.createObjectURL(file));
        }
    };

    const removeImage = () => {
        setCoverImageFile(null);
        if (coverImagePreview) URL.revokeObjectURL(coverImagePreview);
        setCoverImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;

        setLoading(true);
        try {
            let coverImageKey = undefined;

            if (coverImageFile) {
                // Upload cover image
                const res = await fetch("/api/s3-upload", {
                    method: "POST",
                    body: JSON.stringify({
                        filename: `covers/${user.uid}-${Date.now()}-${coverImageFile.name}`,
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
            }

            const roomId = await createRoom(name, user.uid, description, coverImageKey);

            // Reset state
            setName("");
            setDescription("");
            removeImage();

            onClose();
            if (onRoomCreated) onRoomCreated();
            router.push(`/room/${roomId}`);
        } catch (error) {
            console.error("Failed to create room", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create a New Room">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Room Name
                    </label>
                    <Input
                        required
                        placeholder="e.g. Paris Trip 💕"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Description (Optional)
                    </label>
                    <Input
                        placeholder="A short note about this memory..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />
                </div>

                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Cover Image (Optional)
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
                        {loading ? "Creating..." : "Create Room"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
