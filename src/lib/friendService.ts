import { db } from "./firebase";
import {
    collection,
    doc,
    setDoc,
    getDoc,
    updateDoc,
    query,
    where,
    getDocs,
    arrayUnion,
    arrayRemove,
    serverTimestamp,
    orderBy,
    limit,
    deleteDoc,
    writeBatch
} from "firebase/firestore";
import { FriendRequest, UserProfile } from "@/types";
import { nanoid } from "nanoid";

// --- Friend Requests ---

export const sendFriendRequest = async (fromUserId: string, toUserId: string): Promise<void> => {
    // Check if request already exists
    const requestsRef = collection(db, "friendRequests");
    const q = query(
        requestsRef,
        where("fromUserId", "==", fromUserId),
        where("toUserId", "==", toUserId),
        where("status", "==", "pending")
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) throw new Error("Request already sent");

    // Check if already friends
    const userDoc = await getDoc(doc(db, "users", fromUserId));
    const userData = userDoc.data() as UserProfile;
    if (userData.friendIds?.includes(toUserId)) throw new Error("Already friends");

    const id = nanoid();
    await setDoc(doc(db, "friendRequests", id), {
        id,
        fromUserId,
        toUserId,
        status: "pending",
        createdAt: new Date().toISOString()
    });
};

export const getIncomingFriendRequests = async (userId: string): Promise<FriendRequest[]> => {
    const requestsRef = collection(db, "friendRequests");
    const q = query(
        requestsRef,
        where("toUserId", "==", userId),
        where("status", "==", "pending")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as FriendRequest);
};

export const acceptFriendRequest = async (requestId: string): Promise<void> => {
    const requestRef = doc(db, "friendRequests", requestId);
    const requestSnap = await getDoc(requestRef);

    if (!requestSnap.exists()) throw new Error("Request not found");
    const requestData = requestSnap.data() as FriendRequest;

    if (requestData.status !== "pending") throw new Error("Request already handled");

    const { fromUserId, toUserId } = requestData;

    // Add to both users' friend lists
    const batch = writeBatch(db);

    // Update Request Status
    batch.update(requestRef, { status: "accepted" });

    // Update Recipient (Me) - use set with merge to handle missing friendIds field
    const meRef = doc(db, "users", toUserId);
    batch.set(meRef, {
        friendIds: arrayUnion(fromUserId)
    }, { merge: true });

    // Update Sender (Them) - use set with merge to handle missing friendIds field
    const themRef = doc(db, "users", fromUserId);
    batch.set(themRef, {
        friendIds: arrayUnion(toUserId)
    }, { merge: true });

    await batch.commit();

    // Cleanup: Optionally delete the request doc or keep it as accepted history. 
    // Keeping it as 'accepted' is fine for history.
};

export const rejectFriendRequest = async (requestId: string): Promise<void> => {
    const requestRef = doc(db, "friendRequests", requestId);
    await updateDoc(requestRef, { status: "rejected" });
    // Alternatively delete it: await deleteDoc(requestRef);
};

// --- Friends Management ---

export const getFriends = async (userId: string): Promise<UserProfile[]> => {
    const userDoc = await getDoc(doc(db, "users", userId));

    if (!userDoc.exists()) {
        console.warn("User document not found:", userId);
        return [];
    }

    const userData = userDoc.data() as UserProfile;

    if (!userData.friendIds || userData.friendIds.length === 0) {
        console.log("No friendIds found for user:", userId);
        return [];
    }

    console.log("Loading friends:", userData.friendIds);

    // Fetch each friend's profile directly by their uid (document ID)
    const friends: UserProfile[] = [];

    for (const friendId of userData.friendIds) {
        const friendDoc = await getDoc(doc(db, "users", friendId));
        if (friendDoc.exists()) {
            const data = friendDoc.data() as UserProfile;
            friends.push({ ...data, uid: friendDoc.id });
        } else {
            console.warn("Friend document not found:", friendId);
        }
    }

    console.log("Loaded friends:", friends);
    return friends;
};

// --- User Search ---

export const searchUsers = async (searchTerm: string): Promise<UserProfile[]> => {
    if (!searchTerm || searchTerm.length < 3) return [];

    // Simple prefix search on displayName
    // Note: Firestore text search is limited. We can emulate "startsWith" using >= and <=
    // But this is case-sensitive usually.

    // Ideally use Algolia, but for pure Firebase:
    const usersRef = collection(db, "users");

    // We will fetch a batch and filter client side for simplicity given likely small user base, 
    // or usage of >= term && < term + '\uf8ff'

    // Let's try exact/prefix match
    const q = query(
        usersRef,
        where("displayName", ">=", searchTerm),
        where("displayName", "<=", searchTerm + '\uf8ff'),
        limit(20)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => {
        const data = doc.data() as UserProfile;
        return { ...data, uid: doc.id }; // Ensure uid is present
    });
};

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
        const data = snap.data() as UserProfile;
        return { ...data, uid: snap.id };
    }
    return null;
};
