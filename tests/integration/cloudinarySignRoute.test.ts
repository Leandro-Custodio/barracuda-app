// @vitest-environment node

import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createServerSupabaseClient: vi.fn() }));

vi.mock("../../app/lib/supabase/server", () => ({
  createServerSupabaseClient: mocks.createServerSupabaseClient,
}));

import { POST } from "../../app/api/cloudinary/sign/route";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/cloudinary/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function setAuthenticatedUser(user: { id: string } | null) {
  mocks.createServerSupabaseClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user }, error: null }),
    },
  });
}

describe("Cloudinary signing route integration", () => {
  beforeEach(() => {
    mocks.createServerSupabaseClient.mockReset();
    vi.stubEnv("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME", "barracuda-test");
    vi.stubEnv("CLOUDINARY_API_KEY", "api-key-test");
    vi.stubEnv("CLOUDINARY_API_SECRET", "secret-test");
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_999);
  });

  it("rejects upload signing when the session has no authenticated user", async () => {
    setAuthenticatedUser(null);

    const response = await POST(jsonRequest({ folder: "barracuda/trips/trip-1" }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Usuário não autenticado." });
  });

  it("returns a Cloudinary signature for an authenticated, valid upload folder", async () => {
    setAuthenticatedUser({ id: "family-user" });

    const response = await POST(jsonRequest({ folder: " barracuda/trips/trip-1/visits/visit-1 " }));
    const result = await response.json();
    const expectedSignature = crypto
      .createHash("sha1")
      .update("folder=barracuda/trips/trip-1/visits/visit-1&timestamp=1700000000secret-test")
      .digest("hex");

    expect(response.status).toBe(200);
    expect(result).toEqual({
      cloudName: "barracuda-test",
      apiKey: "api-key-test",
      timestamp: 1700000000,
      signature: expectedSignature,
      folder: "barracuda/trips/trip-1/visits/visit-1",
    });
  });

  it("falls back to the safe root folder for an invalid folder path", async () => {
    setAuthenticatedUser({ id: "family-user" });

    const response = await POST(jsonRequest({ folder: "../../private" }));
    const result = await response.json();
    const expectedSignature = crypto
      .createHash("sha1")
      .update("folder=barracuda&timestamp=1700000000secret-test")
      .digest("hex");

    expect(response.status).toBe(200);
    expect(result).toMatchObject({ folder: "barracuda", signature: expectedSignature });
  });

  it("reports missing server credentials without returning an upload signature", async () => {
    setAuthenticatedUser({ id: "family-user" });
    vi.stubEnv("CLOUDINARY_API_SECRET", "");

    const response = await POST(jsonRequest({ folder: "barracuda/trips/trip-1" }));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Credenciais do Cloudinary não configuradas no servidor.",
    });
  });
});
