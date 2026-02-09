import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "@/lib/s3";
import { nanoid } from "nanoid";

export async function POST(request: Request) {
    try {
        const { filename, filetype, roomId } = await request.json();

        if (!filename || !filetype || !roomId) {
            return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
        }

        // Generate a unique file name
        const ext = filename.split(".").pop();
        const key = `rooms/${roomId}/${nanoid()}.${ext}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: key,
            ContentType: filetype,
            // ACL: 'public-read', // Not recommended for private buckets, we'll use signed URLs or just private if access is via CloudFront/SignedURL
        });

        const url = await getSignedUrl(s3Client, command, { expiresIn: 60 });

        return NextResponse.json({ url, key });
    } catch (error) {
        console.error("Error generating signed URL:", error);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
