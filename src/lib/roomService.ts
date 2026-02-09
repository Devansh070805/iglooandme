import { db } from "./firebase";
import {
    collection,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    arrayUnion,
    query,
    where,
    getDocs,
    serverTimestamp
} from "firebase/firestore";
import { nanoid } from "nanoid";
import { Room } from "@/types";

export const createRoom = async (name: string, adminId: string, description?: string, coverImage?: string): Promise<string> => {
    const roomId = nanoid();
    const code = nanoid(6).toUpperCase(); // 6-char join code

    const roomRef = doc(db, "rooms", roomId);

    const roomData: Room = {
        id: roomId,
        name,
        code,
        description,
        adminId,
        memberIds: [adminId],
        createdAt: new Date().toISOString(),
        coverImage,
    };

    await setDoc(roomRef, roomData);

    // Also add to user's room list if we structured it that way, 
    // but we can query rooms where memberIds contains userId

    return roomId;
};

export const joinRoom = async (code: string, userId: string): Promise<string> => {
    const roomsRef = collection(db, "rooms");
    const q = query(roomsRef, where("code", "==", code.toUpperCase()));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
        throw new Error("Invalid room code");
    }

    const roomDoc = querySnapshot.docs[0];
    const roomId = roomDoc.id;
    const roomData = roomDoc.data() as Room;

    if (roomData.memberIds.includes(userId)) {
        return roomId; // Already a member
    }

    await updateDoc(doc(db, "rooms", roomId), {
        memberIds: arrayUnion(userId)
    });

    return roomId;
};

export const getUserRooms = async (userId: string): Promise<Room[]> => {
    const roomsRef = collection(db, "rooms");
    const q = query(roomsRef, where("memberIds", "array-contains", userId));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(doc => doc.data() as Room);
};

export const getRoom = async (roomId: string): Promise<Room | null> => {
    const docRef = doc(db, "rooms", roomId);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
        return docSnap.data() as Room;
    }
    return null;
};

export const updateRoom = async (roomId: string, data: Partial<Room>): Promise<void> => {
    const docRef = doc(db, "rooms", roomId);
    await updateDoc(docRef, data);
};
