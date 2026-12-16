import { createClient } from "@supabase/supabase-js";

const IBGE_MUNICIPALITIES_URL =
  "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome";

const SFS_IBGE_CODE = "4216206";
const SFS_COORDS = { latitude: -26.2433, longitude: -48.6383 };
const UF_FALLBACK_COORDS: Record<string, { latitude: number; longitude: number }> = {
  AC: { latitude: -9.0238, longitude: -70.812 },
  AL: { latitude: -9.5713, longitude: -36.782 },
  AM: { latitude: -3.4168, longitude: -65.8561 },
  AP: { latitude: 1.4102, longitude: -51.77 },
  BA: { latitude: -12.5797, longitude: -41.7007 },
  CE: { latitude: -5.4984, longitude: -39.3206 },
  DF: { latitude: -15.7998, longitude: -47.8645 },
  ES: { latitude: -19.1834, longitude: -40.3089 },
  GO: { latitude: -15.827, longitude: -49.8362 },
  MA: { latitude: -4.9609, longitude: -45.2744 },
  MG: { latitude: -18.5122, longitude: -44.555 },
  MS: { latitude: -20.7722, longitude: -54.7852 },
  MT: { latitude: -12.6819, longitude: -56.9211 },
  PA: { latitude: -1.9981, longitude: -54.9306 },
  PB: { latitude: -7.2399, longitude: -36.7819 },
  PE: { latitude: -8.8137, longitude: -36.9541 },
  PI: { latitude: -7.7183, longitude: -42.7289 },
  PR: { latitude: -25.2521, longitude: -52.0215 },
  RJ: { latitude: -22.9068, longitude: -43.1729 },
  RN: { latitude: -5.4026, longitude: -36.9541 },
  RO: { latitude: -11.5057, longitude: -63.5806 },
  RR: { latitude: 2.7376, longitude: -62.0751 },
  RS: { latitude: -30.0346, longitude: -51.2177 },
  SC: { latitude: -27.2423, longitude: -50.2189 },
  SE: { latitude: -10.5741, longitude: -37.3857 },
  SP: { latitude: -23.5505, longitude: -46.6333 },
  TO: { latitude: -10.1753, longitude: -48.2982 },
};

interface IbgeUfInfo {
  sigla?: string;
  regiao?: {
    nome?: string;
  };
}

interface IbgeMunicipalityResponse {
  id: number;
  nome: string;
  microrregiao?: {
    mesorregiao?: {
      UF?: IbgeUfInfo;
    };
  };
  "regiao-imediata"?: {
    "regiao-intermediaria"?: {
      UF?: IbgeUfInfo;
    };
  };
}

function extractUfAndRegion(item: IbgeMunicipalityResponse): {
  uf: string;
  region: string;
} {
  const ufObj =
    item.microrregiao?.mesorregiao?.UF ??
    item["regiao-imediata"]?.["regiao-intermediaria"]?.UF;

  return {
    uf: (ufObj?.sigla ?? "").trim(),
    region: (ufObj?.regiao?.nome ?? "").trim(),
  };
}

async function run() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente antes de rodar o seed."
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
    realtime: {
      // Evita o erro "native WebSocket not found" em Node < 22
      transport: class DummyWebSocket { } as unknown as typeof WebSocket,
    },
  });

  console.log("Buscando municípios na API do IBGE...");
  const response = await fetch(IBGE_MUNICIPALITIES_URL);
  if (!response.ok) {
    throw new Error(`Falha na API do IBGE: HTTP ${response.status}`);
  }

  const rawList = (await response.json()) as IbgeMunicipalityResponse[];
  // Busca coordenadas já existentes para não sobrescrever pontos ajustados manualmente
  const { data: existingRows } = await supabase
    .from("municipalities")
    .select("ibge_code, latitude, longitude");

  const existingCoordsMap = new Map<
    string,
    { latitude: number | null; longitude: number | null }
  >();
  for (const row of existingRows ?? []) {
    existingCoordsMap.set(String(row.ibge_code), {
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
    });
  }

  const rows = rawList
    .map((item) => {
      const ibgeCode = String(item.id).trim();
      const { uf, region } = extractUfAndRegion(item);
      const isHomeBase = ibgeCode === SFS_IBGE_CODE;
      const existing = existingCoordsMap.get(ibgeCode);
      const fallback = UF_FALLBACK_COORDS[uf] ?? {
        latitude: SFS_COORDS.latitude,
        longitude: SFS_COORDS.longitude,
      };

      const latitude = isHomeBase
        ? SFS_COORDS.latitude
        : existing?.latitude ?? fallback.latitude;
      const longitude = isHomeBase
        ? SFS_COORDS.longitude
        : existing?.longitude ?? fallback.longitude;

      return {
        ibge_code: ibgeCode,
        name: item.nome.trim(),
        uf,
        region,
        is_home_base: isHomeBase,
        latitude,
        longitude,
      };
    })
    .filter(
      (row) =>
        row.ibge_code.length > 0 && row.uf.length > 0 && row.region.length > 0
    );

  console.log(`Total de municípios válidos encontrados: ${rows.length}`);

  const batchSize = 500;
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const { error } = await supabase
      .from("municipalities")
      .upsert(chunk, {
        onConflict: "ibge_code",
        ignoreDuplicates: false,
      });

    if (error) {
      throw new Error(
        `Erro no lote ${Math.floor(i / batchSize) + 1}: ${error.message}`
      );
    }

    console.log(
      `Lote ${Math.floor(i / batchSize) + 1} sincronizado (${Math.min(
        i + batchSize,
        rows.length
      )}/${rows.length})`
    );
  }

  // Garante que São Francisco do Sul permaneça marcada como base oficial
  await supabase
    .from("municipalities")
    .update({
      is_home_base: true,
      latitude: SFS_COORDS.latitude,
      longitude: SFS_COORDS.longitude,
    })
    .eq("ibge_code", SFS_IBGE_CODE);

  console.log("Seed concluído com sucesso!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});