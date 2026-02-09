import { db } from "./firebase";
import {
    collection,
    doc,
    setDoc,
    getDoc,
    getDocs,
    updateDoc,
    query,
    where,
    orderBy,
    limit,
    arrayUnion,
    onSnapshot,
    Unsubscribe
} from "firebase/firestore";
import { Conversation, Message } from "@/types";
import { nanoid } from "nanoid";

// --- Conversations ---

/**
 * Get or create a conversation between two users
 */
export const getOrCreateConversation = async (
    userId1: string,
    userId2: string
): Promise<string> => {
    // Sort user IDs to ensure consistent conversation ID
    const participants = [userId1, userId2].sort();

    // Check if conversation already exists
    const q = query(
        collection(db, "conversations"),
        where("participants", "==", participants)
    );

    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
        return snapshot.docs[0].id;
    }

    // Create new conversation
    const id = nanoid();
    await setDoc(doc(db, "conversations", id), {
        id,
        participants,
        createdAt: new Date().toISOString()
    });

    return id;
};

/**
 * Get all conversations for a user
 */
export const getConversations = async (userId: string): Promise<Conversation[]> => {
    const q = query(
        collection(db, "conversations"),
        where("participants", "array-contains", userId),
        orderBy("lastMessageAt", "desc")
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Conversation);
};

/**
 * Subscribe to conversations updates
 */
export const subscribeToConversations = (
    userId: string,
    callback: (conversations: Conversation[]) => void
): Unsubscribe => {
    const q = query(
        collection(db, "conversations"),
        where("participants", "array-contains", userId)
    );

    return onSnapshot(q, (snapshot) => {
        const conversations = snapshot.docs.map(doc => doc.data() as Conversation);
        // Sort by lastMessageAt
        conversations.sort((a, b) => {
            if (!a.lastMessageAt) return 1;
            if (!b.lastMessageAt) return -1;
            return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
        });
        callback(conversations);
    });
};

// --- Messages ---

/**
 * Send an encrypted message
 */
export const sendMessage = async (
    conversationId: string,
    senderId: string,
    encryptedContent: string,
    iv: string
): Promise<string> => {
    // Get conversation to get participants
    const convoRef = doc(db, "conversations", conversationId);
    const convoSnap = await getDoc(convoRef);
    if (!convoSnap.exists()) throw new Error("Conversation not found");
    const participants = convoSnap.data().participants;

    const id = nanoid();
    const createdAt = new Date().toISOString();

    await setDoc(doc(db, "messages", id), {
        id,
        conversationId,
        senderId,
        participants, // Include participants for security rules
        encryptedContent,
        iv,
        createdAt,
        readBy: [senderId] // Sender has read their own message
    });

    // Update conversation's last message
    await updateDoc(convoRef, {
        lastMessage: encryptedContent.substring(0, 50), // Preview (still encrypted)
        lastMessageAt: createdAt,
        readBy: [senderId] // Reset readBy to just the sender for new message
    });

    return id;
};

/**
 * Get all messages in a conversation
 */
export const getMessages = async (conversationId: string, userId: string): Promise<Message[]> => {
    const q = query(
        collection(db, "messages"),
        where("conversationId", "==", conversationId),
        where("participants", "array-contains", userId),
        orderBy("createdAt", "asc")
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Message);
};

/**
 * Subscribe to messages in a conversation
 */
export const subscribeToMessages = (
    conversationId: string,
    userId: string,
    callback: (messages: Message[]) => void
): Unsubscribe => {
    const q = query(
        collection(db, "messages"),
        where("conversationId", "==", conversationId),
        where("participants", "array-contains", userId),
        orderBy("createdAt", "asc")
    );

    return onSnapshot(q, (snapshot) => {
        const messages = snapshot.docs.map(doc => doc.data() as Message);
        callback(messages);
    });
};

/**
 * Mark a message as read
 */
export const markAsRead = async (messageId: string, userId: string): Promise<void> => {
    const messageRef = doc(db, "messages", messageId);
    await updateDoc(messageRef, {
        readBy: arrayUnion(userId)
    });
};

/**
 * Mark all messages in a conversation as read
 */
export const markConversationAsRead = async (
    conversationId: string,
    userId: string
): Promise<void> => {
    const messages = await getMessages(conversationId, userId);
    const unreadMessages = messages.filter(m => !m.readBy.includes(userId));

    const promises = unreadMessages.map(m => markAsRead(m.id, userId));
    await Promise.all(promises);

    // Also mark the conversation as read by this user
    const convoRef = doc(db, "conversations", conversationId);
    await updateDoc(convoRef, {
        readBy: arrayUnion(userId)
    });
};
