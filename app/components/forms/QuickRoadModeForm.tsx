"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { addTripVisit, createTrip } from "../../services/tripsService";
import { uploadVisitPhoto } from "../../services/storageService";
import { getMunicipalityCentroid, type LngLatPoint } from "../../lib/geoCentroids";
import { LocationPicker } from "./LocationPicker";
import type { Municipality, StopPointCategory, Trip } from "../../types/database";

interface QuickRoadModeFormProps {
  initialCities: Municipality[];
  existingTrips: Pick<Trip, "id" | "title" | "start_date">[];
  isAuthenticated?: boolean;
}

export function QuickRoadModeForm({
  initialCities,
  existingTrips,
  isAuthenticated,
}: QuickRoadModeFormProps) {
  const router = useRouter();
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Municipality[]>(initialCities.slice(0, 8));
  const [city, setCity] = useState<Municipality | null>(null);
  const [stopName, setStopName] = useState("");
  const [category, setCategory] = useState<StopPointCategory>("pernoite");
  const [quickNote, setQuickNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [location, setLocation] = useState<LngLatPoint | null>(null);
  const [tripChoice, setTripChoice] = useState(existingTrips.length ? "" : "new");
  const [newTripTitle, setNewTripTitle] = useState("");
  const [amenities, setAmenities] = useState({ has_water: false, has_electricity: false, rv_friendly: false, has_restrooms: false, has_dump_station: false });
  const [draftReady, setDraftReady] = useState(false);
  const [draftNotice, setDraftNotice] = useState(false);
  const selectedTripChoice = tripChoice && tripChoice !== "new" && !existingTrips.some((trip) => trip.id === tripChoice)
    ? existingTrips.length ? "" : "new"
    : tripChoice;

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem("barracuda-road-draft-v1");
        if (raw) {
          const draft = JSON.parse(raw) as Record<string, unknown>;
          if (typeof draft.query === "string") setQuery(draft.query);
          if (draft.city) setCity(draft.city as Municipality);
          if (typeof draft.stopName === "string") setStopName(draft.stopName);
          if (typeof draft.category === "string") setCategory(draft.category as StopPointCategory);
          if (typeof draft.quickNote === "string") setQuickNote(draft.quickNote);
          if (draft.location) setLocation(draft.location as LngLatPoint);
          if (typeof draft.tripChoice === "string") setTripChoice(draft.tripChoice);
          if (typeof draft.newTripTitle === "string") setNewTripTitle(draft.newTripTitle);
          if (draft.amenities) setAmenities(draft.amenities as typeof amenities);
          setDraftNotice(true);
        }
      } catch { localStorage.removeItem("barracuda-road-draft-v1"); }
      finally { setDraftReady(true); }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    if (!query && !city && !stopName && !quickNote && !newTripTitle) {
      localStorage.removeItem("barracuda-road-draft-v1");
      return;
    }
    localStorage.setItem("barracuda-road-draft-v1", JSON.stringify({ query, city, stopName, category, quickNote, location, tripChoice: selectedTripChoice, newTripTitle, amenities }));
  }, [draftReady, query, city, stopName, category, quickNote, location, selectedTripChoice, newTripTitle, amenities]);

  useEffect(() => {
    const q = query.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!q) {
        setResults(initialCities.slice(0, 8));
        return;
      }
      const supabase = createClient();
      const { data } = await supabase
        .from("municipalities")
        .select("*")
        .or(`name.ilike.%${q}%,uf.ilike.%${q}%`)
        .order("is_home_base", { ascending: false })
        .order("name", { ascending: true })
        .limit(10);

      if (!cancelled && data) {
        setResults(data as Municipality[]);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, initialCities]);

  async function handleQuickSave(e: React.FormEvent) {
    e.preventDefault();
    if (!city) {
      setMessage("Toque na cidade onde o Barracuda está agora.");
      return;
    }
    if (existingTrips.length > 0 && !selectedTripChoice) {
      setMessage("Escolha a viagem em que este registro deve entrar.");
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const supabase = createClient();
      let tripId = selectedTripChoice !== "new" ? selectedTripChoice : "";

      if (selectedTripChoice === "new" || !tripId) {
        const created = await createTrip(supabase, {
          title: newTripTitle.trim() || `Expedição ${city.name} (${today.slice(0, 4)})`,
          start_date: today,
        });
        tripId = created.id;
      }

      const centroid = await getMunicipalityCentroid(city.ibge_code, city);
      const stops = stopName.trim()
        ? [
          {
            category,
            name: stopName.trim(),
            rating: 5,
            notes: quickNote.trim() || null,
            latitude: location?.latitude ?? centroid?.latitude ?? city.latitude,
            longitude: location?.longitude ?? centroid?.longitude ?? city.longitude,
            ...amenities,
          },
        ]
        : [];

      const visit = await addTripVisit(supabase, {
        trip_id: tripId,
        municipality_ibge_code: city.ibge_code,
        visited_at: today,
        nights_stayed: category === "pernoite" || category === "camping" ? 1 : 0,
        diary_title: stopName.trim() || `Parada em ${city.name}`,
        diary_notes: quickNote.trim() || null,
        stop_points: stops,
      });

      if (photoFile) {
        await uploadVisitPhoto(supabase, {
          tripId,
          tripVisitId: visit.id,
          file: photoFile,
          caption: quickNote.trim() || stopName.trim() || city.name,
          takenAt: today,
        });
      }

      router.push("/viagens");
      router.refresh();
      localStorage.removeItem("barracuda-road-draft-v1");
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Não foi possível salvar agora."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleQuickSave} className="space-y-4">
      {draftNotice && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold text-blue-900">
        <span>Rascunho recuperado neste dispositivo. A foto precisa ser selecionada novamente.</span>
        <button type="button" onClick={() => { localStorage.removeItem("barracuda-road-draft-v1"); setDraftNotice(false); setCity(null); setQuery(""); setStopName(""); setQuickNote(""); setLocation(null); }}>Descartar rascunho</button>
      </div>}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block text-sm font-black text-slate-900">
          1. Onde o Barracuda está agora?
        </label>
        <LocationPicker
          onLocated={({ municipality, coordinates }) => { setCity(municipality); setQuery(""); setLocation(coordinates); }}
          className="mt-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900"
        />
        <input
          type="text"
          placeholder="Digite a cidade..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setCity(null); setLocation(null); }}
          className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-base"
        />

        {city && (
          <div className="mt-2.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white">
            ✓ {city.name} - {city.uf}
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap gap-2">
          {results.map((item) => (
            <button
              key={item.ibge_code}
              type="button"
              onClick={() => {
                setCity(item);
                setLocation(null);
                setQuery("");
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
                city?.ibge_code === item.ibge_code
                  ? "bg-blue-700 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
            >
              {item.name} - {item.uf}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <label className="block text-sm font-black text-slate-900">
          2. Ponto de parada ou foto rápida (opcional)
        </label>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              ["pernoite", "Pernoite"],
              ["camping", "Camping"],
              ["apoio_agua_luz", "Água / Luz"],
              ["mirante_praia", "Praia/Mirante"],
              ["gastronomia", "Comer"],
              ["oficina", "Oficina"],
            ] as Array<[StopPointCategory, string]>
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setCategory(val)}
              className={`rounded-xl py-2.5 text-xs font-extrabold ${
                category === val
                  ? "bg-orange-500 text-slate-950"
                  : "border border-slate-200 bg-slate-50 text-slate-700"
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="text"
          placeholder="Nome do local (ex.: Orla, Camping, Posto...)"
          value={stopName}
          onChange={(e) => setStopName(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
        />

        {stopName.trim() && <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-slate-700">
          {([["has_water", "Água"], ["has_electricity", "Energia"], ["rv_friendly", "Motorhome"], ["has_restrooms", "Banheiros"], ["has_dump_station", "Descarte"]] as const).map(([key, label]) => <label key={key} className="flex items-center gap-1.5"><input type="checkbox" checked={amenities[key]} onChange={(event) => setAmenities((value) => ({ ...value, [key]: event.target.checked }))} />{label}</label>)}
        </div>}

        <input
          type="text"
          placeholder="Recado rápido da estrada..."
          value={quickNote}
          onChange={(e) => setQuickNote(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
        />

        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
          className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-xl file:border-0 file:bg-blue-50 file:px-4 py-2 file:text-xs file:font-bold file:text-blue-800"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="road-trip" className="block text-sm font-black text-slate-900">3. Em qual viagem salvar?</label>
        {existingTrips.length > 0 ? <select id="road-trip" required value={selectedTripChoice} onChange={(event) => setTripChoice(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm">
          <option value="" disabled>Escolha uma viagem</option>
          <option value="new">Criar nova expedição</option>
          {existingTrips.map((trip) => <option key={trip.id} value={trip.id}>{trip.title} · {trip.start_date}</option>)}
        </select> : <p className="mt-1 text-xs text-slate-600">Ainda não há viagens registradas; uma nova expedição será criada.</p>}
        {selectedTripChoice === "new" && <input value={newTripTitle} onChange={(event) => setNewTripTitle(event.target.value)} type="text" placeholder="Nome da nova expedição (opcional)" className="mt-2 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />}
      </div>

      {message && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
          {message}
        </div>
      )}

      {isAuthenticated ? (
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-2xl bg-blue-700 py-4 text-base font-black text-white shadow-md hover:bg-blue-800 disabled:opacity-50"
        >
          {saving ? "Salvando na Estrada..." : "Registrar Agora"}
        </button>
      ) : (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center space-y-2.5">
          <p className="text-xs font-extrabold text-amber-950">
            Você está navegando como visitante. Faça login para registrar na estrada.
          </p>
          <a
            href="/login?next=/na-estrada"
            className="inline-block w-full rounded-xl bg-slate-900 py-3 text-sm font-black text-white hover:bg-slate-800"
          >
            Fazer login
          </a>
        </div>
      )}
    </form>
  );
}
