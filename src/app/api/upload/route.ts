import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Generate a signed upload URL for Supabase Storage.
 * The client compresses the image first, then uploads directly to Supabase.
 */
export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const fileName = body?.fileName as string | undefined;
  const contentType = body?.contentType as string | undefined;

  if (!fileName || !contentType) {
    return NextResponse.json(
      { error: "fileName and contentType are required" },
      { status: 400 }
    );
  }

  // Validate content type — only images allowed
  if (!contentType.startsWith("image/")) {
    return NextResponse.json(
      { error: "Only image uploads are allowed" },
      { status: 400 }
    );
  }

  const supabase = createAdminClient();

  // Generate a unique path: products/{userId}/{timestamp}-{fileName}
  const timestamp = Date.now();
  const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${user.id}/${timestamp}-${sanitizedName}`;

  const { data, error } = await supabase.storage
    .from("products")
    .createSignedUploadUrl(path);

  if (error) {
    console.error("Supabase signed URL error:", error);
    return NextResponse.json(
      { error: "Failed to generate upload URL" },
      { status: 500 }
    );
  }

  // Return the signed URL and the eventual public URL
  const publicUrl = supabase.storage.from("products").getPublicUrl(path).data.publicUrl;

  return NextResponse.json({
    signedUrl: data.signedUrl,
    token: data.token,
    publicUrl,
    path,
  });
}
