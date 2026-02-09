"use client";

import { useState, useRef } from "react";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { createPost } from "@/lib/feedService";
import { Image as ImageIcon, X } from "lucide-react";
import { Loader } from "./ui/Loader";
import { useAuth } from "@/context/AuthContext";

interface CreatePostModalProps {
    isOpen: boolean;
    onClose: () => void;
    onPostCreated: () => void;
}

interface MediaPreview {
    file: File;
    preview: string;
    type: 'image' | 'video';
}

export function CreatePostModal({ isOpen, onClose, onPostCreated }: CreatePostModalProps) {
    const { user } = useAuth();
    const [content, setContent] = useState("");
    const [mediaFiles, setMediaFiles] = useState<MediaPreview[]>([]);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const newPreviews: MediaPreview[] = files.map(file => ({
            file,
            preview: URL.createObjectURL(file),
            type: file.type.startsWith('video/') ? 'video' : 'image'
        }));
        setMediaFiles(prev => [...prev, ...newPreviews]);
    };

    const removeMedia = (index: number) => {
        setMediaFiles(prev => {
            const updated = [...prev];
            const removed = updated.splice(index, 1)[0];
            if (!removed.preview.startsWith("http")) URL.revokeObjectURL(removed.preview);
            return updated;
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || (!content.trim() && mediaFiles.length === 0)) return;

        setLoading(true);
        try {
            const uploadedMedia: { url: string; type: 'image' | 'video' }[] = [];

            // Upload all media files
            for (const mediaItem of mediaFiles) {
                const res = await fetch("/api/s3-upload", {
                    method: "POST",
                    body: JSON.stringify({
                        filename: `posts/${user.uid}-${Date.now()}-${mediaItem.file.name}`,
                        filetype: mediaItem.file.type,
                        roomId: "posts"
                    }),
                });

                if (!res.ok) throw new Error("Failed to upload media");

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
                    xhr.send(mediaItem.file);
                });

                uploadedMedia.push({ url: key, type: mediaItem.type });
            }

            await createPost(user.uid, content, uploadedMedia.length > 0 ? uploadedMedia : undefined);

            onPostCreated();
            setContent("");
            setMediaFiles([]);
            onClose();
        } catch (error) {
            console.error("Failed to create post", error);
            alert("Failed to create post. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create Post">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <textarea
                        placeholder="What's on your mind?"
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="w-full p-3 border border-romantic-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-romantic-400 resize-none text-black"
                        rows={4}
                    />
                </div>

                {/* Media Previews */}
                {mediaFiles.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                        {mediaFiles.map((media, index) => (
                            <div key={index} className="relative rounded-lg overflow-hidden group">
                                {media.type === 'video' ? (
                                    <video src={media.preview} className="w-full h-32 object-cover bg-black" />
                                ) : (
                                    <img src={media.preview} alt={`Preview ${index + 1}`} className="w-full h-32 object-cover bg-romantic-50" />
                                )}
                                <button
                                    type="button"
                                    onClick={() => removeMedia(index)}
                                    className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-full hover:bg-black/70 transition-colors"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Add Media Button */}
                <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-romantic-200 rounded-lg p-4 flex items-center justify-center cursor-pointer hover:bg-romantic-50 transition-colors"
                >
                    <div className="flex items-center gap-2 text-romantic-500">
                        <ImageIcon className="w-5 h-5" />
                        <span className="text-sm">
                            {mediaFiles.length > 0 ? `Add more (${mediaFiles.length} selected)` : 'Add photos or videos'}
                        </span>
                    </div>
                </div>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                />

                <div className="pt-4 flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={loading || (!content.trim() && mediaFiles.length === 0)}>
                        {loading ? <Loader size="sm" className="w-4 h-4 text-white" /> : "Post"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
