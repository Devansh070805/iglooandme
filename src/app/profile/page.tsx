"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { db } from "@/lib/firebase";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { User, Camera, Save, ArrowLeft, Mail, PencilLine } from "lucide-react";
import { Loader } from "@/components/ui/Loader";

export default function ProfilePage() {
    const { user, loading } = useAuth();
    const router = useRouter();
    const [profileData, setProfileData] = useState<{ displayName?: string; bio?: string; photoURL?: string }>({});
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ... (Keep your existing useEffect and handle functions identical) ...
    useEffect(() => {
        if (!loading && !user) router.push("/");
    }, [user, loading, router]);

    useEffect(() => {
        const fetchProfile = async () => {
            if (user) {
                let initialData = { displayName: user.displayName || "", photoURL: user.photoURL || "", bio: "" };
                const docRef = doc(db, "users", user.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    initialData = { ...initialData, ...data };
                }
                setProfileData(initialData);
            }
        };
        fetchProfile();
    }, [user]);

    const handleSave = async () => {
        if (!user) return;
        setSaving(true);
        try {
            if (profileData.displayName !== user.displayName || profileData.photoURL !== user.photoURL) {
                await updateProfile(user, { displayName: profileData.displayName, photoURL: profileData.photoURL });
            }
            const docRef = doc(db, "users", user.uid);
            await updateDoc(docRef, { displayName: profileData.displayName, photoURL: profileData.photoURL, bio: profileData.bio });
            setIsEditing(false);
        } catch (error) {
            console.error("Error updating profile:", error);
        } finally {
            setSaving(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;
        setUploading(true);
        try {
            const res = await fetch("/api/s3-upload", {
                method: "POST",
                body: JSON.stringify({
                    filename: `avatars/${user.uid}-${Date.now()}-${file.name}`,
                    filetype: file.type,
                    roomId: "profile"
                }),
            });
            if (!res.ok) throw new Error("Failed to upload");
            const { url, key } = await res.json();
            await new Promise<void>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("PUT", url);
                xhr.onreadystatechange = () => {
                    if (xhr.readyState === 4) {
                        if (xhr.status === 200) resolve();
                        else reject(new Error("Upload failed"));
                    }
                };
                xhr.send(file);
            });
            setProfileData(prev => ({ ...prev, photoURL: key }));
            await updateProfile(user, { photoURL: key });
            await updateDoc(doc(db, "users", user.uid), { photoURL: key });
        } catch (error) {
            console.error("Avatar upload error:", error);
        } finally {
            setUploading(false);
        }
    };

    if (loading || !user) return (
        <div className="min-h-screen flex items-center justify-center bg-romantic-50">
            <Loader size="lg" className="w-12 h-12 text-romantic-500" />
        </div>
    );

    return (
        <div className="min-h-screen bg-[#fdfaf9] p-4 md:p-12">
            <div className="max-w-4xl mx-auto">
                {/* Top Navigation */}
                <button
                    onClick={() => router.push("/memories")}
                    className="group flex items-center gap-2 text-romantic-500 hover:text-romantic-700 transition-colors mb-8"
                >
                    <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                    <span className="text-sm font-medium">Back to Memories</span>
                </button>

                <div className="bg-white rounded-3xl shadow-sm border border-romantic-100 overflow-hidden">
                    {/* Header Banner */}
                    <div className="h-48 bg-gradient-to-br from-romantic-100 via-romantic-200 to-romantic-300 relative">
                        <div className="absolute inset-0 opacity-20 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]"></div>
                    </div>

                    <div className="px-8 pb-12">
                        <div className="relative flex flex-col md:flex-row gap-8 items-end -mt-16 mb-12">
                            {/* Avatar Section */}
                            <div className="relative group">
                                <div className="w-40 h-40 rounded-3xl overflow-hidden bg-white p-1 shadow-xl ring-4 ring-white">
                                    <div className="w-full h-full rounded-2xl overflow-hidden bg-romantic-50 relative">
                                        <AvatarImage storageKey={profileData.photoURL} alt={profileData.displayName} />

                                        {isEditing && (
                                            <div
                                                className="absolute inset-0 bg-romantic-900/40 backdrop-blur-[2px] flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                                onClick={() => fileInputRef.current?.click()}
                                            >
                                                {uploading ? (
                                                    <Loader size="sm" className="w-6 h-6 text-white" />
                                                ) : (
                                                    <>
                                                        <Camera className="w-8 h-8 text-white mb-1" />
                                                        <span className="text-[10px] uppercase tracking-wider font-bold text-white">Change</span>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                            </div>

                            {/* Title Section */}
                            <div className="flex-1 pb-2">
                                <h1 className="text-3xl font-serif font-bold text-romantic-900">
                                    {isEditing ? "Edit Profile" : profileData.displayName || "Your Profile"}
                                </h1>
                                <p className="text-romantic-500 flex items-center gap-2 mt-1">
                                    <Mail className="w-4 h-4" /> {user.email}
                                </p>
                            </div>

                            {/* Edit Toggle Button */}
                            {!isEditing && (
                                <Button
                                    onClick={() => setIsEditing(true)}
                                    variant="outline"
                                    className="rounded-full px-6 border-romantic-200 hover:bg-romantic-50"
                                >
                                    <PencilLine className="w-4 h-4 mr-2" />
                                    Edit Profile
                                </Button>
                            )}
                        </div>

                        <hr className="border-romantic-50 mb-10" />

                        {/* Form Section */}
                        <div className="max-w-2xl space-y-8">
                            <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                                <div>
                                    <h3 className="font-medium text-romantic-900">Display Name</h3>
                                    <p className="text-sm text-romantic-400">How you'll appear to others.</p>
                                </div>
                                <div className="md:col-span-2">
                                    {isEditing ? (
                                        <Input
                                            className="bg-romantic-50/30 border-romantic-100 focus:ring-romantic-200"
                                            value={profileData.displayName}
                                            onChange={(e) => setProfileData(prev => ({ ...prev, displayName: e.target.value }))}
                                        />
                                    ) : (
                                        <p className="text-romantic-700 py-2">{profileData.displayName || "—"}</p>
                                    )}
                                </div>
                            </section>

                            <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                                <div>
                                    <h3 className="font-medium text-romantic-900">About You</h3>
                                    <p className="text-sm text-romantic-400">A short bio for your profile.</p>
                                </div>
                                <div className="md:col-span-2">
                                    {isEditing ? (
                                        <textarea
                                            className="w-full rounded-xl border border-romantic-100 bg-romantic-50/30 px-4 py-3 text-sm text-black focus:outline-none focus:ring-2 focus:ring-romantic-200 transition-all"
                                            rows={4}
                                            value={profileData.bio}
                                            onChange={(e) => setProfileData(prev => ({ ...prev, bio: e.target.value }))}
                                            placeholder="Write a little something..."
                                        />
                                    ) : (
                                        <p className="text-romantic-600 leading-relaxed italic">
                                            {profileData.bio || "No bio description provided yet."}
                                        </p>
                                    )}
                                </div>
                            </section>

                            {isEditing && (
                                <div className="pt-6 flex items-center justify-end gap-3 border-t border-romantic-50">
                                    <Button
                                        onClick={() => setIsEditing(false)}
                                        variant="ghost"
                                        className="text-romantic-500"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleSave}
                                        disabled={saving}
                                        className="bg-romantic-600 hover:bg-romantic-700 text-white rounded-full px-8 shadow-lg shadow-romantic-200"
                                    >
                                        {saving ? <Loader size="sm" className="w-4 h-4 text-white" /> : <Save className="w-4 h-4 mr-2" />}
                                        Save Changes
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function AvatarImage({ storageKey, alt }: { storageKey?: string, alt?: string }) {
    const [src, setSrc] = useState<string>("");

    useEffect(() => {
        let isActive = true;
        const resolve = async () => {
            if (!storageKey) {
                if (isActive) setSrc("");
                return;
            }
            if (storageKey.startsWith("http")) {
                if (isActive) setSrc(storageKey);
            } else {
                try {
                    const res = await fetch("/api/media-signed-url", {
                        method: "POST",
                        body: JSON.stringify({ key: storageKey }),
                    });
                    const data = await res.json();
                    if (isActive && data.url) setSrc(data.url);
                } catch (err) {
                    console.error(err);
                }
            }
        };
        resolve();
        return () => { isActive = false; };
    }, [storageKey]);

    if (!src) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-romantic-100 text-romantic-300">
                <User className="w-12 h-12" />
            </div>
        );
    }

    return <img src={src} alt={alt || "Avatar"} className="w-full h-full object-cover" />;
}
