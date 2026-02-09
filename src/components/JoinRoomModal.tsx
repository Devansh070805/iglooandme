"use client";

import { useState } from "react";
import { Modal } from "./ui/Modal";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import { joinRoom } from "@/lib/roomService";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";

interface JoinRoomModalProps {
    isOpen: boolean;
    onClose: () => void;
    onRoomJoined?: () => void;
}

export function JoinRoomModal({ isOpen, onClose, onRoomJoined }: JoinRoomModalProps) {
    const [code, setCode] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;

        setLoading(true);
        setError(null);
        try {
            const roomId = await joinRoom(code, user.uid);
            onClose();
            if (onRoomJoined) onRoomJoined();
            router.push(`/room/${roomId}`);
        } catch (err: unknown) {
            console.error(err);
            setError("Invalid code or unable to join.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Join a Room">
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-romantic-700 mb-1">
                        Room Code
                    </label>
                    <Input
                        required
                        placeholder="Enter the 6-character code"
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        maxLength={6}
                        className="uppercase tracking-widest text-center text-lg"
                    />
                </div>

                {error && (
                    <p className="text-sm text-red-500 text-center">{error}</p>
                )}

                <div className="pt-4 flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={loading}>
                        {loading ? "Joining..." : "Join Room"}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
