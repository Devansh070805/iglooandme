export interface UserProfile {
    uid: string;
    email: string | null;
    displayName?: string;
    photoURL?: string;
    bio?: string;
    friendIds?: string[];
}

export interface Room {
    id: string;
    name: string;
    code: string;
    description?: string;
    adminId: string;
    memberIds: string[];
    createdAt: string;
    coverImage?: string;
}

export interface MediaItem {
    id: string;
    roomId: string;
    url: string;
    type: 'image' | 'video';
    thumbnailUrl?: string;
    uploadedBy: string;
    uploadedAt: string;
    width?: number;
    height?: number;
    caption?: string;
}

export interface FriendRequest {
    id: string;
    fromUserId: string;
    toUserId: string;
    status: 'pending' | 'accepted' | 'rejected';
    createdAt: string;
}

export interface Post {
    id: string;
    userId: string;           // Author's uid
    content: string;          // Post caption/text
    media?: {                 // Array of media items
        url: string;          // S3 key for image/video
        type: 'image' | 'video';
    }[];
    createdAt: string;
    likes: string[];          // Array of user IDs who liked
    commentCount: number;     // Denormalized count
}

export interface Comment {
    id: string;
    postId: string;
    userId: string;
    content: string;
    createdAt: string;
}

export interface Conversation {
    id: string;
    participants: string[];        // Array of user IDs (2 for DM)
    lastMessage?: string;          // Encrypted preview
    lastMessageAt?: string;
    createdAt: string;
    readBy?: string[];             // Array of user IDs who have read the latest message
}

export interface Message {
    id: string;
    conversationId: string;
    senderId: string;
    encryptedContent: string;      // E2E encrypted message
    iv: string;                    // Initialization vector for decryption
    createdAt: string;
    readBy: string[];              // Array of user IDs who read the message
}
