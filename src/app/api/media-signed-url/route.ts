import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client } from "@/lib/s3";

export async function POST(request: Request) {
    try {
        const { key } = await request.json();

        if (!key) {
            return NextResponse.json({ error: "Missing key" }, { status: 400 });
        }

        const command = new GetObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: key,
        });

        // URL valid for 1 hour
        const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

        return NextResponse.json({ url });
    } catch (error) {
        console.error("Error generating signed URL:", error);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
