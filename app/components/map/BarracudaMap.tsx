"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import type {
  ExpressionSpecification,
  Map as MapLibreMap,
  Popup,
} from "maplibre-gl";
import type {
  MapColorMode,
  MapStopPointPin,
  MunicipalityMapStat,
} from "../../types/database";

if (
  typeof window !== "undefined" &&
  typeof maplibregl.setWorkerUrl === "function"
) {
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
}

interface BarracudaMapProps {
  statsByIbge: Record<string, MunicipalityMapStat>;
  stopPoints: MapStopPointPin[];
  showStopPoints?: boolean;
  colorMode?: MapColorMode;
  selectedIbgeCode?: string | null;
  onSelectMunicipality?: (ibgeCode: string) => void;
  onSelectStopPoint?: (stop: MapStopPointPin) => void;
  geoJsonUrl?: string;
}

const SFS_COORDS: [number, number] = [-48.6383, -26.2433];

function buildFillColorExpression(
  statsByIbge: Record<string, MunicipalityMapStat>,
  colorMode: MapColorMode
): ExpressionSpecification {
  const cases: (string | number | ExpressionSpecification)[] = [];

  for (const [ibgeCode, stat] of Object.entries(statsByIbge)) {
    const isVisited = stat.visit_count > 0 || stat.is_home_base;
    if (!isVisited) continue;

    let color = "#2563eb";

    if (stat.custom_color) {
      color = stat.custom_color;
    } else if (stat.is_home_base) {
      color = "#0f172a"; // Base oficial do Barracuda em São Francisco do Sul
    } else if (colorMode === "year") {
      const year = stat.last_visited_year ?? 0;
      if (year >= 2026) color = "#1d4ed8";
      else if (year === 2025) color = "#0284c7";
      else if (year === 2024) color = "#0d9488";
      else color = "#475569";
    } else {
      if (stat.visit_count >= 4) color = "#1e3a8a";
      else if (stat.visit_count >= 2) color = "#2563eb";
      else color = "#38bdf8";
    }

    cases.push(["==", ["to-string", ["get", "ibge_code"]], ibgeCode], color);
  }

  return [
    "case",
    ...cases,
    "#e2e8f0", // Municípios ainda não coloridos
  ] as ExpressionSpecification;
}

export function BarracudaMap({
  statsByIbge,
  stopPoints,
  showStopPoints = true,
  colorMode = "frequency",
  selectedIbgeCode = null,
  onSelectMunicipality,
  onSelectStopPoint,
  geoJsonUrl = "/geo/brMunicipalitiesSimplified.json",
}: BarracudaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const isLoadedRef = useRef(false);

  const onSelectMunicipalityRef = useRef(onSelectMunicipality);
  const onSelectStopPointRef = useRef(onSelectStopPoint);
  const stopPointsRef = useRef(stopPoints);

  useEffect(() => {
    onSelectMunicipalityRef.current = onSelectMunicipality;
    onSelectStopPointRef.current = onSelectStopPoint;
    stopPointsRef.current = stopPoints;
  }, [onSelectMunicipality, onSelectStopPoint, stopPoints]);

  // Inicializa o mapa uma única vez
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [
          {
            id: "osm-base",
            type: "raster",
            source: "osm",
            paint: {
              "raster-opacity": 0.45,
            },
          },
        ],
      },
      center: SFS_COORDS,
      zoom: 7,
      minZoom: 3,
      maxZoom: 14,
    });

    map.addControl(new maplibregl.NavigationControl(), "top-right");
    popupRef.current = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 10,
    });

    map.on("load", async () => {
      try {
        const res = await fetch(geoJsonUrl);
        if (!res.ok) {
          throw new Error(`Falha ao carregar GeoJSON (${res.status})`);
        }
        const rawGeoJson = await res.json();

        // Normaliza `ibge_code` caso o GeoJSON venha com `CD_MUN` (padrão IBGE)
        if (Array.isArray(rawGeoJson.features)) {
          for (const feature of rawGeoJson.features) {
            const props = feature.properties ?? {};
            const code = String(props.ibge_code ?? props.CD_MUN ?? "").trim();
            feature.properties = {
              ...props,
              ibge_code: code,
            };
          }
        }

        map.addSource("municipalities", {
          type: "geojson",
          data: rawGeoJson,
        });

        map.addLayer({
          id: "municipalities-fill",
          type: "fill",
          source: "municipalities",
          paint: {
            "fill-color": buildFillColorExpression(statsByIbge, colorMode),
            "fill-opacity": [
              "case",
              ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
              0.85,
              0.58,
            ],
          },
        });

        map.addLayer({
          id: "municipalities-outline",
          type: "line",
          source: "municipalities",
          paint: {
            "line-color": [
              "case",
              ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
              "#ea580c",
              "#1e293b",
            ],
            "line-width": [
              "case",
              ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
              2.5,
              0.7,
            ],
          },
        });

        map.addSource("stop-points", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: [],
          },
        });

        map.addLayer({
          id: "stop-points-circle",
          type: "circle",
          source: "stop-points",
          layout: {
            visibility: showStopPoints ? "visible" : "none",
          },
          paint: {
            "circle-radius": 6,
            "circle-color": "#ea580c",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });

        map.on("mousemove", "municipalities-fill", (e) => {
          map.getCanvas().style.cursor = "pointer";
          const feature = e.features?.[0];
          if (!feature || !popupRef.current) return;

          const ibgeCode = String(feature.properties?.ibge_code ?? "");
          const cityName = String(
            feature.properties?.name ?? feature.properties?.NM_MUN ?? "Município"
          );
          const uf = String(feature.properties?.uf ?? feature.properties?.SIGLA_UF ?? "");
          const stat = statsByIbge[ibgeCode];

          const visitsText = stat?.is_home_base
            ? "Base do Barracuda"
            : stat && stat.visit_count > 0
              ? `${stat.visit_count} ${stat.visit_count === 1 ? "visita" : "visitas"}`
              : "Ainda não visitado";

          popupRef.current
            .setLngLat(e.lngLat)
            .setHTML(
              `<div style="font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.35;">
                <strong>${cityName}</strong>${uf ? ` - ${uf}` : ""}<br/>
                <span style="color: #334155;">${visitsText}</span>
              </div>`
            )
            .addTo(map);
        });

        map.on("mouseleave", "municipalities-fill", () => {
          map.getCanvas().style.cursor = "";
          popupRef.current?.remove();
        });

        map.on("click", "municipalities-fill", (e) => {
          const feature = e.features?.[0];
          const ibgeCode = String(feature?.properties?.ibge_code ?? "").trim();
          if (ibgeCode && onSelectMunicipalityRef.current) {
            onSelectMunicipalityRef.current(ibgeCode);
          }
        });

        map.on("click", "stop-points-circle", (e) => {
          const feature = e.features?.[0];
          const stopId = String(feature?.properties?.id ?? "");
          if (!stopId || !onSelectStopPointRef.current) return;

          const matched = stopPointsRef.current.find((s) => s.id === stopId);
          if (matched) {
            onSelectStopPointRef.current(matched);
          }
        });

        isLoadedRef.current = true;
      } catch (err) {
        console.error("Erro ao inicializar camadas do BarracudaMap:", err);
      }
    });

    mapRef.current = map;

    return () => {
      isLoadedRef.current = false;
      popupRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoJsonUrl]);

  // Atualiza cores e seleção dos municípios quando stats/filtros mudam
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;

    if (map.getLayer("municipalities-fill")) {
      map.setPaintProperty(
        "municipalities-fill",
        "fill-color",
        buildFillColorExpression(statsByIbge, colorMode)
      );
      map.setPaintProperty("municipalities-fill", "fill-opacity", [
        "case",
        ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
        0.85,
        0.58,
      ]);
    }

    if (map.getLayer("municipalities-outline")) {
      map.setPaintProperty("municipalities-outline", "line-color", [
        "case",
        ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
        "#ea580c",
        "#1e293b",
      ]);
      map.setPaintProperty("municipalities-outline", "line-width", [
        "case",
        ["==", ["to-string", ["get", "ibge_code"]], selectedIbgeCode ?? ""],
        2.5,
        0.7,
      ]);
    }
  }, [statsByIbge, colorMode, selectedIbgeCode]);

  // Atualiza pinos de parada e visibilidade
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoadedRef.current) return;

    const source = map.getSource("stop-points") as
      | maplibregl.GeoJSONSource
      | undefined;

    if (source) {
      const features = stopPoints
        .filter((s) => s.latitude !== null && s.longitude !== null)
        .map((s) => ({
          type: "Feature" as const,
          geometry: {
            type: "Point" as const,
            coordinates: [Number(s.longitude), Number(s.latitude)],
          },
          properties: {
            id: s.id,
            name: s.name,
            category: s.category,
          },
        }));

      source.setData({
        type: "FeatureCollection",
        features,
      });
    }

    if (map.getLayer("stop-points-circle")) {
      map.setLayoutProperty(
        "stop-points-circle",
        "visibility",
        showStopPoints ? "visible" : "none"
      );
    }
  }, [stopPoints, showStopPoints]);

  return (
    <div className="relative h-[520px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
      <div ref={containerRef} className="h-full w-full" />
      <button
        type="button"
        onClick={() =>
          mapRef.current?.flyTo({ center: SFS_COORDS, zoom: 7.5 })
        }
        className="absolute bottom-4 left-4 z-10 rounded-xl border border-slate-300 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm backdrop-blur hover:bg-slate-50"
      >
        Base SFS
      </button>
      {/* Legenda de Cores no Mapa */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-[235px] rounded-xl border border-slate-200/90 bg-white/95 p-3 text-[11px] text-slate-700 shadow-md backdrop-blur">
        <p className="mb-1.5 font-extrabold uppercase tracking-wider text-slate-900">
          Legenda do Mapa
        </p>
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm bg-slate-900" />
            <span>Base Oficial (São Francisco do Sul)</span>
          </li>
          {colorMode === "frequency" ? (
            <>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-sky-400" />
                <span>1 visita registrada</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-blue-600" />
                <span>2 a 3 visitas</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-blue-900" />
                <span>4+ visitas (&quot;Quintal do Barracuda&quot;)</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-blue-700" />
                <span>Visitada em 2026+</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-sky-600" />
                <span>Visitada em 2025</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-teal-600" />
                <span>Visitada em 2024 ou anterior</span>
              </li>
            </>
          )}
          <li className="flex items-center gap-2 pt-0.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-white bg-orange-600 shadow-sm" />
            <span>Ponto de parada do motorhome</span>
          </li>
        </ul>
      </div>

      {/* Botão Centralizar na Base SFS */}
      <button
        type="button"
        onClick={() =>
          mapRef.current?.flyTo({ center: SFS_COORDS, zoom: 7.5 })
        }
        className="absolute bottom-4 left-[256px] z-10 hidden rounded-xl border border-slate-300 bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm backdrop-blur transition hover:bg-slate-50 sm:block"
      >
        Ir para Base SFS
      </button>

      {/* Rosa dos Ventos Náutica (canto superior esquerdo / inferior direito) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 right-3 z-10 flex h-12 w-12 items-center justify-center rounded-full border border-slate-300/90 bg-white/90 text-[10px] font-black text-slate-800 shadow-sm backdrop-blur"
      >
        <div className="relative flex h-full w-full items-center justify-center">
          <span className="absolute top-0.5 text-blue-800">N</span>
          <span className="absolute bottom-0.5 text-slate-600">S</span>
          <span className="absolute left-1 text-slate-600">W</span>
          <span className="absolute right-1 text-slate-600">E</span>
          <span className="h-2 w-2 rotate-45 bg-amber-500" />
        </div>
      </div>
    </div>
  );
}