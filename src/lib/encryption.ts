// Client-side encryption utilities for E2E encrypted messaging
// Using Web Crypto API for AES-256-GCM encryption

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;

/**
 * Generate a random encryption key for a conversation
 */
export async function generateKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
        {
            name: ALGORITHM,
            length: KEY_LENGTH,
        },
        true, // extractable
        ['encrypt', 'decrypt']
    );
}

/**
 * Derive a deterministic key from conversation ID
 * This allows both participants to have the same key without key exchange
 */
export async function deriveKeyFromConversationId(conversationId: string): Promise<CryptoKey> {
    // Use conversation ID as seed for deterministic key generation
    const encoder = new TextEncoder();
    const data = encoder.encode(conversationId);

    // Hash the conversation ID to get key material
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);

    // Import as AES key
    return await crypto.subtle.importKey(
        'raw',
        hashBuffer,
        { name: ALGORITHM, length: KEY_LENGTH },
        true,
        ['encrypt', 'decrypt']
    );
}

/**
 * Encrypt a message
 * Returns { encryptedContent: base64, iv: base64 }
 */
export async function encryptMessage(
    message: string,
    key: CryptoKey
): Promise<{ encryptedContent: string; iv: string }> {
    const encoder = new TextEncoder();
    const data = encoder.encode(message);

    // Generate random IV
    const iv = crypto.getRandomValues(new Uint8Array(12));

    // Encrypt
    const encryptedBuffer = await crypto.subtle.encrypt(
        {
            name: ALGORITHM,
            iv: iv,
        },
        key,
        data
    );

    // Convert to base64 for storage
    const encryptedContent = btoa(String.fromCharCode(...new Uint8Array(encryptedBuffer)));
    const ivBase64 = btoa(String.fromCharCode(...iv));

    return { encryptedContent, iv: ivBase64 };
}

/**
 * Decrypt a message
 */
export async function decryptMessage(
    encryptedContent: string,
    iv: string,
    key: CryptoKey
): Promise<string> {
    try {
        // Convert from base64
        const encryptedBuffer = Uint8Array.from(atob(encryptedContent), c => c.charCodeAt(0));
        const ivBuffer = Uint8Array.from(atob(iv), c => c.charCodeAt(0));

        // Decrypt
        const decryptedBuffer = await crypto.subtle.decrypt(
            {
                name: ALGORITHM,
                iv: ivBuffer,
            },
            key,
            encryptedBuffer
        );

        // Convert to string
        const decoder = new TextDecoder();
        return decoder.decode(decryptedBuffer);
    } catch (error) {
        console.error('Decryption failed:', error);
        return '[Encrypted message - unable to decrypt]';
    }
}

/**
 * Export key to store in localStorage
 */
export async function exportKey(key: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('raw', key);
    return btoa(String.fromCharCode(...new Uint8Array(exported)));
}

/**
 * Import key from localStorage
 */
export async function importKey(keyString: string): Promise<CryptoKey> {
    const keyBuffer = Uint8Array.from(atob(keyString), c => c.charCodeAt(0));
    return await crypto.subtle.importKey(
        'raw',
        keyBuffer,
        { name: ALGORITHM, length: KEY_LENGTH },
        true,
        ['encrypt', 'decrypt']
    );
}

/**
 * Store encryption key in localStorage
 */
export function storeKey(conversationId: string, keyString: string): void {
    const keys = getStoredKeys();
    keys[conversationId] = keyString;
    localStorage.setItem('encryption_keys', JSON.stringify(keys));
}

/**
 * Get encryption key from localStorage
 */
export function getStoredKeyString(conversationId: string): string | null {
    const keys = getStoredKeys();
    return keys[conversationId] || null;
}

/**
 * Get all stored keys
 */
function getStoredKeys(): Record<string, string> {
    const stored = localStorage.getItem('encryption_keys');
    return stored ? JSON.parse(stored) : {};
}

/**
 * Get or create encryption key for a conversation
 */
export async function getOrCreateKey(conversationId: string): Promise<CryptoKey> {
    // Check if key exists in localStorage
    const storedKey = getStoredKeyString(conversationId);

    if (storedKey) {
        return await importKey(storedKey);
    }

    // Generate new key from conversation ID (deterministic)
    const key = await deriveKeyFromConversationId(conversationId);

    // Store it
    const keyString = await exportKey(key);
    storeKey(conversationId, keyString);

    return key;
}
