import { describe, expect, it, vi } from "vitest";
import { getBarracudaPhotoUrl } from "../../app/services/storageService";
import { createSupabaseMock } from "../helpers/supabaseMock";

describe("getBarracudaPhotoUrl", () => {
  it("returns an existing Cloudinary URL without modifying it", () => {
    const { client } = createSupabaseMock();
    const url = "https://res.cloudinary.com/demo/image/upload/trip/photo.jpg";

    expect(getBarracudaPhotoUrl(client, url)).toBe(url);
  });

  it("resolves a storage path through the Barracuda photos bucket", () => {
    const { client, getPublicUrl } = createSupabaseMock();

    expect(getBarracudaPhotoUrl(client, "trip/photo.jpg")).toBe(
      "https://storage.test/trip/photo.jpg"
    );
    expect(getPublicUrl).toHaveBeenCalledWith("trip/photo.jpg");
  });

  it("returns an empty URL for an empty path", () => {
    const { client, getPublicUrl } = createSupabaseMock();

    expect(getBarracudaPhotoUrl(client, "")).toBe("");
    expect(vi.mocked(getPublicUrl)).not.toHaveBeenCalled();
  });
});
