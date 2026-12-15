"use client";

import { useState } from "react";
import { createClient } from "../../lib/supabase/client";
import { getMapPayload, getMunicipalityDetails } from "../../services/mapService";
import { BarracudaMap } from "../../components/map/BarracudaMap";
import { CityDrawer } from "../../components/map/CityDrawer";
import type {
  MapColorMode,
  MapPayload,
  MunicipalityDetailsPayload,
  Trip,
} from "../../types/database";

interface MapWorkspaceProps {
  initialPayload: MapPayload;
  initialTrips: Pick<Trip, "id" | "title" | "start_date">[];
  isAuthenticated: boolean;
}

export function MapWorkspace({
  initialPayload,
  initialTrips,
  isAuthenticated,
}: MapWorkspaceProps) {
  const [payload, setPayload] = useState<MapPayload>(initialPayload);
  const [trips, setTrips] = useState(initialTrips);
  const [colorMode, setColorMode] = useState<MapColorMode>("frequency");
  const [showStopPoints, setShowStopPoints] = useState(true);

  const [selectedIbgeCode, setSelectedIbgeCode] = useState<string | null>(null);
  const [cityDetails, setCityDetails] =
    useState<MunicipalityDetailsPayload | null>(null);
  const [loadingCity, setLoadingCity] = useState(false);

  async function handleSelectMunicipality(ibgeCode: string) {
    setSelectedIbgeCode(ibgeCode);
    setLoadingCity(true);
    try {
      const supabase = createClient();
      const details = await getMunicipalityDetails(supabase, ibgeCode);
      setCityDetails(details);
    } catch (err) {
      console.error("Erro ao carregar detalhes da cidade:", err);
    } finally {
      setLoadingCity(false);
    }
  }

  async function handleRecordSaved(ibgeCode: string) {
    const supabase = createClient();
    const [freshMap, freshCity, tripsRes] = await Promise.all([
      getMapPayload(supabase),
      getMunicipalityDetails(supabase, ibgeCode),
      supabase
        .from("trips")
        .select("id, title, start_date")
        .order("start_date", { ascending: false }),
    ]);

    setPayload(freshMap);
    setCityDetails(freshCity);
    if (tripsRes.data) {
      setTrips(tripsRes.data as Pick<Trip, "id" | "title" | "start_date">[]);
    }
  }

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Municípios Coloridos
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {payload.summary.visitedMunicipalitiesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Estados</p>
          <p className="mt-1 text-2xl font-extrabold text-blue-700">
            {payload.summary.visitedStatesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Passagens / Viagens
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {payload.summary.totalVisitsCount}{" "}
            <span className="text-sm font-normal text-slate-500">
              ({payload.summary.totalTripsCount} viagens)
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Pontos de Parada
          </p>
          <p className="mt-1 text-2xl font-extrabold text-orange-600">
            {payload.summary.totalStopPointsCount}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <label
          htmlFor="quick-city-select"
          className="text-xs font-semibold text-slate-700"
        >
          Abrir cidade:
        </label>
        <select
          id="quick-city-select"
          value={selectedIbgeCode ?? ""}
          onChange={(e) => {
            if (e.target.value) {
              void handleSelectMunicipality(e.target.value);
            }
          }}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-900"
        >
          <option value="">Selecione um município...</option>
          {Object.values(payload.statsByIbge)
            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
            .map((city) => (
              <option key={city.ibge_code} value={city.ibge_code}>
                {city.name} - {city.uf}
                {city.is_home_base ? " (Base Barracuda)" : ""}
              </option>
            ))}
        </select>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Colorir por:</span>
          <button
            type="button"
            onClick={() => setColorMode("frequency")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${colorMode === "frequency"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
          >
            Frequência de Visitas
          </button>
          <button
            type="button"
            onClick={() => setColorMode("year")}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${colorMode === "year"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
          >
            Último Ano
          </button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={showStopPoints}
            onChange={(e) => setShowStopPoints(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-orange-600"
          />
          Mostrar pontos de parada
        </label>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          className={
            selectedIbgeCode ? "lg:col-span-7 xl:col-span-8" : "lg:col-span-12"
          }
        >
          <BarracudaMap
            statsByIbge={payload.statsByIbge}
            stopPoints={payload.stopPoints}
            showStopPoints={showStopPoints}
            colorMode={colorMode}
            selectedIbgeCode={selectedIbgeCode}
            onSelectMunicipality={handleSelectMunicipality}
            onSelectStopPoint={(stop) =>
              handleSelectMunicipality(stop.municipality_ibge_code)
            }
          />
        </div>

        {selectedIbgeCode && (
          <div className="h-[520px] lg:col-span-5 xl:col-span-4">
            <CityDrawer
              isOpen={Boolean(selectedIbgeCode)}
              isLoading={loadingCity}
              details={cityDetails}
              availableTrips={trips}
              isAuthenticated={isAuthenticated}
              onClose={() => {
                setSelectedIbgeCode(null);
                setCityDetails(null);
              }}
              onRecordSaved={handleRecordSaved}
            />
          </div>
        )}
      </section>
    </div>
  );
}