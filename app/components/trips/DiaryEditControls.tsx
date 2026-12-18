"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";
import { deleteStopWithMedia, deleteTripWithMedia, deleteVisitWithMedia } from "../../services/diaryService";
import type { Municipality, Photo, StopPoint, StopPointCategory, Trip, TripVisit } from "../../types/database";

const stopCategories: Array<[StopPointCategory, string]> = [
  ["camping", "Camping"], ["pernoite", "Pernoite"], ["apoio_agua_luz", "Água / luz"],
  ["mirante_praia", "Praia / mirante"], ["gastronomia", "Gastronomia"], ["oficina", "Oficina"],
];
const controlClass = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900";

function useDiaryMutation() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  return { router, busy, setBusy, message, setMessage };
}

export function TripEditControl({ trip, photos, isAuthenticated }: { trip: Trip; photos: Photo[]; isAuthenticated: boolean }) {
  const { router, busy, setBusy, message, setMessage } = useDiaryMutation();
  const [editing, setEditing] = useState(false);
  if (!isAuthenticated) return null;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(null);
    const form = new FormData(event.currentTarget);
    const supabase = createClient();
    const { error } = await supabase.from("trips").update({
      title: String(form.get("title") ?? "").trim(),
      start_date: String(form.get("start_date") ?? ""),
      end_date: String(form.get("end_date") ?? "") || null,
      odometer_km: String(form.get("odometer_km") ?? "") ? Number(form.get("odometer_km")) : null,
      summary: String(form.get("summary") ?? "").trim() || null,
      instagram_url: String(form.get("instagram_url") ?? "").trim() || null,
    }).eq("id", trip.id);
    if (error) { setBusy(false); setMessage(`Não foi possível salvar: ${error.message}`); return; }
    setBusy(false);
    setEditing(false); router.refresh();
  }

  async function remove() {
    if (!window.confirm(`Excluir a viagem “${trip.title}” e todas as passagens e fotos dela? Essa ação não pode ser desfeita.`)) return;
    setBusy(true); setMessage(null);
    try { const mediaRemoved = await deleteTripWithMedia(createClient(), trip.id, photos); router.refresh(); if (!mediaRemoved) window.alert("A viagem foi removida, mas não foi possível apagar todas as cópias das fotos no Cloudinary."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível excluir a viagem."); }
    finally { setBusy(false); }
  }

  return <div className="flex flex-wrap items-center gap-2 text-xs">
    <button type="button" className="rounded-lg border border-slate-600 px-2.5 py-1.5 font-bold text-slate-100" onClick={() => setEditing((value) => !value)}>{editing ? "Fechar edição" : "Editar viagem"}</button>
    <button type="button" disabled={busy} className="rounded-lg border border-red-300/50 px-2.5 py-1.5 font-bold text-red-200 disabled:opacity-50" onClick={remove}>{busy ? "Aguarde…" : "Excluir viagem"}</button>
    {message && <p role="alert" className="basis-full text-red-200">{message}</p>}
    {editing && <form onSubmit={save} className="mt-2 grid basis-full grid-cols-1 gap-2 rounded-xl bg-slate-800 p-3 sm:grid-cols-2">
      <input className={controlClass} name="title" aria-label="Nome da viagem" required defaultValue={trip.title} />
      <input className={controlClass} name="start_date" aria-label="Data de saída" type="date" required defaultValue={trip.start_date} />
      <input className={controlClass} name="end_date" aria-label="Data de retorno" type="date" defaultValue={trip.end_date ?? ""} />
      <input className={controlClass} name="odometer_km" aria-label="Quilometragem" type="number" min="0" placeholder="Quilometragem (km)" defaultValue={trip.odometer_km ?? ""} />
      <input className={`${controlClass} sm:col-span-2`} name="instagram_url" aria-label="Link do Instagram da viagem" type="url" placeholder="Link do Instagram" defaultValue={trip.instagram_url ?? ""} />
      <textarea className={`${controlClass} sm:col-span-2`} name="summary" aria-label="Resumo da viagem" rows={2} defaultValue={trip.summary ?? ""} />
      <button disabled={busy} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-black text-white disabled:opacity-50">{busy ? "Salvando…" : "Salvar viagem"}</button>
    </form>}
  </div>;
}

export function VisitEditControl({ visit, photos, municipalityName, municipalityUf, isAuthenticated }: { visit: TripVisit; photos: Photo[]; municipalityName: string; municipalityUf: string; isAuthenticated: boolean }) {
  const { router, busy, setBusy, message, setMessage } = useDiaryMutation();
  const [editing, setEditing] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<Municipality[]>([]);
  const [chosenMunicipality, setChosenMunicipality] = useState<Municipality | null>(null);

  useEffect(() => {
    const query = cityQuery.trim();
    if (query.length < 2 || !editing) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await createClient().from("municipalities").select("ibge_code,name,uf,region,latitude,longitude,is_home_base").ilike("name", `%${query}%`).order("name").limit(8);
      if (!cancelled && data) setCityResults(data as Municipality[]);
    }, 180);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [cityQuery, editing]);
  if (!isAuthenticated) return null;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(null);
    const form = new FormData(event.currentTarget);
    const supabase = createClient();
    const { error } = await supabase.from("trip_visits").update({
      visited_at: String(form.get("visited_at") ?? ""), nights_stayed: Number(form.get("nights_stayed") ?? 0),
      municipality_ibge_code: chosenMunicipality?.ibge_code ?? visit.municipality_ibge_code,
      diary_title: String(form.get("diary_title") ?? "").trim() || null,
      diary_notes: String(form.get("diary_notes") ?? "").trim() || null,
    }).eq("id", visit.id);
    if (error) { setBusy(false); setMessage(`Não foi possível salvar: ${error.message}`); return; }
    if (chosenMunicipality && chosenMunicipality.ibge_code !== visit.municipality_ibge_code) {
      const { error: stopsError } = await supabase.from("stop_points").update({ municipality_ibge_code: chosenMunicipality.ibge_code }).eq("trip_visit_id", visit.id);
      if (stopsError) { setBusy(false); setMessage(`A passagem foi alterada, mas as paradas não puderam ser atualizadas: ${stopsError.message}`); router.refresh(); return; }
    }
    setBusy(false);
    setEditing(false); setChosenMunicipality(null); router.refresh();
  }

  async function remove() {
    if (!window.confirm("Excluir esta passagem, as paradas e as fotos vinculadas? Essa ação não pode ser desfeita.")) return;
    setBusy(true); setMessage(null);
    try { const mediaRemoved = await deleteVisitWithMedia(createClient(), visit.id, photos); router.refresh(); if (!mediaRemoved) window.alert("A passagem foi removida, mas não foi possível apagar todas as cópias das fotos no Cloudinary."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível excluir a passagem."); }
    finally { setBusy(false); }
  }

  return <div className="mt-1 flex flex-wrap items-center gap-1.5">
    <button type="button" className="text-[11px] font-bold text-blue-700 underline" onClick={() => { setEditing((value) => !value); setCityQuery(""); setChosenMunicipality(null); }}>{editing ? "Fechar" : "Editar passagem"}</button>
    <button type="button" disabled={busy} className="text-[11px] font-bold text-red-700 underline disabled:opacity-50" onClick={remove}>{busy ? "Aguarde…" : "Excluir passagem"}</button>
    {message && <p role="alert" className="basis-full text-[11px] text-red-700">{message}</p>}
    {editing && <form onSubmit={save} className="mt-2 grid basis-full grid-cols-1 gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="block text-xs font-bold text-slate-700">Município atual: {municipalityName} - {municipalityUf}</label>
        <input className={`${controlClass} mt-1 w-full`} aria-label="Buscar novo município" placeholder="Buscar outro município para corrigir" value={cityQuery} onChange={(event) => { setCityQuery(event.target.value); setChosenMunicipality(null); }} />
        {chosenMunicipality && <p className="mt-1 text-xs font-bold text-blue-900">Selecionado: {chosenMunicipality.name} - {chosenMunicipality.uf}</p>}
        {editing && cityQuery.trim().length >= 2 && cityResults.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{cityResults.map((city) => <button type="button" key={city.ibge_code} onClick={() => { setChosenMunicipality(city); setCityQuery(""); setCityResults([]); }} className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-800 ring-1 ring-slate-200">{city.name} - {city.uf}</button>)}</div>}
      </div>
      <input className={controlClass} name="visited_at" aria-label="Data da passagem" type="date" required defaultValue={visit.visited_at} />
      <input className={controlClass} name="nights_stayed" aria-label="Noites dormidas" type="number" min="0" defaultValue={visit.nights_stayed} />
      <input className={`${controlClass} sm:col-span-2`} name="diary_title" aria-label="Título do relato" placeholder="Título" defaultValue={visit.diary_title ?? ""} />
      <textarea className={`${controlClass} sm:col-span-2`} name="diary_notes" aria-label="Relato" rows={2} defaultValue={visit.diary_notes ?? ""} />
      <button disabled={busy} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-black text-white">{busy ? "Salvando…" : "Salvar passagem"}</button>
    </form>}
  </div>;
}

export function StopEditControl({ stop, photos, isAuthenticated }: { stop: StopPoint; photos: Photo[]; isAuthenticated: boolean }) {
  const { router, busy, setBusy, message, setMessage } = useDiaryMutation();
  const [editing, setEditing] = useState(false);
  if (!isAuthenticated) return null;

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(null);
    const form = new FormData(event.currentTarget);
    const { error } = await createClient().from("stop_points").update({
      category: String(form.get("category")) as StopPointCategory,
      name: String(form.get("name") ?? "").trim(), notes: String(form.get("notes") ?? "").trim() || null,
      rating: Number(form.get("rating") ?? 0), has_water: form.has("has_water"), has_electricity: form.has("has_electricity"),
      rv_friendly: form.has("rv_friendly"), has_restrooms: form.has("has_restrooms"), has_dump_station: form.has("has_dump_station"),
      latitude: String(form.get("latitude") ?? "") ? Number(form.get("latitude")) : null,
      longitude: String(form.get("longitude") ?? "") ? Number(form.get("longitude")) : null,
      instagram_url: String(form.get("instagram_url") ?? "").trim() || null,
    }).eq("id", stop.id);
    setBusy(false);
    if (error) { setMessage(`Não foi possível salvar: ${error.message}`); return; }
    setEditing(false); router.refresh();
  }

  async function remove() {
    if (!window.confirm(`Excluir o ponto de parada “${stop.name}” e as fotos ligadas a ele?`)) return;
    setBusy(true); setMessage(null);
    try { const mediaRemoved = await deleteStopWithMedia(createClient(), stop.id, photos); router.refresh(); if (!mediaRemoved) window.alert("A parada foi removida, mas não foi possível apagar todas as cópias das fotos no Cloudinary."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível excluir a parada."); }
    finally { setBusy(false); }
  }

  return <div className="mt-1 flex flex-wrap gap-2">
    <button type="button" className="text-[11px] font-bold text-blue-700 underline" onClick={() => setEditing((value) => !value)}>{editing ? "Fechar" : "Editar parada"}</button>
    <button type="button" disabled={busy} className="text-[11px] font-bold text-red-700 underline disabled:opacity-50" onClick={remove}>{busy ? "Aguarde…" : "Excluir parada"}</button>
    {message && <p role="alert" className="basis-full text-[11px] text-red-700">{message}</p>}
    {editing && <form onSubmit={save} className="mt-2 grid basis-full grid-cols-1 gap-2 rounded-xl border border-orange-200 bg-white p-3 sm:grid-cols-2">
      <input className={controlClass} name="name" aria-label="Nome da parada" required defaultValue={stop.name} />
      <select className={controlClass} name="category" aria-label="Categoria da parada" defaultValue={stop.category}>{stopCategories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <select className={controlClass} name="rating" aria-label="Nota da parada" defaultValue={stop.rating ?? 5}>{[5,4,3,2,1].map((value) => <option key={value} value={value}>{value} estrelas</option>)}</select>
      <input className={controlClass} name="latitude" aria-label="Latitude" type="number" step="any" placeholder="Latitude" defaultValue={stop.latitude ?? ""} />
      <input className={controlClass} name="longitude" aria-label="Longitude" type="number" step="any" placeholder="Longitude" defaultValue={stop.longitude ?? ""} />
      <textarea className={`${controlClass} sm:col-span-2`} name="notes" aria-label="Observações da parada" rows={2} defaultValue={stop.notes ?? ""} />
      <input className={`${controlClass} sm:col-span-2`} name="instagram_url" aria-label="Link do Instagram da parada" type="url" placeholder="Link do Instagram" defaultValue={stop.instagram_url ?? ""} />
      <div className="grid grid-cols-2 gap-2 text-xs sm:col-span-2">
        {([["has_water","Água"],["has_electricity","Energia"],["rv_friendly","Adequado para motorhome"],["has_restrooms","Banheiros"],["has_dump_station","Descarte de sanitário"]] as const).map(([name,label]) => <label key={name} className="flex items-center gap-2"><input type="checkbox" name={name} defaultChecked={stop[name]} />{label}</label>)}
      </div>
      <button disabled={busy} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-black text-white">{busy ? "Salvando…" : "Salvar parada"}</button>
    </form>}
  </div>;
}

export function SetTripCoverButton({ tripId, photoUrl, isAuthenticated }: { tripId: string; photoUrl: string; isAuthenticated: boolean }) {
  const { router, busy, setBusy, message, setMessage } = useDiaryMutation();
  if (!isAuthenticated) return null;
  async function setCover() {
    setBusy(true); setMessage(null);
    const { error } = await createClient().from("trips").update({ cover_photo_url: photoUrl }).eq("id", tripId);
    setBusy(false);
    if (error) { setMessage(`Não foi possível definir a capa: ${error.message}`); return; }
    router.refresh();
  }
  return <div className="px-2 pb-2"><button type="button" disabled={busy} onClick={setCover} className="text-[11px] font-bold text-blue-800 underline">{busy ? "Salvando…" : "Definir como capa da viagem"}</button>{message && <p role="alert" className="text-[11px] text-red-700">{message}</p>}</div>;
}
