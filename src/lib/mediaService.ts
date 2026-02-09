import { db } from "./firebase";
import {
    collection,
    addDoc,
    query,
    where,
    getDocs,
    orderBy,
    serverTimestamp,
    deleteDoc,
    doc
} from "firebase/firestore";
import { MediaItem } from "@/types";
import { getUserRooms } from "./roomService";

export interface MediaItemWithRoom extends MediaItem {
    roomName: string;
}

export const getAllUserMemories = async (userId: string): Promise<MediaItemWithRoom[]> => {
    // 1. Get all rooms for user
    const rooms = await getUserRooms(userId);
    if (rooms.length === 0) return [];

    // 2. Fetch media for all rooms
    // Firestore 'in' query is limited to 10, so we might need to batch or fetch in parallel
    // For simplicity in this scale, we'll fetch in parallel

    const promises = rooms.map(async (room) => {
        const media = await getRoomMedia(room.id);
        return media.map(item => ({ ...item, roomName: room.name }));
    });

    const results = await Promise.all(promises);

    // 3. Flatten and Shuffle
    const allMedia = results.flat();

    // Fisher-Yates shuffle
    for (let i = allMedia.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [allMedia[i], allMedia[j]] = [allMedia[j], allMedia[i]];
    }

    return allMedia;
};

export const addMediaItem = async (
    roomId: string,
    url: string,
    type: 'image' | 'video',
    uploadedBy: string,
    width?: number,
    height?: number,
    caption?: string
) => {
    const mediaRef = collection(db, "media");
    await addDoc(mediaRef, {
        roomId,
        url,
        type,
        uploadedBy,
        uploadedAt: new Date().toISOString(),
        width: width ?? null,
        height: height ?? null,
        caption: caption ?? null
    });
};

export const getRoomMedia = async (roomId: string): Promise<MediaItem[]> => {
    const mediaRef = collection(db, "media");
    const q = query(
        mediaRef,
        where("roomId", "==", roomId),
        // orderBy("uploadedAt", "desc") // Requires compound index usually
    );

    const querySnapshot = await getDocs(q);
    // Sort in memory for now to avoid index creation delay issue for demo
    const items = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as MediaItem));
    return items.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
};

export const deleteMediaItem = async (mediaId: string, storageKey: string) => {
    // 1. Delete from S3
    try {
        const res = await fetch("/api/media-delete", {
            method: "POST",
            body: JSON.stringify({ key: storageKey }),
        });
        if (!res.ok) throw new Error("Failed to delete from storage");
    } catch (error) {
        console.error("S3 Delete Warning:", error);
        // Proceed to delete metadata anyway? Yes, to avoid ghost records.
    }

    // 2. Delete from Firestore
    await deleteDoc(doc(db, "media", mediaId));
};
