"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { UserProfile, FriendRequest } from "@/types";
import {
    searchUsers,
    sendFriendRequest,
    getIncomingFriendRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    getFriends,
    getUserProfile
} from "@/lib/friendService";
import { User, UserPlus, Check, X, Search, UserCheck } from "lucide-react";
import { Loader } from "@/components/ui/Loader";
import Image from "next/image"; // For robust image handling, though we use img mostly for now

// Minimal Avatar component reusing logic
function Avatar({ src, alt }: { src?: string, alt: string }) {
    const [imgSrc, setImgSrc] = useState<string>("");

    useEffect(() => {
        if (!src) return;
        if (src.startsWith("http")) setImgSrc(src);
        else {
            fetch("/api/media-signed-url", {
                method: "POST",
                body: JSON.stringify({ key: src }),
            })
                .then(res => res.json())
                .then(data => data.url && setImgSrc(data.url))
                .catch(() => { });
        }
    }, [src]);

    if (!imgSrc) return <div className="w-10 h-10 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 font-bold">{alt[0]?.toUpperCase()}</div>;
    return <img src={imgSrc} alt={alt} className="w-10 h-10 rounded-full object-cover" />;
}

export default function FriendsPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<"friends" | "requests" | "search">("friends");

    // State
    const [friends, setFriends] = useState<UserProfile[]>([]);
    const [requests, setRequests] = useState<FriendRequest[]>([]);
    const [requestSenders, setRequestSenders] = useState<Record<string, UserProfile>>({});

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [loadingData, setLoadingData] = useState(true);

    useEffect(() => {
        if (!loading && !user) router.push("/");
    }, [user, loading, router]);

    // Load initial data
    useEffect(() => {
        if (!user) return;

        async function load() {
            setLoadingData(true);
            try {
                // Load Friends
                const myFriends = await getFriends(user!.uid);
                setFriends(myFriends);

                // Load Requests
                const myRequests = await getIncomingFriendRequests(user!.uid);
                setRequests(myRequests);

                // Fetch profiles for request senders
                const senderIds = Array.from(new Set(myRequests.map(r => r.fromUserId)));
                // Efficiently ignore this for now or implement bulk fetch. 
                // For simplicity, we can reuse getFriends logic or search/getDoc logic.
                // Assuming friendService exports a way or we use firestore directly? 
                // Let's dynamically fetch in the list item for now to save complexity.
            } catch (e) {
                console.error("Failed to load friend data", e);
            } finally {
                setLoadingData(false);
            }
        }
        load();
    }, [user]);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;

        setIsSearching(true);
        try {
            const results = await searchUsers(searchQuery);
            // Filter out self and current friends
            const filtered = results.filter(u => u.uid !== user?.uid && !friends.some(f => f.uid === u.uid));
            setSearchResults(filtered);
        } catch (error) {
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    const handleSendRequest = async (toUserId: string) => {
        if (!user) return;
        try {
            await sendFriendRequest(user.uid, toUserId);
            alert("Request sent!");
            // Remove from search results to give feedback
            setSearchResults(prev => prev.filter(u => u.uid !== toUserId));
        } catch (error) {
            alert(error instanceof Error ? error.message : "Failed to send request");
        }
    };

    const handleAccept = async (req: FriendRequest) => {
        try {
            await acceptFriendRequest(req.id);
            // Refresh
            setRequests(prev => prev.filter(r => r.id !== req.id));
            const newFriend = requestSenders[req.fromUserId]; // IF we had it
            // Reload page or re-fetch friends is safest
            const myFriends = await getFriends(user!.uid);
            setFriends(myFriends);
        } catch (error) {
            console.error("Accept failed", error);
        }
    };

    const handleReject = async (reqId: string) => {
        try {
            await rejectFriendRequest(reqId);
            setRequests(prev => prev.filter(r => r.id !== reqId));
        } catch (error) {
            console.error("Reject failed", error);
        }
    };

    if (loading || !user) return (
        <div className="min-h-screen flex items-center justify-center bg-romantic-50">
            <Loader size="lg" className="w-12 h-12 text-romantic-500" />
        </div>
    );

    return (
        <div className="min-h-screen bg-romantic-50 pb-20">
            <header className="bg-white/80 backdrop-blur-md border-b border-romantic-100 sticky top-0 z-40 px-4 py-4 md:px-8">
                <div className="max-w-3xl mx-auto flex items-center justify-between md:pl-0 pl-12">
                    <h1 className="text-2xl font-serif font-bold text-romantic-900">Connections</h1>
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            variant={activeTab === 'friends' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('friends')}
                        >
                            <UserCheck className="w-4 h-4 md:mr-2" />
                            <span className="hidden md:inline">Friends</span>
                        </Button>
                        <Button
                            size="sm"
                            variant={activeTab === 'requests' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('requests')}
                        >
                            <User className="w-4 h-4 md:mr-2" />
                            <span className="hidden md:inline">Requests</span>
                            {requests.length > 0 && (
                                <span className="ml-1 bg-romantic-600 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                                    {requests.length}
                                </span>
                            )}
                        </Button>
                        <Button
                            size="sm"
                            variant={activeTab === 'search' ? 'default' : 'ghost'}
                            onClick={() => setActiveTab('search')}
                        >
                            <UserPlus className="w-4 h-4 md:mr-2" />
                            <span className="hidden md:inline">Add</span>
                        </Button>
                    </div>
                </div>
            </header>

            <main className="max-w-3xl mx-auto p-4 md:p-8">
                {activeTab === 'friends' && (
                    <div className="space-y-4">
                        {loadingData ? (
                            <p className="text-center text-romantic-400">Loading friends...</p>
                        ) : friends.length === 0 ? (
                            <div className="text-center py-12 bg-white rounded-xl border border-romantic-100">
                                <User className="w-12 h-12 mx-auto text-romantic-200 mb-3" />
                                <h3 className="text-lg font-medium text-romantic-800">No friends yet</h3>
                                <p className="text-romantic-500 mb-4">Start connecting with people you know!</p>
                                <Button onClick={() => setActiveTab('search')}>Find Friends</Button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {friends.map(friend => (
                                    <div key={friend.uid} className="bg-white p-4 rounded-xl border border-romantic-100 flex items-center gap-4">
                                        <Avatar src={friend.photoURL} alt={friend.displayName || "User"} />
                                        <div>
                                            <h3 className="font-serif font-semibold text-romantic-900">{friend.displayName}</h3>
                                            <p className="text-xs text-romantic-500">{friend.email}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'requests' && (
                    <div className="space-y-4">
                        {requests.length === 0 ? (
                            <p className="text-center text-romantic-400 py-12">No pending friend requests.</p>
                        ) : (
                            requests.map(req => (
                                <RequestItem
                                    key={req.id}
                                    request={req}
                                    onAccept={() => handleAccept(req)}
                                    onReject={() => handleReject(req.id)}
                                />
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'search' && (
                    <div>
                        <form onSubmit={handleSearch} className="flex gap-2 mb-8">
                            <Input
                                placeholder="Search by name..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="flex-1"
                            />
                            <Button type="submit" disabled={isSearching}>
                                {isSearching ? <Loader size="sm" className="w-4 h-4 text-white" /> : <Search className="w-4 h-4" />}
                            </Button>
                        </form>

                        <div className="space-y-4">
                            {searchResults.map(user => (
                                <div key={user.uid} className="bg-white p-4 rounded-xl border border-romantic-100 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <Avatar src={user.photoURL} alt={user.displayName || "User"} />
                                        <div>
                                            <h3 className="font-medium text-romantic-900">{user.displayName}</h3>
                                            <p className="text-xs text-romantic-500">{user.email}</p>
                                        </div>
                                    </div>
                                    <Button size="sm" variant="outline" onClick={() => handleSendRequest(user.uid)}>
                                        <UserPlus className="w-4 h-4 mr-2" /> Add
                                    </Button>
                                </div>
                            ))}
                            {searchResults.length === 0 && searchQuery && !isSearching && (
                                <p className="text-center text-romantic-400">No users found.</p>
                            )}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}

// Helper to load sender details for request
function RequestItem({ request, onAccept, onReject }: { request: FriendRequest, onAccept: () => void, onReject: () => void }) {
    const [sender, setSender] = useState<UserProfile | null>(null);

    useEffect(() => {
        getUserProfile(request.fromUserId).then(setSender);
    }, [request.fromUserId]);

    if (!sender) return <div className="animate-pulse h-16 bg-white rounded-xl" />;

    return (
        <div className="bg-white p-4 rounded-xl border border-romantic-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <Avatar src={sender.photoURL} alt={sender.displayName || "User"} />
                <div>
                    <h3 className="font-medium text-romantic-900">{sender.displayName}</h3>
                    <p className="text-xs text-romantic-500">wants to connect</p>
                </div>
            </div>
            <div className="flex gap-2">
                <Button size="sm" onClick={onAccept}>
                    <Check className="w-4 h-4 mr-1" /> Accept
                </Button>
                <Button size="sm" variant="ghost" onClick={onReject}>
                    <X className="w-4 h-4" />
                </Button>
            </div>
        </div>
    );
}
