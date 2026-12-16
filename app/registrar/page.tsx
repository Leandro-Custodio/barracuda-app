import { Suspense } from "react";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../lib/supabase/server";
import { BarracudaHeader } from "../components/brand/BarracudaHeader";
import { FullLogForm } from "../components/forms/FullLogForm";
import type { Municipality, Trip } from "../types/database";
import { redirect } from "next/dist/client/components/navigation";

async function RegisterPageContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const [authRes, munisRes, tripsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("municipalities")
      .select("*")
      .order("is_home_base", { ascending: false })
      .order("name", { ascending: true })
      .range(0, 9999),
    supabase
      .from("trips")
      .select("id, title, start_date")
      .order("start_date", { ascending: false }),
  ]);

  if (!authRes.data.user) {
    redirect("/login?next=/registrar");
  }

  const userEmail = authRes.data.user?.email ?? null;
  const municipalities = (munisRes.data ?? []) as Municipality[];
  const existingTrips = (tripsRes.data ?? []) as Pick<
    Trip,
    "id" | "title" | "start_date"
  >[];

  return (
    <>
      <BarracudaHeader userEmail={userEmail} />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <div className="mb-5">
          <h2 className="text-2xl font-black text-slate-900">
            Novo Registro no Diário de Bordo
          </h2>
          <p className="text-xs text-slate-600">
            Cadastre uma nova expedição ou passagem, marque os pontos de parada
            do Agrale e suba fotos da viagem.
          </p>
        </div>

        <FullLogForm
          municipalities={municipalities}
          existingTrips={existingTrips}
          isAuthenticated={Boolean(authRes.data.user)}
        />
      </div>
    </>
  );
}

export default function RegisterPage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-10">
            <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-96 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <RegisterPageContent />
      </Suspense>
    </main>
  );
}