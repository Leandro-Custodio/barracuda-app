import { describe, expect, it, vi } from "vitest";
import {
  findMunicipalityAtCoordinates,
  getCurrentCoordinates,
  loadGeoJsonCentroids,
} from "../../app/lib/geoCentroids";

const municipalityGeoJson = {
  features: [
    {
      properties: { ibge_code: "4200001" },
      geometry: {
        type: "Polygon",
        coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]],
      },
    },
    {
      properties: { CD_MUN: "4200002" },
      geometry: {
        type: "MultiPolygon",
        coordinates: [[[[20, 20], [30, 20], [30, 30], [20, 30], [20, 20]]]],
      },
    },
  ],
};

describe("geographic helpers", () => {
  it("loads municipal centroids and resolves coordinates inside polygons", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => municipalityGeoJson,
    });
    vi.stubGlobal("fetch", fetchMock);

    const centroids = await loadGeoJsonCentroids();

    expect(centroids.get("4200001")).toEqual({ latitude: 4, longitude: 4 });
    expect(await findMunicipalityAtCoordinates(5, 5)).toBe("4200001");
    expect(await findMunicipalityAtCoordinates(25, 25)).toBe("4200002");
    expect(await findMunicipalityAtCoordinates(50, 50)).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith("/geo/brMunicipalitiesSimplified.json");
  });

  it("returns the browser's current GPS coordinates", async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: -27.2, longitude: -48.6 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);
    });
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

    await expect(getCurrentCoordinates()).resolves.toEqual({
      latitude: -27.2,
      longitude: -48.6,
    });
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });

  it("explains how to continue when GPS permission is denied", async () => {
    const getCurrentPosition = vi.fn(
      (_success: PositionCallback, error?: PositionErrorCallback | null) => {
        error?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError);
      }
    );
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

    await expect(getCurrentCoordinates()).rejects.toThrow(
      "A permissão de localização foi negada. Você ainda pode escolher a cidade manualmente."
    );
  });
});
