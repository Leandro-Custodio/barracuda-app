import { Suspense } from "react";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../lib/supabase/server";
import { BarracudaHeader } from "../components/brand/BarracudaHeader";
import {
  StopsGuideClient,
  type StopGuideRow,
} from "../components/stops/StopsGuideClient";

async function StopsPageContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const [authRes, stopsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("stop_points")
      .select("*, municipalities (name, uf)")
      .order("created_at", { ascending: false }),
  ]);

  const userEmail = authRes.data.user?.email ?? null;
  const rows: StopGuideRow[] = ((stopsRes.data ?? []) as Array<
    Record<string, unknown>
  >).map((r) => {
    const muni = r.municipalities as { name?: string; uf?: string } | null;
    return {
      ...(r as unknown as StopGuideRow),
      municipality_name: muni?.name,
      municipality_uf: muni?.uf,
    };
  });

  return (
    <>
      <BarracudaHeader userEmail={userEmail} />
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <div>
          <h2 className="text-2xl font-black text-slate-900">
            Guia de Pontos de Parada do Motorhome
          </h2>
          <p className="text-xs text-slate-600">
            Campings, pernoites, apoio de água/luz, mirantes e oficinas
            aprovados pelo Barracuda.
          </p>
        </div>

        <StopsGuideClient stops={rows} />
      </div>
    </>
  );
}

export default function StopsPage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
            <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <StopsPageContent />
      </Suspense>
    </main>
  );
}