"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Menu, X, MessageSquare, Image as ImageIcon, Users, User, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export function Sidebar() {
    const [isOpen, setIsOpen] = useState(false);
    const router = useRouter();
    const pathname = usePathname();
    const { user } = useAuth();

    const handleSignOut = async () => {
        await signOut(auth);
        router.push("/");
    };

    const navItems = [
        { name: "Posts", path: "/feed", icon: MessageSquare },
        { name: "Memories", path: "/memories", icon: ImageIcon },
        { name: "Messaging", path: "/messages", icon: MessageSquare },
        { name: "Friends", path: "/friends", icon: Users },
        { name: "Profile", path: "/profile", icon: User },
    ];

    const navigate = (path: string) => {
        router.push(path);
        setIsOpen(false);
    };

    if (!user) return null;

    return (
        <>
            {/* Hamburger Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`fixed top-4 left-4 z-[9999] p-2 rounded-lg shadow-lg transition-all duration-300 ${isOpen ? 'bg-transparent shadow-none' : 'bg-white hover:bg-romantic-50'
                    }`}
            >
                {isOpen ? <X className="w-6 h-6 text-romantic-900" /> : <Menu className="w-6 h-6 text-romantic-900" />}
            </button>

            {/* Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsOpen(false)}
                        className="fixed inset-0 bg-black/50 z-[50]"
                    />
                )}
            </AnimatePresence>

            {/* Sidebar */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ x: -260 }}
                        animate={{ x: 0 }}
                        exit={{ x: -260 }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        className="fixed left-0 top-0 h-full w-64 bg-white shadow-2xl z-[50] flex flex-col"
                    >
                        {/* Header */}
                        <div className="p-6 pt-16 border-b border-romantic-100">
                            <h2 className="text-2xl font-serif font-bold text-romantic-900">IglooAndMe</h2>
                            <p className="text-sm text-romantic-600 mt-1 truncate">{user.displayName || user.email}</p>
                        </div>

                        {/* Navigation */}
                        <nav className="flex-1 p-4 space-y-2">
                            {navItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = pathname === item.path;

                                return (
                                    <button
                                        key={item.path}
                                        onClick={() => navigate(item.path)}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive
                                            ? "bg-romantic-100 text-romantic-900 font-semibold"
                                            : "text-romantic-700 hover:bg-romantic-50"
                                            }`}
                                    >
                                        <Icon className="w-5 h-5" />
                                        <span>{item.name}</span>
                                    </button>
                                );
                            })}
                        </nav>

                        {/* Footer */}
                        <div className="p-4 border-t border-romantic-100">
                            <button
                                onClick={handleSignOut}
                                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-romantic-700 hover:bg-romantic-50 transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                                <span>Sign Out</span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
