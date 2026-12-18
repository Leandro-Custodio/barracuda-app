import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase/server";

function getBarracudaPublicId(rawUrl: unknown, cloudName: string): string | null {
  if (typeof rawUrl !== "string") return null;
  try {
    const url = new URL(rawUrl);
    if (url.hostname !== `res.cloudinary.com` || !url.pathname.startsWith(`/${cloudName}/image/upload/`)) {
      return null;
    }
    const path = url.pathname.replace(`/${cloudName}/image/upload/`, "");
    const withoutVersion = path.replace(/^v\d+\//, "");
    const publicId = withoutVersion.replace(/\.[a-zA-Z0-9]+$/, "");
    return publicId.startsWith("barracuda/trips/") ? publicId : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Usuário não autenticado." }, { status: 401 });

  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY ?? process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY)?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: "Credenciais do Cloudinary não configuradas." }, { status: 500 });
  }

  const body = (await request.json().catch(() => ({}))) as { urls?: unknown[] };
  const publicIds = [...new Set((body.urls ?? []).map((url) => getBarracudaPublicId(url, cloudName)).filter((id): id is string => Boolean(id)))];

  for (const publicId of publicIds) {
    const form = new URLSearchParams({ public_id: publicId, invalidate: "true" });
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Não foi possível remover uma das fotos do álbum." }, { status: 502 });
    }
  }

  return NextResponse.json({ destroyed: publicIds.length });
}
