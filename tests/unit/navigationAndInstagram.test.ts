import { describe, expect, it } from "vitest";
import { normalizeInstagramUrl } from "../../app/lib/instagram";
import { getGoogleMapsUrl, getWazeUrl } from "../../app/lib/navigationLinks";

describe("normalizeInstagramUrl", () => {
  it("normalizes a valid Instagram URL and adds HTTPS when omitted", () => {
    expect(normalizeInstagramUrl("  instagram.com/p/abc123  ")).toBe(
      "https://instagram.com/p/abc123"
    );
  });

  it("accepts Instagram subdomains but rejects lookalike hosts", () => {
    expect(normalizeInstagramUrl("https://www.instagram.com/reel/abc123/")).toContain(
      "www.instagram.com/reel/abc123"
    );
    expect(normalizeInstagramUrl("https://instagram.com.example.org/p/abc123")).toBeNull();
    expect(normalizeInstagramUrl("https://example.org/?next=instagram.com")).toBeNull();
  });

  it("returns null for empty and malformed values", () => {
    expect(normalizeInstagramUrl("   ")).toBeNull();
    expect(normalizeInstagramUrl("http://[invalid")).toBeNull();
  });
});

describe("navigation links", () => {
  it("creates a Google Maps search URL with coordinates and a label", () => {
    const url = new URL(getGoogleMapsUrl(-27.1, -48.5, "Camping do Barracuda"));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
    expect(url.searchParams.get("query")).toBe("-27.1,-48.5 (Camping do Barracuda)");
  });

  it("creates a Waze route URL with navigation enabled", () => {
    expect(getWazeUrl("-27.1", "-48.5")).toBe(
      "https://waze.com/ul?ll=-27.1,-48.5&navigate=yes"
    );
  });
});
