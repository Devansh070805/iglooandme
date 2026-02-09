"use client";

import { useState, useRef } from "react";
import { Upload, X, FileImage, FileVideo } from "lucide-react";
import { Button } from "./ui/Button";
import { cn } from "@/lib/utils";
import { addMediaItem } from "@/lib/mediaService";
import { useAuth } from "@/context/AuthContext";

interface UploadDropzoneProps {
    roomId: string;
    onUploadComplete?: () => void;
}

export function UploadDropzone({ roomId, onUploadComplete }: UploadDropzoneProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [files, setFiles] = useState<File[]>([]);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState<Record<string, number>>({});
    const fileInputRef = useRef<HTMLInputElement>(null);
    const { user } = useAuth();

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
            addFiles(Array.from(e.dataTransfer.files));
        }
    };

    const addFiles = (newFiles: File[]) => {
        const validFiles = newFiles.filter(file =>
            file.type.startsWith("image/") || file.type.startsWith("video/")
        );
        setFiles(prev => [...prev, ...validFiles]);
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        // Also remove progress key if needed
    };

    const uploadFiles = async () => {
        if (!user) return;
        setUploading(true);

        // Process sequentially or batch to avoid overwhelming browser/network? 
        // Parallel is fine for small batches.
        const uploads = files.map(async (file) => {
            const fileName = file.name;
            try {
                // 1. Get Pre-signed URL
                const res = await fetch("/api/s3-upload", {
                    method: "POST",
                    body: JSON.stringify({
                        filename: file.name,
                        filetype: file.type,
                        roomId,
                    }),
                });

                if (!res.ok) throw new Error("Failed to get upload URL");

                const { url, key } = await res.json();

                // 2. Upload to S3
                await new Promise<void>((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    xhr.open("PUT", url);
                    xhr.setRequestHeader("Content-Type", file.type);

                    xhr.upload.onprogress = (e) => {
                        if (e.lengthComputable) {
                            const percent = (e.loaded / e.total) * 100;
                            setProgress(prev => ({ ...prev, [fileName]: percent }));
                        }
                    };

                    xhr.onload = () => {
                        if (xhr.status === 200) resolve();
                        else reject(new Error("Upload failed"));
                    };

                    xhr.onerror = () => reject(new Error("Network error"));
                    xhr.send(file);
                });

                // 3. Save Metadata
                // S3 URL structure depends on bucket config. 
                // If private, we might store the key and generate signed GET URLs later.
                // Or if using CloudFront, we store the full URL.
                // For this MVP, assuming public read OR simple pre-signed GETs. 
                // Let's store the Key or key-based-URL.
                // Ideally we store the S3 Key and have a helper to get the URL.
                // But for simplicity in frontend, let's construct a displayable URL if possible, 
                // or just store the Key.
                // If the bucket is private, we can't just access `https://s3.amazonaws.com/bucket/key`.
                // We'll need a `GET /api/media/url?key=...` or similar.
                // BUT user asked for "Pre-signed URLs" for access.
                // So let's store the `key`. And in `MasonryGrid`, we fetch signed URLs for each image? 
                // That's chatty. Better: CloudFront + Signed Cookies OR just Public Bucket for MVP?
                // Requirement 4: "No public bucket access". "Images accessed via: Pre-signed URLs".
                // Use Pre-signed URLs for viewing too.

                // We will store the `key` as the `url` field (or rename field to `storageKey`).
                // For `addMediaItem`, I'll pass the `key` as `url` for now.

                await addMediaItem(
                    roomId,
                    key, // Storing key as the reference
                    file.type.startsWith("video/") ? "video" : "image",
                    user.uid
                );

            } catch (error) {
                console.error(`Error uploading ${fileName}:`, error);
            }
        });

        await Promise.all(uploads);
        setUploading(false);
        setFiles([]);
        setProgress({});
        if (onUploadComplete) onUploadComplete();
    };

    return (
        <div className="w-full">
            {!files.length ? (
                <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={cn(
                        "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors flex flex-col items-center justify-center min-h-[200px]",
                        isDragging
                            ? "border-romantic-500 bg-romantic-50"
                            : "border-romantic-200 hover:border-romantic-400 hover:bg-romantic-50/50"
                    )}
                >
                    <div className="w-12 h-12 rounded-full bg-romantic-100 text-romantic-500 flex items-center justify-center mb-4">
                        <Upload className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-serif font-medium text-romantic-800">Upload Memories</h3>
                    <p className="text-sm text-romantic-500 mt-2">
                        Drag & drop photos or videos here, or click to select.
                    </p>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => e.target.files && addFiles(Array.from(e.target.files))}
                    />
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2">
                        {files.map((file, index) => (
                            <div key={`${file.name}-${index}`} className="flex items-center justify-between p-3 bg-white rounded-lg border border-romantic-100 shadow-sm">
                                <div className="flex items-center gap-3 overflow-hidden">
                                    <div className="w-10 h-10 rounded bg-romantic-50 flex items-center justify-center flex-shrink-0 text-romantic-400">
                                        {file.type.startsWith("video/") ? <FileVideo className="w-5 h-5" /> : <FileImage className="w-5 h-5" />}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-romantic-900 truncate">{file.name}</p>
                                        <p className="text-xs text-romantic-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4">
                                    {uploading && (
                                        <div className="w-24 h-2 bg-romantic-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-romantic-500 transition-all duration-300"
                                                style={{ width: `${progress[file.name] || 0}%` }}
                                            />
                                        </div>
                                    )}
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => removeFile(index)}
                                        disabled={uploading}
                                        className="text-romantic-400 hover:text-red-500"
                                    >
                                        <X className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button variant="ghost" onClick={() => setFiles([])} disabled={uploading}>
                            Cancel
                        </Button>
                        <Button onClick={uploadFiles} disabled={uploading}>
                            {uploading ? "Uploading..." : `Upload ${files.length} items`}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}
