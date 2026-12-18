"use client";

import { startTransition, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { addTripVisit, createTrip } from "../../services/tripsService";
import { uploadVisitPhoto } from "../../services/storageService";
import { normalizeInstagramUrl } from "../../lib/instagram";
import type {
  Municipality,
  StopPointCategory,
  Trip,
} from "../../types/database";
import { getMunicipalityCentroid } from "../../lib/geoCentroids";
import { LocationPicker } from "./LocationPicker";

interface FullLogFormProps {
  municipalities: Municipality[];
  existingTrips: Pick<Trip, "id" | "title" | "start_date">[];
  isAuthenticated?: boolean;
}

interface DraftStopPoint {
  category: StopPointCategory;
  name: string;
  rating: number;
  notes: string;
  instagramUrl: string;
  latitude: number | null;
  longitude: number | null;
  has_water: boolean;
  has_electricity: boolean;
  rv_friendly: boolean;
  has_restrooms: boolean;
  has_dump_station: boolean;
}

const CATEGORY_OPTIONS: Array<{ value: StopPointCategory; label: string }> = [
  { value: "camping", label: "Camping" },
  { value: "pernoite", label: "Pernoite" },
  { value: "apoio_agua_luz", label: "Ponto de Apoio (Água/Luz)" },
  { value: "mirante_praia", label: "Praia / Mirante" },
  { value: "gastronomia", label: "Gastronomia / Restaurante" },
  { value: "oficina", label: "Oficina / Manutenção" },
];

function stripAccents(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getLocalToday(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function FullLogForm({
  municipalities,
  existingTrips,
  isAuthenticated,
}: FullLogFormProps) {
  const router = useRouter();

  // Passo 1: Viagem
  const [tripMode, setTripMode] = useState<"new" | "existing">(
    existingTrips.length > 0 ? "existing" : "new"
  );
  const [selectedTripId, setSelectedTripId] = useState(
    existingTrips[0]?.id ?? ""
  );
  const [tripTitle, setTripTitle] = useState("");
  const [tripStartDate, setTripStartDate] = useState(() => getLocalToday());
  const [tripEndDate, setTripEndDate] = useState("");
  const [tripOdometer, setTripOdometer] = useState("");
  const [tripSummary, setTripSummary] = useState("");
  const [tripInstagramUrl, setTripInstagramUrl] = useState("");

  // Passo 2: Município & Relato
  const [citySearch, setCitySearch] = useState("");
  const [cityOptions, setCityOptions] = useState<Municipality[]>(() =>
    municipalities.slice(0, 12)
  );
  const [searchingCities, setSearchingCities] = useState(false);
  const [selectedMunicipality, setSelectedMunicipality] =
    useState<Municipality | null>(null);
  const [visitedAt, setVisitedAt] = useState(() => getLocalToday());
  const [nightsStayed, setNightsStayed] = useState(1);
  const [diaryTitle, setDiaryTitle] = useState("");
  const [diaryNotes, setDiaryNotes] = useState("");

  // Passo 3: Pontos de Parada
  const [stops, setStops] = useState<DraftStopPoint[]>([
    { category: "camping", name: "", rating: 5, notes: "", instagramUrl: "", latitude: null, longitude: null, has_water: false, has_electricity: false, rv_friendly: false, has_restrooms: false, has_dump_station: false },
  ]);

  // Passo 4: Fotos
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [photoCaption, setPhotoCaption] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftNotice, setDraftNotice] = useState(false);

  useEffect(() => {
    let restoredDraft: Record<string, unknown> | null = null;
    try {
      const raw = localStorage.getItem("barracuda-full-log-draft-v1");
      if (raw) restoredDraft = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      localStorage.removeItem("barracuda-full-log-draft-v1");
    }

    startTransition(() => {
      if (restoredDraft) {
        const draft = restoredDraft;
        if (draft.tripMode === "new" || draft.tripMode === "existing") setTripMode(draft.tripMode);
        if (typeof draft.selectedTripId === "string") setSelectedTripId(draft.selectedTripId);
        if (typeof draft.tripTitle === "string") setTripTitle(draft.tripTitle);
        if (typeof draft.tripStartDate === "string") setTripStartDate(draft.tripStartDate);
        if (typeof draft.tripEndDate === "string") setTripEndDate(draft.tripEndDate);
        if (typeof draft.tripOdometer === "string") setTripOdometer(draft.tripOdometer);
        if (typeof draft.tripSummary === "string") setTripSummary(draft.tripSummary);
        if (typeof draft.tripInstagramUrl === "string") setTripInstagramUrl(draft.tripInstagramUrl);
        if (typeof draft.citySearch === "string") setCitySearch(draft.citySearch);
        if (draft.selectedMunicipality) setSelectedMunicipality(draft.selectedMunicipality as Municipality);
        if (typeof draft.visitedAt === "string") setVisitedAt(draft.visitedAt);
        if (typeof draft.nightsStayed === "number") setNightsStayed(draft.nightsStayed);
        if (typeof draft.diaryTitle === "string") setDiaryTitle(draft.diaryTitle);
        if (typeof draft.diaryNotes === "string") setDiaryNotes(draft.diaryNotes);
        if (Array.isArray(draft.stops)) setStops(draft.stops as DraftStopPoint[]);
        if (typeof draft.photoCaption === "string") setPhotoCaption(draft.photoCaption);
        setDraftNotice(true);
      }
      setDraftReady(true);
    });
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const hasDraftContent = Boolean(
      tripTitle || tripEndDate || tripOdometer || tripSummary || tripInstagramUrl || citySearch || selectedMunicipality ||
      diaryTitle || diaryNotes || photoCaption || visitedAt !== getLocalToday() || tripStartDate !== getLocalToday() ||
      nightsStayed !== 1 || stops.some((stop) => stop.name || stop.notes || stop.instagramUrl || stop.latitude !== null || stop.has_water || stop.has_electricity || stop.rv_friendly || stop.has_restrooms || stop.has_dump_station)
    );
    if (!hasDraftContent) {
      localStorage.removeItem("barracuda-full-log-draft-v1");
      return;
    }
    localStorage.setItem("barracuda-full-log-draft-v1", JSON.stringify({
      tripMode, selectedTripId, tripTitle, tripStartDate, tripEndDate, tripOdometer, tripSummary, tripInstagramUrl,
      citySearch, selectedMunicipality, visitedAt, nightsStayed, diaryTitle, diaryNotes, stops, photoCaption,
    }));
  }, [draftReady, tripMode, selectedTripId, tripTitle, tripStartDate, tripEndDate, tripOdometer, tripSummary, tripInstagramUrl, citySearch, selectedMunicipality, visitedAt, nightsStayed, diaryTitle, diaryNotes, stops, photoCaption]);

  useEffect(() => {
    const rawQuery = citySearch.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!rawQuery) {
        setCityOptions(municipalities.slice(0, 12));
        setSearchingCities(false);
        return;
      }

      setSearchingCities(true);
      try {
        const supabase = createClient();

        // Se o usuário digitou "Lages - SC" ou "Lages/SC", separa nome e UF
        const matchCityUf = rawQuery.match(/^(.+?)\s*[-/]\s*([a-zA-Z]{2})$/);
        const namePart = matchCityUf ? matchCityUf[1].trim() : rawQuery;
        const ufPart = matchCityUf ? matchCityUf[2].trim() : null;

        let queryBuilder = supabase
          .from("municipalities")
          .select("*")
          .ilike("name", `%${namePart}%`);

        if (ufPart) {
          queryBuilder = queryBuilder.ilike("uf", ufPart);
        } else if (rawQuery.length === 2) {
          const safeQuery = rawQuery.replace(/[,()]/g, " ");
          queryBuilder = supabase
            .from("municipalities")
            .select("*")
            .or(`name.ilike.%${safeQuery}%,uf.ilike.${safeQuery}`);
        }

        const { data, error } = await queryBuilder
          .order("is_home_base", { ascending: false })
          .order("name", { ascending: true })
          .limit(15);

        if (!cancelled) {
          if (!error && data && data.length > 0) {
            setCityOptions(data as Municipality[]);
          } else {
            // Fallback local sem acentos caso o banco tenha acentuação diferente
            const normQ = stripAccents(rawQuery);
            const localMatches = municipalities
              .filter(
                (m) =>
                  stripAccents(m.name).includes(normQ) ||
                  stripAccents(m.uf).includes(normQ) ||
                  stripAccents(`${m.name} - ${m.uf}`).includes(normQ)
              )
              .slice(0, 15);
            setCityOptions(localMatches);
          }
        }
      } finally {
        if (!cancelled) {
          setSearchingCities(false);
        }
      }
    }, rawQuery ? 180 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [citySearch, municipalities]);

  function updateStop(index: number, patch: Partial<DraftStopPoint>) {
    setStops((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function addEmptyStop() {
    setStops((prev) => [
      ...prev,
      {
        category: "mirante_praia",
        name: "",
        rating: 5,
        notes: "",
        instagramUrl: "",
        latitude: null,
        longitude: null,
        has_water: false,
        has_electricity: false,
        rv_friendly: false,
        has_restrooms: false,
        has_dump_station: false,
      },
    ]);
  }

  function removeStop(index: number) {
    setStops((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedMunicipality) {
      setErrorMsg("Selecione o município visitado pelo Barracuda.");
      return;
    }

    setSubmitting(true);
    setStatusText("Salvando viagem e colorindo município...");

    try {
      const supabase = createClient();
      let finalTripId = selectedTripId;

      if (tripMode === "new" || !finalTripId) {
        const finalTitle =
          tripTitle.trim() ||
          `Expedição ${selectedMunicipality.name} (${visitedAt.slice(0, 4)})`;

        const newTrip = await createTrip(supabase, {
          title: finalTitle,
          summary: tripSummary.trim() || null,
          start_date:
            tripMode === "new" && !tripStartDate.trim()
              ? visitedAt
              : tripStartDate || visitedAt,
          end_date: tripEndDate || null,
          odometer_km: tripOdometer ? Number(tripOdometer) : null,
          instagram_url: normalizeInstagramUrl(tripInstagramUrl),
        });
        finalTripId = newTrip.id;
      }

      const centroid = await getMunicipalityCentroid(selectedMunicipality.ibge_code, selectedMunicipality)

      const validStops = stops
        .filter((s) => s.name.trim().length > 0)
        .map((s) => ({
          category: s.category,
          name: s.name.trim(),
          rating: s.rating,
          notes: s.notes.trim() || null,
          instagram_url: normalizeInstagramUrl(s.instagramUrl),
          latitude: s.latitude ?? centroid?.latitude ?? selectedMunicipality.latitude,
          longitude: s.longitude ?? centroid?.longitude ?? selectedMunicipality.longitude,
          has_water: s.has_water,
          has_electricity: s.has_electricity,
          rv_friendly: s.rv_friendly,
          has_restrooms: s.has_restrooms,
          has_dump_station: s.has_dump_station,
        }));

      const createdVisit = await addTripVisit(supabase, {
        trip_id: finalTripId,
        municipality_ibge_code: selectedMunicipality.ibge_code,
        visited_at: visitedAt,
        nights_stayed: Number(nightsStayed) || 0,
        diary_title: diaryTitle.trim() || null,
        diary_notes: diaryNotes.trim() || null,
        stop_points: validStops,
      });

      if (selectedFiles.length > 0) {
        for (let i = 0; i < selectedFiles.length; i++) {
          setStatusText(
            `Enviando foto ${i + 1} de ${selectedFiles.length} para o álbum...`
          );
          await uploadVisitPhoto(supabase, {
            tripId: finalTripId,
            tripVisitId: createdVisit.id,
            file: selectedFiles[i],
            caption: photoCaption.trim() || null,
            takenAt: visitedAt,
            sortOrder: i,
          });
        }
      }

      router.push("/viagens");
      localStorage.removeItem("barracuda-full-log-draft-v1");
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar registro."
      );
      setStatusText(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {draftNotice && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-900">
        <span>Rascunho recuperado neste dispositivo. Fotos selecionadas precisam ser escolhidas novamente.</span>
        <button type="button" onClick={() => {
          localStorage.removeItem("barracuda-full-log-draft-v1"); setDraftNotice(false);
          setTripMode(existingTrips.length ? "existing" : "new"); setSelectedTripId(existingTrips[0]?.id ?? "");
          setTripTitle(""); setTripStartDate(getLocalToday()); setTripEndDate(""); setTripOdometer(""); setTripSummary(""); setTripInstagramUrl("");
          setCitySearch(""); setSelectedMunicipality(null); setVisitedAt(getLocalToday()); setNightsStayed(1); setDiaryTitle(""); setDiaryNotes("");
          setStops([{ category: "camping", name: "", rating: 5, notes: "", instagramUrl: "", latitude: null, longitude: null, has_water: false, has_electricity: false, rv_friendly: false, has_restrooms: false, has_dump_station: false }]);
          setSelectedFiles([]); setPhotoCaption("");
        }}>Descartar rascunho</button>
      </div>}
      {/* Bloco 1: Qual Viagem? */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-black text-slate-900">
          1. Qual viagem do Barracuda?
        </h3>

        {existingTrips.length > 0 && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setTripMode("existing")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                tripMode === "existing"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-slate-50 text-slate-700"
                }`}
            >
              Adicionar em viagem existente
            </button>
            <button
              type="button"
              onClick={() => setTripMode("new")}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                tripMode === "new"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-slate-50 text-slate-700"
                }`}
            >
              Criar nova viagem
            </button>
          </div>
        )}

        {tripMode === "existing" && existingTrips.length > 0 ? (
          <div className="mt-4">
            <label className="block text-xs font-bold text-slate-700">
              Selecione a viagem
            </label>
            <select
              value={selectedTripId}
              onChange={(e) => setSelectedTripId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {existingTrips.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.title} ({trip.start_date})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">
                Nome da viagem / expedição
              </label>
              <input
                type="text"
                placeholder="Ex.: Roteiro Litoral SC & Serra Gaúcha"
                value={tripTitle}
                onChange={(e) => setTripTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Data de saída
              </label>
              <input
                type="date"
                required
                value={tripStartDate}
                onChange={(e) => setTripStartDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Data de retorno (opcional)
              </label>
              <input
                type="date"
                value={tripEndDate}
                onChange={(e) => setTripEndDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Quilometragem rodada (km, opcional)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Ex.: 840"
                value={tripOdometer}
                onChange={(e) => setTripOdometer(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">
                Resumo geral da expedição (opcional)
              </label>
              <textarea
                rows={2}
                placeholder="Como foi a viagem no geral..."
                value={tripSummary}
                onChange={(e) => setTripSummary(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700">
                Link do post no Instagram da viagem (opcional)
              </label>
              <input
                type="url"
                placeholder="https://www.instagram.com/p/..."
                value={tripInstagramUrl}
                onChange={(e) => setTripInstagramUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Bloco 2: Cidade Visitada & Diário */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-black text-slate-900">
          2. Cidade visitada e relato do diário
        </h3>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700">
              Buscar município (ex.: Lages, Bombinhas, Pomerode, Gramado)
            </label>
            <LocationPicker
              municipalities={municipalities}
              onLocated={({ municipality }) => {
                if (municipality) {
                  setSelectedMunicipality(municipality);
                  setCitySearch(`${municipality.name} - ${municipality.uf}`);
                }
              }}
              className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900"
            />
            <input
              type="text"
              placeholder="Digite o nome da cidade..."
              value={citySearch}
              onChange={(e) => setCitySearch(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />

            {searchingCities && (
              <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                Buscando municípios...
              </p>
            )}

            {selectedMunicipality && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-900">
                <span>
                  Cidade selecionada: {selectedMunicipality.name} -{" "}
                  {selectedMunicipality.uf}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMunicipality(null)}
                  className="text-blue-700 hover:text-blue-950"
                >
                  ✕
                </button>
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-1.5">
              {cityOptions.map((city) => {
                const active =
                  selectedMunicipality?.ibge_code === city.ibge_code;
                return (
                  <button
                    key={city.ibge_code}
                    type="button"
                    onClick={() => setSelectedMunicipality(city)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? "bg-blue-700 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                  >
                    {city.name} - {city.uf}
                  </button>
                );
              })}
            </div>

            {citySearch.trim().length > 0 &&
              !searchingCities &&
              cityOptions.length === 0 && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Nenhum município encontrado para &ldquo;{citySearch.trim()}
                  &rdquo;.
                </p>
              )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Data da passagem
              </label>
              <input
                type="date"
                required
                value={visitedAt}
                onChange={(e) => setVisitedAt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                Noites dormidas no motorhome
              </label>
              <input
                type="number"
                min={0}
                value={nightsStayed}
                onChange={(e) => setNightsStayed(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Título do dia / passagem (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex.: Final de semana na Praia de Mariscal"
              value={diaryTitle}
              onChange={(e) => setDiaryTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700">
              História e observações da estrada
            </label>
            <textarea
              rows={3}
              placeholder="Conte como foi o trajeto do Agrale, o clima, lugares que conheceram..."
              value={diaryNotes}
              onChange={(e) => setDiaryNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Bloco 3: Pontos de Parada do Motorhome */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-slate-900">
            3. Pontos de parada do Barracuda
          </h3>
          <button
            type="button"
            onClick={addEmptyStop}
            className="rounded-xl border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 hover:bg-orange-100"
          >
            + Adicionar parada
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {stops.map((stop, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Tipo de parada
                  </label>
                  <select
                    value={stop.category}
                    onChange={(e) =>
                      updateStop(idx, {
                        category: e.target.value as StopPointCategory,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Nome do local / camping
                  </label>
                  <input
                    type="text"
                    placeholder="Ex.: Camping Canto Grande"
                    value={stop.name}
                    onChange={(e) => updateStop(idx, { name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Nota (1 a 5)
                  </label>
                  <select
                    value={stop.rating}
                    onChange={(e) =>
                      updateStop(idx, { rating: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? "estrela" : "estrelas"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-11">
                  <input
                    type="text"
                    placeholder="Dica prática para o motorhome (ex.: entrada larga, tem água/energia, sombra boa)..."
                    value={stop.notes}
                    onChange={(e) => updateStop(idx, { notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700 sm:col-span-11">
                  {([["has_water", "Água"], ["has_electricity", "Energia"], ["rv_friendly", "Adequado para motorhome"], ["has_restrooms", "Banheiros"], ["has_dump_station", "Descarte sanitário"]] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-1.5"><input type="checkbox" checked={stop[key]} onChange={(event) => updateStop(idx, { [key]: event.target.checked })} />{label}</label>
                  ))}
                  <LocationPicker
                    onLocated={({ coordinates }) => updateStop(idx, { latitude: coordinates.latitude, longitude: coordinates.longitude })}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-900"
                  >
                    {stop.latitude !== null ? "GPS salvo neste ponto ✓" : "Usar GPS neste ponto"}
                  </LocationPicker>
                </div>

                <div className="sm:col-span-11">
                  <label className="block text-[11px] font-bold text-slate-600">
                    Link do post no Instagram do local (opcional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.instagram.com/p/..."
                    value={stop.instagramUrl}
                    onChange={(e) =>
                      updateStop(idx, { instagramUrl: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                {stops.length > 1 && (
                  <div className="flex items-center justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => removeStop(idx)}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bloco 4: Fotos da Viagem */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-black text-slate-900">
          4. Fotos do álbum (opcional)
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Selecione uma ou mais fotos tiradas nessa cidade para guardar no
          diário.
        </p>

        <div className="mt-3 space-y-3">
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) =>
              setSelectedFiles(Array.from(e.target.files ?? []))
            }
            className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-xl file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-xs file:font-bold file:text-blue-800 hover:file:bg-blue-100"
          />

          {selectedFiles.length > 0 && (
            <p className="text-xs font-semibold text-blue-800">
              {selectedFiles.length}{" "}
              {selectedFiles.length === 1
                ? "foto selecionada"
                : "fotos selecionadas"}
            </p>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700">
              Legenda das fotos (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex.: Barracuda estacionado de frente para o mar"
              value={photoCaption}
              onChange={(e) => setPhotoCaption(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {statusText && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">
          {statusText}
        </div>
      )}

      {isAuthenticated ? (
        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-black text-white shadow-md transition hover:bg-blue-800 disabled:opacity-50"
          >
            {submitting
              ? "Salvando no Diário..."
              : "Salvar Viagem, Fotos e Colorir Mapa"}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-xs font-bold text-amber-950">
            Faça login para salvar novas viagens, paradas e fotos no diário.
          </p>
          <a
            href="/login?next=/registrar"
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-slate-800"
          >
            Entrar para registrar
          </a>
        </div>
      )}
    </form>
  );
}
