import { db } from "./firebase";
import {
    collection,
    doc,
    setDoc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    arrayUnion,
    arrayRemove,
    increment
} from "firebase/firestore";
import { Post, Comment, UserProfile } from "@/types";
import { nanoid } from "nanoid";

// --- Posts ---

export const createPost = async (
    userId: string,
    content: string,
    media?: { url: string; type: 'image' | 'video' }[]
): Promise<string> => {
    const id = nanoid();
    await setDoc(doc(db, "posts", id), {
        id,
        userId,
        content,
        media: media || [],
        createdAt: new Date().toISOString(),
        likes: [],
        commentCount: 0
    });
    return id;
};

export const getFeed = async (userId: string): Promise<Post[]> => {
    // Get user's friends
    const userDoc = await getDoc(doc(db, "users", userId));
    if (!userDoc.exists()) return [];

    const userData = userDoc.data() as UserProfile;
    const friendIds = userData.friendIds || [];

    // Include user's own posts
    const userIds = [userId, ...friendIds];

    if (userIds.length === 0) return [];

    // Fetch posts from friends and self
    // Note: Firestore 'in' query limited to 10 items, so we'll fetch individually for now
    const posts: Post[] = [];

    for (const uid of userIds) {
        const q = query(
            collection(db, "posts"),
            where("userId", "==", uid),
            orderBy("createdAt", "desc"),
            limit(20)
        );
        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            posts.push(doc.data() as Post);
        });
    }

    // Sort all posts by date
    posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return posts.slice(0, 50); // Limit to 50 most recent posts
};

export const getUserPosts = async (userId: string): Promise<Post[]> => {
    const q = query(
        collection(db, "posts"),
        where("userId", "==", userId),
        orderBy("createdAt", "desc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Post);
};

export const likePost = async (postId: string, userId: string): Promise<void> => {
    const postRef = doc(db, "posts", postId);
    await updateDoc(postRef, {
        likes: arrayUnion(userId)
    });
};

export const unlikePost = async (postId: string, userId: string): Promise<void> => {
    const postRef = doc(db, "posts", postId);
    await updateDoc(postRef, {
        likes: arrayRemove(userId)
    });
};

export const deletePost = async (postId: string, userId: string): Promise<void> => {
    const postRef = doc(db, "posts", postId);
    const postSnap = await getDoc(postRef);

    if (!postSnap.exists()) throw new Error("Post not found");

    const post = postSnap.data() as Post;
    if (post.userId !== userId) throw new Error("Unauthorized");

    await deleteDoc(postRef);

    // Also delete all comments for this post
    const commentsQuery = query(collection(db, "comments"), where("postId", "==", postId));
    const commentsSnap = await getDocs(commentsQuery);
    const deletePromises = commentsSnap.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
};

// --- Comments ---

export const addComment = async (
    postId: string,
    userId: string,
    content: string
): Promise<string> => {
    const id = nanoid();
    await setDoc(doc(db, "comments", id), {
        id,
        postId,
        userId,
        content,
        createdAt: new Date().toISOString()
    });

    // Increment comment count on post
    const postRef = doc(db, "posts", postId);
    await updateDoc(postRef, {
        commentCount: increment(1)
    });

    return id;
};

export const getComments = async (postId: string): Promise<Comment[]> => {
    const q = query(
        collection(db, "comments"),
        where("postId", "==", postId),
        orderBy("createdAt", "asc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Comment);
};

export const deleteComment = async (commentId: string, userId: string): Promise<void> => {
    const commentRef = doc(db, "comments", commentId);
    const commentSnap = await getDoc(commentRef);

    if (!commentSnap.exists()) throw new Error("Comment not found");

    const comment = commentSnap.data() as Comment;
    if (comment.userId !== userId) throw new Error("Unauthorized");

    await deleteDoc(commentRef);

    // Decrement comment count on post
    const postRef = doc(db, "posts", comment.postId);
    await updateDoc(postRef, {
        commentCount: increment(-1)
    });
};
