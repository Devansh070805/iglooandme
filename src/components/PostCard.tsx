"use client";

import { useState, useEffect } from "react";
import { Post, UserProfile } from "@/types";
import { likePost, unlikePost } from "@/lib/feedService";
import { getUserProfile } from "@/lib/friendService";
import { Heart, MessageCircle, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Button } from "./ui/Button";

interface PostCardProps {
    post: Post;
    onDelete?: () => void;
    onCommentClick: () => void;
}

interface MediaWithUrl {
    url: string;
    type: 'image' | 'video';
    signedUrl?: string;
}

export function PostCard({ post, onDelete, onCommentClick }: PostCardProps) {
    const { user } = useAuth();
    const [author, setAuthor] = useState<UserProfile | null>(null);
    const [authorPhotoUrl, setAuthorPhotoUrl] = useState<string | null>(null);
    const [mediaItems, setMediaItems] = useState<MediaWithUrl[]>([]);
    const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
    const [isLiked, setIsLiked] = useState(false);
    const [likeCount, setLikeCount] = useState(post.likes.length);

    useEffect(() => {
        getUserProfile(post.userId).then(profile => {
            setAuthor(profile);
            if (profile?.photoURL) {
                // Load author photo
                if (profile.photoURL.startsWith("http")) {
                    setTimeout(() => setAuthorPhotoUrl(profile.photoURL as string), 0);
                } else {
                    fetch("/api/media-signed-url", {
                        method: "POST",
                        body: JSON.stringify({ key: profile.photoURL }),
                    })
                        .then(res => res.json())
                        .then(data => data.url && setAuthorPhotoUrl(data.url))
                        .catch(() => { });
                }
            }
        });
    }, [post.userId]);

    useEffect(() => {
        if (post.media && post.media.length > 0) {
            const loadMedia = async () => {
                const items: MediaWithUrl[] = [];
                for (const media of post.media || []) {
                    if (media.url.startsWith("http")) {
                        items.push({ ...media, signedUrl: media.url });
                    } else {
                        try {
                            const res = await fetch("/api/media-signed-url", {
                                method: "POST",
                                body: JSON.stringify({ key: media.url }),
                            });
                            const data = await res.json();
                            items.push({ ...media, signedUrl: data.url });
                        } catch {
                            items.push(media);
                        }
                    }
                }
                setMediaItems(items);
            };
            loadMedia();
        }
    }, [post.media]);

    useEffect(() => {
        if (user) {
            setTimeout(() => setIsLiked(post.likes.includes(user.uid)), 0);
        }
    }, [post.likes, user]);

    const handleLike = async () => {
        if (!user) return;

        const wasLiked = isLiked;
        setIsLiked(!wasLiked);
        setLikeCount(prev => wasLiked ? prev - 1 : prev + 1);

        try {
            if (wasLiked) {
                await unlikePost(post.id, user.uid);
            } else {
                await likePost(post.id, user.uid);
            }
        } catch (error) {
            console.error("Failed to toggle like", error);
            setIsLiked(wasLiked);
            setLikeCount(prev => wasLiked ? prev + 1 : prev - 1);
        }
    };

    const handleDelete = async () => {
        if (!onDelete) return;
        if (confirm("Are you sure you want to delete this post?")) {
            onDelete();
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);
        const days = Math.floor(diff / 86400000);

        if (minutes < 1) return "Just now";
        if (minutes < 60) return `${minutes}m ago`;
        if (hours < 24) return `${hours}h ago`;
        if (days < 7) return `${days}d ago`;
        return date.toLocaleDateString();
    };

    const nextMedia = () => {
        setCurrentMediaIndex((prev) => (prev + 1) % mediaItems.length);
    };

    const prevMedia = () => {
        setCurrentMediaIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length);
    };

    return (
        <div className="bg-white rounded-xl border border-romantic-100 overflow-hidden">
            {/* Header */}
            <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {authorPhotoUrl ? (
                        <img src={authorPhotoUrl} alt={author?.displayName || "User"} className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                        <div className="w-10 h-10 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 font-bold">
                            {author?.displayName?.[0]?.toUpperCase() || "?"}
                        </div>
                    )}
                    <div>
                        <h3 className="font-semibold text-romantic-900">{author?.displayName || "Loading..."}</h3>
                        <p className="text-xs text-romantic-500">{formatDate(post.createdAt)}</p>
                    </div>
                </div>
                {user?.uid === post.userId && (
                    <Button variant="ghost" size="sm" onClick={handleDelete}>
                        <Trash2 className="w-4 h-4 text-romantic-400" />
                    </Button>
                )}
            </div>

            {/* Content */}
            {post.content && (
                <div className="px-4 pb-3">
                    <p className="text-romantic-800 whitespace-pre-wrap">{post.content}</p>
                </div>
            )}

            {/* Media Gallery */}
            {mediaItems.length > 0 && (
                <div className="relative w-full bg-romantic-50">
                    {mediaItems[currentMediaIndex]?.signedUrl && (
                        mediaItems[currentMediaIndex].type === 'video' ? (
                            <video
                                key={currentMediaIndex}
                                src={mediaItems[currentMediaIndex].signedUrl}
                                controls
                                className="w-full max-h-96 object-contain"
                            />
                        ) : (
                            <img
                                src={mediaItems[currentMediaIndex].signedUrl}
                                alt={`Post media ${currentMediaIndex + 1}`}
                                className="w-full max-h-96 object-contain"
                            />
                        )
                    )}

                    {/* Navigation arrows for multiple media */}
                    {mediaItems.length > 1 && (
                        <>
                            <button
                                onClick={prevMedia}
                                className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full hover:bg-black/70 transition-colors"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <button
                                onClick={nextMedia}
                                className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 text-white p-2 rounded-full hover:bg-black/70 transition-colors"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                                {mediaItems.map((_, index) => (
                                    <div
                                        key={index}
                                        className={`w-2 h-2 rounded-full ${index === currentMediaIndex ? 'bg-white' : 'bg-white/50'
                                            }`}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="p-4 border-t border-romantic-100">
                <div className="flex items-center gap-4">
                    <button
                        onClick={handleLike}
                        className="flex items-center gap-2 text-romantic-600 hover:text-romantic-800 transition-colors"
                    >
                        <Heart className={`w-5 h-5 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
                        <span className="text-sm font-medium">{likeCount}</span>
                    </button>
                    <button
                        onClick={onCommentClick}
                        className="flex items-center gap-2 text-romantic-600 hover:text-romantic-800 transition-colors"
                    >
                        <MessageCircle className="w-5 h-5" />
                        <span className="text-sm font-medium">{post.commentCount}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
