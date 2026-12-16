import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../lib/supabase/server";
import { BarracudaHeader } from "../components/brand/BarracudaHeader";
import type { MunicipalityMapStat, TripVisit } from "../types/database";

interface AchievementItem {
  id: string;
  title: string;
  description: string;
  ruleLabel: string;
  unlocked: boolean;
  progressText: string;
  highlight?: string;
}

const COASTAL_SC_CODES = new Set([
  "4216206", // São Francisco do Sul
  "4208807", // Itapoá
  "4201307", // Araquari
  "4202404", // Barra do Sul / Balneário Barra do Sul
  "4209102", // Joinville (litoral/baía)
  "4213203", // Penha
  "4212809", // Piçarras (Balneário Piçarras)
  "4208203", // Itajaí
  "4203204", // Camboriú / Balneário Camboriú
  "4202453", // Bombinhas
  "4214607", // Porto Belo
  "4205407", // Florianópolis
  "4211902", // Palhoça
  "4207304", // Imbituba
  "4209607", // Laguna
]);

const SIERRA_CITIES_PATTERN = [
  "urubici",
  "sao joaquim",
  "bom jardim da serra",
  "lages",
  "gramado",
  "canela",
  "cambara do sul",
  "sao francisco de paula",
  "campos do jordao",
];

function normalizeText(v: string): string {
  return v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

async function AchievementsContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const [authRes, statsRes, visitsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("municipality_map_stats").select("*"),
    supabase.from("trip_visits").select("id, municipality_ibge_code, nights_stayed"),
  ]);

  const userEmail = authRes.data.user?.email ?? null;
  const stats = (statsRes.data ?? []) as MunicipalityMapStat[];
  const visits = (visitsRes.data ?? []) as Pick<
    TripVisit,
    "id" | "municipality_ibge_code" | "nights_stayed"
  >[];

  const backyardCities = stats.filter(
    (s) => !s.is_home_base && Number(s.visit_count) >= 4
  );

  const outsideScCities = stats.filter(
    (s) => !s.is_home_base && s.uf !== "SC" && Number(s.visit_count) > 0
  );

  const visitedCoastalSc = stats.filter(
    (s) => COASTAL_SC_CODES.has(s.ibge_code) && Number(s.visit_count) > 0
  );

  const visitedSierra = stats.filter(
    (s) =>
      !s.is_home_base &&
      Number(s.visit_count) > 0 &&
      SIERRA_CITIES_PATTERN.some((pattern) =>
        normalizeText(s.name).includes(pattern)
      )
  );

  const totalNights = visits.reduce(
    (sum, v) => sum + Number(v.nights_stayed || 0),
    0
  );

  const achievements: AchievementItem[] = [
    {
      id: "home-base",
      title: "Porto Seguro do Barracuda",
      description:
        "Base oficial do Agrale em São Francisco do Sul - SC pronta para zarpar.",
      ruleLabel: "Base Oficial",
      unlocked: stats.some((s) => s.is_home_base),
      progressText: "Base ativa em SFS - SC",
    },
    {
      id: "quintal-barracuda",
      title: "Quintal do Barracuda",
      description:
        "Cidade visitada 4 ou mais vezes — destino favorito que já virou extensão de casa.",
      ruleLabel: "4+ visitas na mesma cidade",
      unlocked: backyardCities.length > 0,
      progressText:
        backyardCities.length > 0
          ? `${backyardCities.length} ${
              backyardCities.length === 1 ? "cidade" : "cidades"
            } com 4+ visitas`
          : "0 cidades com 4+ visitas ainda",
      highlight:
        backyardCities.length > 0
          ? backyardCities
              .map((c) => `${c.name} (${c.visit_count}x)`)
              .join(", ")
          : undefined,
    },
    {
      id: "fora-de-sc",
      title: "Primeiro Carimbo Fora de SC",
      description:
        "Cruzou a fronteira de Santa Catarina e levou o motorhome para outro estado.",
      ruleLabel: "1+ cidade fora de SC",
      unlocked: outsideScCities.length > 0,
      progressText: `${outsideScCities.length} ${
        outsideScCities.length === 1 ? "cidade fora de SC" : "cidades fora de SC"
      }`,
      highlight:
        outsideScCities.length > 0
          ? outsideScCities.map((c) => `${c.name}-${c.uf}`).join(", ")
          : undefined,
    },
    {
      id: "rota-litoral-sc",
      title: "Rota do Litoral Catarinense",
      description:
        "Explorou praias e enseadas ao longo do litoral de Santa Catarina.",
      ruleLabel: "3+ cidades litorâneas de SC",
      unlocked: visitedCoastalSc.length >= 3,
      progressText: `${visitedCoastalSc.length} cidades litorâneas coloridas`,
    },
    {
      id: "explorador-serras",
      title: "Explorador de Serras",
      description:
        "Subiu as serras catarinense ou gaúcha encarando curvas e ar puro na cabine.",
      ruleLabel: "1+ cidade de serra",
      unlocked: visitedSierra.length > 0,
      progressText: `${visitedSierra.length} ${
        visitedSierra.length === 1 ? "cidade de serra" : "cidades de serra"
      }`,
    },
    {
      id: "noites-a-bordo",
      title: "Casa Sobre Rodas",
      description:
        "Acumulou 10 ou mais noites dormidas a bordo do Motorhome Barracuda.",
      ruleLabel: "10+ noites dormidas",
      unlocked: totalNights >= 10,
      progressText: `${totalNights} / 10 noites registradas`,
    },
  ];

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <>
      <BarracudaHeader userEmail={userEmail} />

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Mapa de Conquistas &amp; Medalhas
            </h2>
            <p className="text-xs text-slate-600">
              Conquistas desbloqueadas automaticamente pelas viagens e
              passagens registradas no diário.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-amber-300">
              {unlockedCount} / {achievements.length} Conquistas
            </span>
            <Link
              href="/"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              Ver no Mapa
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {achievements.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-5 shadow-sm transition ${
                item.unlocked
                  ? "border-blue-300 bg-white"
                  : "border-slate-200 bg-slate-50/80 opacity-80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                    item.unlocked
                      ? "bg-amber-100 text-amber-900"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {item.unlocked ? "Conquistada" : "Em andamento"}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {item.ruleLabel}
                </span>
              </div>

              <h3 className="mt-3 text-base font-black text-slate-900">
                {item.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {item.description}
              </p>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-blue-800">
                  {item.progressText}
                </p>
                {item.highlight && (
                  <p className="mt-1 text-[11px] font-medium text-slate-700">
                    Destaques: {item.highlight}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export default function AchievementsPage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl space-y-4 px-4 py-10">
            <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <AchievementsContent />
      </Suspense>
    </main>
  );
}