import type { SupabaseClient } from "@supabase/supabase-js";
import type { Photo } from "../types/database";

const BUCKET_NAME = "barracuda-photos";

export function getBarracudaPhotoUrl(
  supabase: SupabaseClient,
  storagePathOrUrl: string
): string {
  if (!storagePathOrUrl) return "";

  if (/^https?:\/\//i.test(storagePathOrUrl)) {
    return storagePathOrUrl;
  }

  const { data } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(storagePathOrUrl);
  return data.publicUrl;
}

export interface UploadVisitPhotoInput {
  tripId: string;
  tripVisitId: string;
  file: File;
  caption?: string | null;
  stopPointId?: string | null;
  takenAt?: string | null;
  sortOrder?: number;
}

interface CloudinarySignResponse {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
}

export async function uploadVisitPhoto(
  supabase: SupabaseClient,
  input: UploadVisitPhotoInput
): Promise<Photo> {
  const desiredFolder = `barracuda/trips/${input.tripId}/visits/${input.tripVisitId}`;

  const signRes = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder: desiredFolder }),
  });

  if (!signRes.ok) {
    const errBody = (await signRes.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      errBody?.error || "Não foi possível autorizar o envio da foto."
    );
  }

  const signData = (await signRes.json()) as CloudinarySignResponse;

  const formData = new FormData();
  formData.append("file", input.file);
  formData.append("api_key", signData.apiKey);
  formData.append("timestamp", String(signData.timestamp));
  formData.append("signature", signData.signature);
  formData.append("folder", signData.folder);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${signData.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => "");
    throw new Error(
      `Erro ao enviar foto para o Cloudinary: ${uploadRes.status} ${errText}`
    );
  }

  const uploadedData = (await uploadRes.json()) as {
    secure_url?: string;
  };

  if (!uploadedData.secure_url) {
    throw new Error("Cloudinary não retornou a URL segura da imagem.");
  }

  const { data, error: dbError } = await supabase
    .from("photos")
    .insert({
      trip_visit_id: input.tripVisitId,
      stop_point_id: input.stopPointId ?? null,
      storage_path: uploadedData.secure_url,
      caption: input.caption?.trim() || null,
      taken_at: input.takenAt || null,
      sort_order: input.sortOrder ?? 0,
    })
    .select("*")
    .single();

  if (dbError) {
    throw new Error(`Erro ao registrar foto no diário: ${dbError.message}`);
  }

  return data as Photo;
}