import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Usuário não autenticado." },
        { status: 401 }
      );
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = (
      process.env.CLOUDINARY_API_KEY ??
      process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY
    )?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Credenciais do Cloudinary não configuradas no servidor." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      folder?: string;
    };

    const safeFolder =
      body.folder && /^barracuda\/[a-zA-Z0-9/_-]+$/.test(body.folder.trim())
        ? body.folder.trim()
        : "barracuda";

    const timestamp = Math.floor(Date.now() / 1000);

    // O Cloudinary exige que os parâmetros a serem assinados estejam em ordem alfabética
    const paramsToSign = `folder=${safeFolder}&timestamp=${timestamp}`;
    const signature = crypto
      .createHash("sha1")
      .update(`${paramsToSign}${apiSecret}`)
      .digest("hex");

    return NextResponse.json({
      cloudName,
      apiKey,
      timestamp,
      signature,
      folder: safeFolder,
    });
  } catch {
    return NextResponse.json(
      { error: "Erro ao gerar assinatura de upload." },
      { status: 500 }
    );
  }
}