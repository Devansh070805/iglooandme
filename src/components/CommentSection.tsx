"use client";

import { useState, useEffect } from "react";
import { Comment, UserProfile } from "@/types";
import { getComments, addComment, deleteComment } from "@/lib/feedService";
import { getUserProfile } from "@/lib/friendService";
import { useAuth } from "@/context/AuthContext";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { Send, Trash2 } from "lucide-react";

interface CommentSectionProps {
    postId: string;
    isOpen: boolean;
}

interface CommentWithAuthor extends Comment {
    author?: UserProfile;
    authorPhotoUrl?: string;
}

export function CommentSection({ postId, isOpen }: CommentSectionProps) {
    const { user } = useAuth();
    const [comments, setComments] = useState<CommentWithAuthor[]>([]);
    const [newComment, setNewComment] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            loadComments();
        }
    }, [isOpen, postId]);

    const loadComments = async () => {
        try {
            const fetchedComments = await getComments(postId);

            // Fetch author profiles and photos for each comment
            const commentsWithAuthors = await Promise.all(
                fetchedComments.map(async (comment) => {
                    const author = await getUserProfile(comment.userId);
                    let authorPhotoUrl: string | undefined;

                    if (author?.photoURL) {
                        if (author.photoURL.startsWith("http")) {
                            authorPhotoUrl = author.photoURL;
                        } else {
                            try {
                                const res = await fetch("/api/media-signed-url", {
                                    method: "POST",
                                    body: JSON.stringify({ key: author.photoURL }),
                                });
                                const data = await res.json();
                                authorPhotoUrl = data.url;
                            } catch {
                                // Ignore error
                            }
                        }
                    }

                    return { ...comment, author: author || undefined, authorPhotoUrl };
                })
            );

            setComments(commentsWithAuthors);
        } catch (error) {
            console.error("Failed to load comments", error);
        }
    };

    const handleAddComment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !newComment.trim()) return;

        setLoading(true);
        try {
            await addComment(postId, user.uid, newComment);
            setNewComment("");
            await loadComments();
        } catch (error) {
            console.error("Failed to add comment", error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        if (!user) return;

        try {
            await deleteComment(commentId, user.uid);
            setComments(prev => prev.filter(c => c.id !== commentId));
        } catch (error) {
            console.error("Failed to delete comment", error);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);

        if (minutes < 1) return "Just now";
        if (minutes < 60) return `${minutes}m`;
        if (hours < 24) return `${hours}h`;
        return date.toLocaleDateString();
    };

    if (!isOpen) return null;

    return (
        <div className="border-t border-romantic-100 bg-romantic-50">
            <div className="p-4 space-y-4">
                {/* Comments List */}
                <div className="space-y-3 max-h-64 overflow-y-auto">
                    {comments.length === 0 ? (
                        <p className="text-center text-romantic-400 text-sm py-4">No comments yet. Be the first!</p>
                    ) : (
                        comments.map(comment => (
                            <div key={comment.id} className="flex gap-3">
                                {comment.authorPhotoUrl ? (
                                    <img src={comment.authorPhotoUrl} alt={comment.author?.displayName || "User"} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                                ) : (
                                    <div className="w-8 h-8 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 text-xs font-bold flex-shrink-0">
                                        {comment.author?.displayName?.[0]?.toUpperCase() || "?"}
                                    </div>
                                )}
                                <div className="flex-1 min-w-0">
                                    <div className="bg-white rounded-lg p-3">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="font-semibold text-sm text-romantic-900">
                                                {comment.author?.displayName || "Unknown"}
                                            </span>
                                            {user?.uid === comment.userId && (
                                                <button
                                                    onClick={() => handleDeleteComment(comment.id)}
                                                    className="text-romantic-400 hover:text-romantic-600"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </button>
                                            )}
                                        </div>
                                        <p className="text-sm text-romantic-800">{comment.content}</p>
                                    </div>
                                    <span className="text-xs text-romantic-500 ml-3 mt-1 inline-block">
                                        {formatDate(comment.createdAt)}
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Add Comment Form */}
                <form onSubmit={handleAddComment} className="flex gap-2">
                    <Input
                        placeholder="Write a comment..."
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        className="flex-1"
                    />
                    <Button type="submit" size="sm" disabled={loading || !newComment.trim()}>
                        <Send className="w-4 h-4" />
                    </Button>
                </form>
            </div>
        </div>
    );
}
