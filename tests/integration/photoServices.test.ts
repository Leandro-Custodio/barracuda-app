import { describe, expect, it, vi } from "vitest";
import { deleteTripWithMedia } from "../../app/services/diaryService";
import { uploadVisitPhoto } from "../../app/services/storageService";
import type { Photo } from "../../app/types/database";
import { createSupabaseMock } from "../helpers/supabaseMock";

const savedPhoto: Photo = {
  id: "photo-1",
  trip_visit_id: "visit-1",
  stop_point_id: "stop-1",
  storage_path: "https://res.cloudinary.com/barracuda/image/upload/photo.jpg",
  caption: "Camping da praia",
  taken_at: "2026-12-18",
  sort_order: 2,
  created_at: "2026-12-18T10:00:00.000Z",
};

describe("photo service integrations", () => {
  it("authorizes, uploads, and records photo metadata in sequence", async () => {
    const { client, calls } = createSupabaseMock({
      tables: { photos: { single: { data: savedPhoto, error: null } } },
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          cloudName: "barracuda",
          apiKey: "public-key",
          timestamp: 1700000000,
          signature: "signed-value",
          folder: "barracuda/trips/trip-1/visits/visit-1",
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ secure_url: savedPhoto.storage_path }),
      } as Response);
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["image bytes"], "barracuda.jpg", { type: "image/jpeg" });

    await expect(
      uploadVisitPhoto(client, {
        tripId: "trip-1",
        tripVisitId: "visit-1",
        stopPointId: "stop-1",
        file,
        caption: "  Camping da praia  ",
        takenAt: "2026-12-18",
        sortOrder: 2,
      })
    ).resolves.toEqual(savedPhoto);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/cloudinary/sign",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ folder: "barracuda/trips/trip-1/visits/visit-1" }),
      })
    );
    const uploadBody = fetchMock.mock.calls[1]?.[1]?.body as FormData;
    expect(fetchMock.mock.calls[1]?.[0]).toContain("/barracuda/image/upload");
    expect(uploadBody.get("file")).toBe(file);
    expect(uploadBody.get("signature")).toBe("signed-value");
    expect(calls.find((call) => call.table === "photos" && call.operation === "insert")?.args[0]).toEqual({
      trip_visit_id: "visit-1",
      stop_point_id: "stop-1",
      storage_path: savedPhoto.storage_path,
      caption: "Camping da praia",
      taken_at: "2026-12-18",
      sort_order: 2,
    });
  });

  it("does not send a photo to Cloudinary when signing is rejected", async () => {
    const { client, from } = createSupabaseMock();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Usuário não autenticado." }),
    } as Response);
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      uploadVisitPhoto(client, {
        tripId: "trip-1",
        tripVisitId: "visit-1",
        file: new File(["bytes"], "photo.jpg", { type: "image/jpeg" }),
      })
    ).rejects.toThrow("Usuário não autenticado.");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(from).not.toHaveBeenCalled();
  });

  it("deletes database records before asking Cloudinary to remove their photos", async () => {
    const { client, rpc } = createSupabaseMock();
    const fetchMock = vi.fn().mockResolvedValue({ ok: true } as Response);
    vi.stubGlobal("fetch", fetchMock);

    await expect(deleteTripWithMedia(client, "trip-1", [savedPhoto])).resolves.toBe(true);

    expect(rpc).toHaveBeenCalledWith("delete_barracuda_trip", { p_trip_id: "trip-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/cloudinary/destroy",
      expect.objectContaining({ body: JSON.stringify({ urls: [savedPhoto.storage_path] }) })
    );
  });

  it("does not delete external media if the database deletion fails", async () => {
    const { client } = createSupabaseMock({
      rpcResult: { data: null, error: { message: "RLS blocked" } },
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(deleteTripWithMedia(client, "trip-1", [savedPhoto])).rejects.toThrow(
      "Erro ao excluir viagem: RLS blocked"
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
