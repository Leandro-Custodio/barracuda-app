import type { SupabaseClient } from "@supabase/supabase-js";
import type { Photo } from "../types/database";

async function destroyCloudinaryPhotos(photos: Photo[]): Promise<boolean> {
  const urls = photos
    .map((photo) => photo.storage_path)
    .filter((path) => /^https?:\/\//i.test(path));
  if (!urls.length) return true;

  const response = await fetch("/api/cloudinary/destroy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ urls }),
  });
  return response.ok;
}

export async function deleteVisitWithMedia(
  supabase: SupabaseClient,
  visitId: string,
  photos: Photo[]
) {
  const { error } = await supabase.rpc("delete_barracuda_visit", { p_visit_id: visitId });
  if (error) throw new Error(`Erro ao excluir passagem: ${error.message}`);
  return destroyCloudinaryPhotos(photos);
}

export async function deleteTripWithMedia(
  supabase: SupabaseClient,
  tripId: string,
  photos: Photo[]
) {
  const { error } = await supabase.rpc("delete_barracuda_trip", { p_trip_id: tripId });
  if (error) throw new Error(`Erro ao excluir viagem: ${error.message}`);
  return destroyCloudinaryPhotos(photos);
}

export async function deleteStopWithMedia(
  supabase: SupabaseClient,
  stopId: string,
  photos: Photo[]
) {
  const { error } = await supabase.rpc("delete_barracuda_stop", { p_stop_id: stopId });
  if (error) throw new Error(`Erro ao excluir ponto de parada: ${error.message}`);
  return destroyCloudinaryPhotos(photos);
}
