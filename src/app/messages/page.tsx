"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { Conversation, Message, UserProfile } from "@/types";
import {
    subscribeToConversations,
    subscribeToMessages,
    sendMessage,
    getOrCreateConversation,
    markConversationAsRead
} from "@/lib/messagingService";
import { getUserProfile, getFriends } from "@/lib/friendService";
import { encryptMessage, decryptMessage, getOrCreateKey } from "@/lib/encryption";
import { Send, MessageSquare, Plus, Search, X } from "lucide-react";
import { Loader } from "@/components/ui/Loader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";

interface ConversationWithUser extends Conversation {
    otherUser?: UserProfile;
    otherUserPhotoUrl?: string;
    readBy?: string[];
}

interface DecryptedMessage extends Message {
    decryptedContent?: string;
    sender?: UserProfile;
}

export default function MessagesPage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [conversations, setConversations] = useState<ConversationWithUser[]>([]);
    const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
    const [messages, setMessages] = useState<DecryptedMessage[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [sending, setSending] = useState(false);
    const [loadingConversations, setLoadingConversations] = useState(true);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // New Chat State
    const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
    const [friends, setFriends] = useState<UserProfile[]>([]);
    const [loadingFriends, setLoadingFriends] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        if (!loading && !user) router.push("/");
    }, [user, loading, router]);

    // Subscribe to conversations
    useEffect(() => {
        if (!user) return;

        const unsubscribe = subscribeToConversations(user.uid, async (convos) => {
            // Load other user profiles
            const convosWithUsers = await Promise.all(
                convos.map(async (convo) => {
                    const otherUserId = convo.participants.find(id => id !== user.uid);
                    if (!otherUserId) return convo;

                    const getUserResp = await getUserProfile(otherUserId);
                    const otherUser = getUserResp || undefined;
                    let otherUserPhotoUrl: string | undefined;

                    if (otherUser?.photoURL) {
                        if (otherUser.photoURL.startsWith("http")) {
                            otherUserPhotoUrl = otherUser.photoURL;
                        } else {
                            try {
                                const res = await fetch("/api/media-signed-url", {
                                    method: "POST",
                                    body: JSON.stringify({ key: otherUser.photoURL }),
                                });
                                const data = await res.json();
                                otherUserPhotoUrl = data.url;
                            } catch {
                                // Ignore
                            }
                        }
                    }

                    return { ...convo, otherUser, otherUserPhotoUrl };
                })
            );

            setConversations(convosWithUsers);
            setLoadingConversations(false);
        });

        return () => unsubscribe();
    }, [user]);

    // Subscribe to messages in selected conversation
    useEffect(() => {
        if (!selectedConversation || !user) return;

        // Mark as read immediately when opened and await completion
        (async () => {
            await markConversationAsRead(selectedConversation, user.uid);
        })();

        const unsubscribe = subscribeToMessages(selectedConversation, user.uid, async (msgs) => {
            // Decrypt messages
            const key = await getOrCreateKey(selectedConversation);
            const decryptedMsgs = await Promise.all(
                msgs.map(async (msg) => {
                    const decryptedContent = await decryptMessage(
                        msg.encryptedContent,
                        msg.iv,
                        key
                    );
                    const getSenderResp = await getUserProfile(msg.senderId);
                    const sender = getSenderResp || undefined;
                    return { ...msg, decryptedContent, sender };
                })
            );

            setMessages(decryptedMsgs);

            // Mark as read (legacy, can be removed if above works)
            // if (user) {
            //     await markConversationAsRead(selectedConversation, user.uid);
            // }
        });

        return () => unsubscribe();
    }, [selectedConversation, user]);

    const handleStartChat = async (friendId: string) => {
        if (!user) return;
        setLoadingConversations(true);
        try {
            const convoId = await getOrCreateConversation(user.uid, friendId);
            setSelectedConversation(convoId);
            setIsNewChatModalOpen(false);
        } catch (error) {
            console.error("Failed to start chat", error);
            alert("Failed to start chat");
        } finally {
            setLoadingConversations(false);
        }
    };

    const loadFriends = async () => {
        if (!user) return;
        setLoadingFriends(true);
        try {
            const userFriends = await getFriends(user.uid);
            setFriends(userFriends);
        } catch (error) {
            console.error("Failed to load friends", error);
        } finally {
            setLoadingFriends(false);
        }
    };

    useEffect(() => {
        if (isNewChatModalOpen) {
            loadFriends();
        }
    }, [isNewChatModalOpen]);

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, selectedConversation]);

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !selectedConversation || !newMessage.trim()) return;

        setSending(true);
        try {
            // Get encryption key
            const key = await getOrCreateKey(selectedConversation);

            // Encrypt message
            const { encryptedContent, iv } = await encryptMessage(newMessage, key);

            // Send encrypted message
            await sendMessage(selectedConversation, user.uid, encryptedContent, iv);

            setNewMessage("");
        } catch (error) {
            console.error("Failed to send message", error);
            alert("Failed to send message");
        } finally {
            setSending(false);
        }
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const hours = Math.floor(diff / 3600000);

        if (hours < 24) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        return date.toLocaleDateString();
    };

    if (loading || !user) return (
        <div className="min-h-screen flex items-center justify-center bg-romantic-50">
            <Loader size="lg" className="w-12 h-12 text-romantic-500" />
        </div>
    );

    const selectedConvo = conversations.find(c => c.id === selectedConversation);
    const filteredFriends = friends.filter(friend =>
        friend.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        friend.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="h-screen overflow-hidden bg-romantic-50 flex">
            {/* Conversations List */}
            <div className="w-80 bg-white border-r border-romantic-100 flex flex-col h-full">
                {/* On mobile, pt-16 ensures heading is below hamburger menu */}
                <div className="p-6 pt-16 border-b border-romantic-100 flex items-center justify-between flex-shrink-0">
                    <h1 className="text-2xl font-serif font-bold text-romantic-900">Messages</h1>
                    <button
                        onClick={() => setIsNewChatModalOpen(true)}
                        className="p-2 bg-romantic-100 text-romantic-600 rounded-full hover:bg-romantic-200 transition-colors"
                        title="New Message"
                    >
                        <Plus className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {loadingConversations ? (
                        <div className="flex justify-center py-12">
                            <Loader size="sm" className="w-6 h-6 text-romantic-400" />
                        </div>
                    ) : conversations.length === 0 ? (
                        <div className="p-6 text-center text-romantic-500">
                            <MessageSquare className="w-12 h-12 mx-auto mb-3 text-romantic-200" />
                            <p>No conversations yet</p>
                            <p className="text-sm mt-1">Start chatting with your friends!</p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-4"
                                onClick={() => setIsNewChatModalOpen(true)}
                            >
                                Start a Conversation
                            </Button>
                        </div>
                    ) : (
                        conversations.map((convo) => {
                            const isUnread = !(convo.readBy && convo.readBy.includes(user.uid)) && selectedConversation !== convo.id;
                            return (
                                <button
                                    key={convo.id}
                                    onClick={() => setSelectedConversation(convo.id)}
                                    className={`w-full p-4 flex items-center gap-3 hover:bg-romantic-50 transition-colors border-b border-romantic-50 relative ${selectedConversation === convo.id ? 'bg-romantic-100' : ''}`}
                                >
                                    {convo.otherUserPhotoUrl ? (
                                        <img src={convo.otherUserPhotoUrl} alt={convo.otherUser?.displayName || "User"} className="w-12 h-12 rounded-full object-cover flex-shrink-0" />
                                    ) : (
                                        <div className="w-12 h-12 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 font-bold flex-shrink-0">
                                            {convo.otherUser?.displayName?.[0]?.toUpperCase() || "?"}
                                        </div>
                                    )}
                                    <div className="flex-1 text-left min-w-0">
                                        <h3 className="font-semibold text-romantic-900 truncate flex items-center gap-2">
                                            {convo.otherUser?.displayName || "Unknown User"}
                                        </h3>
                                        {convo.lastMessageAt && (
                                            <p className="text-xs text-romantic-500">{formatTime(convo.lastMessageAt)}</p>
                                        )}
                                    </div>
                                    {isUnread && (
                                        <span className="absolute right-6 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-rose-500 shadow-md" title="Unread" />
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Chat View */}
            <div className="flex-1 flex flex-col h-full bg-slate-50">
                {selectedConvo ? (
                    <>
                        {/* Chat Header */}
                        <div className="p-4 bg-white border-b border-romantic-100 flex items-center gap-3 md:pt-4 pt-16 shadow-sm z-10">
                            {selectedConvo.otherUserPhotoUrl ? (
                                <img src={selectedConvo.otherUserPhotoUrl} alt={selectedConvo.otherUser?.displayName || "User"} className="w-10 h-10 rounded-full object-cover" />
                            ) : (
                                <div className="w-10 h-10 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 font-bold">
                                    {selectedConvo.otherUser?.displayName?.[0]?.toUpperCase() || "?"}
                                </div>
                            )}
                            <div>
                                <h2 className="font-semibold text-romantic-900">
                                    {selectedConvo.otherUser?.displayName || "Unknown User"}
                                </h2>
                                <p className="text-xs text-romantic-500 flex items-center gap-1">
                                    <span className="w-2 h-2 bg-green-500 rounded-full inline-block"></span>
                                    🔒 End-to-end encrypted
                                </p>
                            </div>
                        </div>

                        {/* Messages */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">
                            {messages.map((msg) => {
                                const isMe = msg.senderId === user.uid;
                                return (
                                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                        <div
                                            className={`max-w-[70%] rounded-2xl p-3 shadow-sm ${isMe
                                                ? 'bg-romantic-600 text-white rounded-tr-sm'
                                                : 'bg-white text-romantic-900 rounded-tl-sm border border-gray-100'
                                                }`}
                                        >
                                            {!isMe && (
                                                <p className="text-xs font-semibold mb-1 text-romantic-600">
                                                    {msg.sender?.displayName || "Unknown"}
                                                </p>
                                            )}
                                            <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.decryptedContent}</p>
                                            <p className={`text-[10px] mt-1 text-right ${isMe ? 'text-white/70' : 'text-gray-400'}`}>
                                                {formatTime(msg.createdAt)}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Message Input */}
                        <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-romantic-100 flex gap-2">
                            <Input
                                placeholder="Type a message..."
                                value={newMessage}
                                onChange={(e) => setNewMessage(e.target.value)}
                                className="flex-1"
                            />
                            <Button type="submit" disabled={sending || !newMessage.trim()}>
                                {sending ? <Loader size="sm" className="w-4 h-4 text-white" /> : <Send className="w-4 h-4" />}
                            </Button>
                        </form>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-romantic-400">
                        <div className="text-center">
                            <MessageSquare className="w-16 h-16 mx-auto mb-4 text-romantic-200" />
                            <p className="text-lg font-serif">Select a conversation to start messaging</p>
                            <Button
                                variant="outline"
                                className="mt-6"
                                onClick={() => setIsNewChatModalOpen(true)}
                            >
                                <Plus className="w-4 h-4 mr-2" />
                                Start New Conversation
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* New Chat Modal */}
            <Modal
                isOpen={isNewChatModalOpen}
                onClose={() => setIsNewChatModalOpen(false)}
                title="Start a New Conversation"
            >
                <div className="space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-romantic-400" />
                        <Input
                            placeholder="Search friends..."
                            className="pl-10"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="max-h-80 overflow-y-auto space-y-2">
                        {loadingFriends ? (
                            <div className="flex justify-center py-8">
                                <Loader size="sm" className="w-6 h-6 text-romantic-400" />
                            </div>
                        ) : filteredFriends.length === 0 ? (
                            <p className="text-center py-8 text-romantic-500">
                                {searchQuery ? "No friends found matching your search" : "No friends found. Add some friends first!"}
                            </p>
                        ) : (
                            filteredFriends.map(friend => (
                                <button
                                    key={friend.uid}
                                    onClick={() => handleStartChat(friend.uid)}
                                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-romantic-50 transition-colors text-left border border-transparent hover:border-romantic-100"
                                >
                                    <div className="w-10 h-10 bg-romantic-200 rounded-full flex items-center justify-center text-romantic-500 font-bold">
                                        {friend.displayName?.[0]?.toUpperCase() || "?"}
                                    </div>
                                    <div className="flex-1 overflow-hidden">
                                        <p className="font-semibold text-romantic-900 truncate">{friend.displayName || "Unknown Friend"}</p>
                                        <p className="text-xs text-romantic-500 truncate">{friend.email}</p>
                                    </div>
                                    <Plus className="w-4 h-4 text-romantic-300" />
                                </button>
                            ))
                        )}
                    </div>
                </div>
            </Modal>
        </div>
    );
}
