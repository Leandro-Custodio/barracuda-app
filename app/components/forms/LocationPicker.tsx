"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { createClient } from "../../lib/supabase/client";
import { findMunicipalityAtCoordinates, getCurrentCoordinates, type LngLatPoint } from "../../lib/geoCentroids";
import type { Municipality } from "../../types/database";

export function LocationPicker({
  municipalities,
  onLocated,
  className = "",
  children = "Usar localização atual",
}: {
  municipalities?: Municipality[];
  onLocated: (result: { municipality: Municipality | null; coordinates: LngLatPoint }) => void;
  className?: string;
  children?: ReactNode;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function locate() {
    setLoading(true); setMessage(null);
    try {
      const coordinates = await getCurrentCoordinates();
      const ibgeCode = await findMunicipalityAtCoordinates(coordinates.latitude, coordinates.longitude);
      if (!ibgeCode) throw new Error("Não encontrei um município nesta posição. Você pode escolher a cidade manualmente.");
      let municipality = municipalities?.find((item) => item.ibge_code === ibgeCode) ?? null;
      if (!municipality) {
        const { data, error } = await createClient().from("municipalities").select("*").eq("ibge_code", ibgeCode).maybeSingle();
        if (error) throw new Error("Não consegui consultar o município detectado. Selecione-o manualmente.");
        municipality = data as Municipality | null;
      }
      if (!municipality) throw new Error("A posição foi encontrada, mas a cidade não consta na lista. Selecione-a manualmente.");
      onLocated({ municipality, coordinates });
      setMessage(`${municipality.name} - ${municipality.uf} encontrado. Confira antes de salvar.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível obter a localização.");
    } finally { setLoading(false); }
  }

  return <div className="space-y-1">
    <button type="button" disabled={loading} onClick={locate} className={className}>
      {loading ? "Localizando…" : children}
    </button>
    {message && <p role="status" className="text-[11px] font-medium text-slate-600">{message}</p>}
  </div>;
}
