"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Post } from "@/types";
import { getFeed, deletePost } from "@/lib/feedService";
import { PostCard } from "@/components/PostCard";
import { CommentSection } from "@/components/CommentSection";
import { CreatePostModal } from "@/components/CreatePostModal";
import { PlusCircle } from "lucide-react";
import { Loader } from "@/components/ui/Loader";

export default function FeedPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [posts, setPosts] = useState<Post[]>([]);
    const [loadingPosts, setLoadingPosts] = useState(true);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (!loading && !user) router.push("/");
    }, [user, loading, router]);

    useEffect(() => {
        if (user) {
            loadFeed();
        }
    }, [user]);

    const loadFeed = async () => {
        if (!user) return;

        setLoadingPosts(true);
        try {
            const feedPosts = await getFeed(user.uid);
            setPosts(feedPosts);
        } catch (error) {
            console.error("Failed to load feed", error);
        } finally {
            setLoadingPosts(false);
        }
    };

    const handlePostCreated = () => {
        loadFeed();
    };

    const handleDeletePost = async (postId: string) => {
        if (!user) return;

        try {
            await deletePost(postId, user.uid);
            setPosts(prev => prev.filter(p => p.id !== postId));
        } catch (error) {
            console.error("Failed to delete post", error);
            alert("Failed to delete post");
        }
    };

    const toggleComments = (postId: string) => {
        setExpandedComments(prev => {
            const next = new Set(prev);
            if (next.has(postId)) {
                next.delete(postId);
            } else {
                next.add(postId);
            }
            return next;
        });
    };

    if (loading || !user) return (
        <div className="min-h-screen flex items-center justify-center bg-romantic-50">
            <Loader size="lg" className="w-12 h-12 text-romantic-500" />
        </div>
    );

    return (
        <div className="h-screen bg-romantic-50 overflow-hidden flex flex-col md:flex-row">
            {/* Left: Feed (Scrollable) */}
            <main className="flex-1 h-full overflow-y-auto pt-20 pb-20 md:border-r border-romantic-100 scrollbar-hide">
                <div className="max-w-xl mx-auto p-4 md:p-6">
                    {/* Header for Mobile */}
                    <div className="mb-6 md:hidden">
                        <h1 className="text-2xl font-serif font-bold text-romantic-900">Your Feed</h1>
                    </div>

                    {loadingPosts ? (
                        <div className="flex justify-center py-12">
                            <Loader size="md" className="w-8 h-8 text-romantic-400" />
                        </div>
                    ) : posts.length === 0 ? (
                        <div className="text-center py-12 bg-white rounded-xl border border-romantic-100">
                            <PlusCircle className="w-12 h-12 mx-auto text-romantic-200 mb-3" />
                            <h3 className="text-lg font-medium text-romantic-800 mb-2">No posts yet</h3>
                            <p className="text-romantic-500 mb-4">Be the first to share something!</p>
                            <Button onClick={() => setIsCreateModalOpen(true)}>Create Post</Button>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {posts.map(post => (
                                <div key={post.id}>
                                    <PostCard
                                        post={post}
                                        onDelete={() => handleDeletePost(post.id)}
                                        onCommentClick={() => toggleComments(post.id)}
                                    />
                                    <CommentSection
                                        postId={post.id}
                                        isOpen={expandedComments.has(post.id)}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </main>

            {/* Right: Memories Gallery (Desktop Only) */}
            <aside className="hidden lg:block w-1/2 h-full bg-romantic-50 relative">
                <MemoriesGalleryWrapper userId={user.uid} />
            </aside>

            {/* Floating Create Post Button */}
            <button
                onClick={() => setIsCreateModalOpen(true)}
                className="fixed bottom-6 left-6 md:left-auto md:right-[52%] lg:right-[52%] bg-romantic-600 text-white p-4 rounded-full shadow-lg hover:bg-romantic-700 transition-colors z-30 transform hover:scale-105 active:scale-95 duration-200"
            >
                <PlusCircle className="w-6 h-6" />
            </button>

            <CreatePostModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
                onPostCreated={handlePostCreated}
            />
        </div>
    );
}

// Wrapper to fetch memories
import { getAllUserMemories, MediaItemWithRoom } from "@/lib/mediaService";
import { MemoriesGallery } from "@/components/MemoriesGallery";

function MemoriesGalleryWrapper({ userId }: { userId: string }) {
    const [memories, setMemories] = useState<MediaItemWithRoom[]>([]);

    useEffect(() => {
        getAllUserMemories(userId).then(setMemories);
    }, [userId]);

    if (memories.length === 0) {
        return (
            <div className="h-full w-full bg-romantic-50 flex items-center justify-center text-romantic-300">
                <div className="text-center">
                    <p className="font-serif text-lg text-romantic-900 mb-1">No memories found</p>
                    <p className="text-sm">Join a room to see photos here</p>
                </div>
            </div>
        );
    }

    return <MemoriesGallery memories={memories} />;
}
