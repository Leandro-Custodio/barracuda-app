"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { addTripVisit, createTrip } from "../../services/tripsService";
import { uploadVisitPhoto } from "../../services/storageService";
import { getMunicipalityCentroid } from "../../lib/geoCentroids";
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
  const today = new Date().toISOString().slice(0, 10);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Municipality[]>(initialCities.slice(0, 8));
  const [city, setCity] = useState<Municipality | null>(null);
  const [stopName, setStopName] = useState("");
  const [category, setCategory] = useState<StopPointCategory>("pernoite");
  const [quickNote, setQuickNote] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!q) {
        setResults(initialCities.slice(0, 8));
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

    setSaving(true);
    setMessage(null);

    try {
      const supabase = createClient();
      let tripId = existingTrips[0]?.id;

      if (!tripId) {
        const created = await createTrip(supabase, {
          title: `Expedição ${city.name} (${today.slice(0, 4)})`,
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
            latitude: centroid?.latitude ?? city.latitude,
            longitude: centroid?.longitude ?? city.longitude,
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
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block text-sm font-black text-slate-900">
          1. Onde o Barracuda está agora?
        </label>
        <input
          type="text"
          placeholder="Digite a cidade..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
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