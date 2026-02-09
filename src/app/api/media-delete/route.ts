import { NextResponse } from "next/server";
import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "@/lib/s3";

export async function POST(request: Request) {
    try {
        const { key } = await request.json();

        if (!key) {
            return NextResponse.json({ error: "Missing key" }, { status: 400 });
        }

        const command = new DeleteObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: key,
        });

        await s3Client.send(command);

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting S3 object:", error);
        return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
}
