"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { auth } from "@/lib/firebase";
import { CreateRoomModal } from "@/components/CreateRoomModal";
import { JoinRoomModal } from "@/components/JoinRoomModal";
import { getUserRooms } from "@/lib/roomService";
import { Room } from "@/types";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { Loader } from "@/components/ui/Loader";
import { RoomCard } from "@/components/RoomCard";

export default function Dashboard() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [rooms, setRooms] = useState<Room[]>([]);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isJoinOpen, setIsJoinOpen] = useState(false);
    const [fetchingRooms, setFetchingRooms] = useState(true);

    const handleSignOut = async () => {
        try {
            await auth.signOut();
            router.push("/");
        } catch (error) {
            console.error("Error signing out", error);
        }
    };

    useEffect(() => {
        if (!loading && !user) {
            router.push("/");
        }
    }, [user, loading, router]);

    const fetchRooms = async () => {
        if (user) {
            setFetchingRooms(true);
            try {
                const userRooms = await getUserRooms(user.uid);
                setRooms(userRooms);
            } catch (error) {
                console.error("Error fetching rooms", error);
            } finally {
                setFetchingRooms(false);
            }
        }
    };

    useEffect(() => {
        if (user) {
            fetchRooms();
        }
    }, [user]);

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-romantic-50">
                <Loader size="lg" className="w-12 h-12 text-romantic-500" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-romantic-50 p-4 md:p-8 pt-20">
            <div className="max-w-7xl mx-auto">
                <header className="flex flex-col md:flex-row justify-between items-center mb-12 gap-4 md:pl-0 pl-12">
                    <div>
                        <h1 className="text-2xl font-serif font-bold text-romantic-900">My Memories</h1>
                        <p className="text-romantic-600">Welcome back, <span className="font-semibold cursor-pointer hover:underline" onClick={() => router.push("/profile")}>{user.displayName || user.email}</span></p>
                    </div>
                    <div className="flex gap-4">
                        {/* Nav buttons removed - handled by hamburger menu */}
                    </div>
                </header>

                <main>
                    {fetchingRooms ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="h-64 bg-white/50 rounded-xl animate-pulse" />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {/* Create Room Card */}
                            <button
                                onClick={() => setIsCreateOpen(true)}
                                className="h-64 bg-white/60 rounded-xl border-2 border-dashed border-romantic-300 flex flex-col items-center justify-center text-center hover:bg-white/80 hover:border-romantic-400 transition-all group p-6"
                            >
                                <div className="w-16 h-16 rounded-full bg-romantic-100 text-romantic-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                                    <Plus className="w-8 h-8" />
                                </div>
                                <h3 className="text-xl font-serif font-medium text-romantic-800">Create New Space</h3>
                                <p className="text-sm text-romantic-500 mt-2 max-w-[200px]">Start a new collection for a trip, event, or just us.</p>
                            </button>

                            {/* Join Room Card */}
                            <button
                                onClick={() => setIsJoinOpen(true)}
                                className="h-64 bg-white/60 rounded-xl border-2 border-dashed border-romantic-300 flex flex-col items-center justify-center text-center hover:bg-white/80 hover:border-romantic-400 transition-all group p-6"
                            >
                                <div className="w-16 h-16 rounded-full bg-romantic-100 text-romantic-500 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-sm">
                                    <Users className="w-8 h-8" />
                                </div>
                                <h3 className="text-xl font-serif font-medium text-romantic-800">Join a Space</h3>
                                <p className="text-sm text-romantic-500 mt-2 max-w-[200px]">Enter a code to join an existing shared album.</p>
                            </button>

                            {/* Room List */}
                            {rooms.map((room) => (
                                <RoomCard key={room.id} room={room} />
                            ))}
                        </div>
                    )}
                </main>

                <CreateRoomModal
                    isOpen={isCreateOpen}
                    onClose={() => setIsCreateOpen(false)}
                    onRoomCreated={fetchRooms}
                />

                <JoinRoomModal
                    isOpen={isJoinOpen}
                    onClose={() => setIsJoinOpen(false)}
                    onRoomJoined={fetchRooms}
                />
            </div>
        </div>
    );
}
