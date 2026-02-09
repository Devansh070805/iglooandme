"use client";

import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { Room } from "@/types";
import { Copy, Users, User } from "lucide-react";
import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

interface RoomInfoModalProps {
    room: Room;
    isOpen: boolean;
    onClose: () => void;
}

interface Member {
    uid: string;
    displayName?: string;
    email?: string;
    photoURL?: string;
}

export function RoomInfoModal({ room, isOpen, onClose }: RoomInfoModalProps) {
    const [copied, setCopied] = useState(false);
    const [members, setMembers] = useState<Member[]>([]);
    const [loadingMembers, setLoadingMembers] = useState(false);

    useEffect(() => {
        if (isOpen && room.memberIds.length > 0) {
            setLoadingMembers(true);
            const fetchMembers = async () => {
                try {
                    // Fetch all member profiles
                    const promises = room.memberIds.map(uid => getDoc(doc(db, "users", uid)));
                    const snapshots = await Promise.all(promises);
                    const memberData = snapshots.map(snap => ({ uid: snap.id, ...snap.data() } as Member));
                    setMembers(memberData);
                } catch (error) {
                    console.error("Failed to fetch members", error);
                } finally {
                    setLoadingMembers(false);
                }
            };
            fetchMembers();
        }
    }, [isOpen, room.memberIds]);

    const copyCode = () => {
        navigator.clipboard.writeText(room.code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Room Info">
            <div className="space-y-6">

                {/* Invite Code Section */}
                <div className="bg-romantic-50 p-4 rounded-lg border border-romantic-100">
                    <label className="block text-xs font-semibold text-romantic-500 uppercase tracking-wider mb-2">
                        Invite Code
                    </label>
                    <div className="flex items-center gap-2">
                        <code className="flex-1 bg-white px-3 py-2 rounded border border-romantic-200 text-lg font-mono text-center font-bold tracking-widest text-romantic-900">
                            {room.code}
                        </code>
                        <Button onClick={copyCode} variant="outline" className="shrink-0">
                            {copied ? "Copied!" : <Copy className="w-4 h-4" />}
                        </Button>
                    </div>
                    <p className="text-xs text-romantic-400 mt-2">
                        Share this code with friends to let them join this room.
                    </p>
                </div>

                {/* Members Section */}
                <div>
                    <h3 className="text-sm font-semibold text-romantic-800 flex items-center gap-2 mb-3">
                        <Users className="w-4 h-4" /> Members ({room.memberIds.length})
                    </h3>

                    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                        {loadingMembers ? (
                            <div className="text-sm text-romantic-400 animate-pulse">Loading members...</div>
                        ) : (
                            members.map(member => (
                                <div key={member.uid} className="flex items-center gap-3 p-2 rounded-lg hover:bg-romantic-50 transition-colors">
                                    <div className="w-8 h-8 rounded-full bg-romantic-200 overflow-hidden flex items-center justify-center shrink-0">
                                        {/* Simplified avatar for list - could use Avatar component if we export it */}
                                        {member.photoURL ? (
                                            <AvatarThumb storageKey={member.photoURL} />
                                        ) : (
                                            <User className="w-4 h-4 text-white" />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-romantic-900 truncate">
                                            {member.displayName || "Unknown User"}
                                        </p>
                                        <p className="text-xs text-romantic-500 truncate">{member.email}</p>
                                    </div>
                                    {member.uid === room.adminId && (
                                        <span className="ml-auto text-xs bg-romantic-100 text-romantic-600 px-2 py-0.5 rounded-full">
                                            Admin
                                        </span>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </Modal>
    );
}

// Simple internal avatar for member list
function AvatarThumb({ storageKey }: { storageKey: string }) {
    const [src, setSrc] = useState("");

    useEffect(() => {
        if (storageKey.startsWith("http")) {
            Promise.resolve().then(() => setSrc(storageKey));
        } else {
            fetch("/api/media-signed-url", {
                method: "POST",
                body: JSON.stringify({ key: storageKey }),
            })
                .then(res => res.json())
                .then(data => data.url && setSrc(data.url))
                .catch(() => { });
        }
    }, [storageKey]);

    if (!src) return <User className="w-4 h-4 text-white" />;
    return <img src={src} className="w-full h-full object-cover" alt="avatar" />;
}
