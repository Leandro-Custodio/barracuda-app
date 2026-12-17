# 🚐 Motorhome Barracuda — Mapa & Diário de Bordo

Aplicação web full-stack desenvolvida como um presente especial para registrar as viagens, cidades visitadas, pontos de parada e memórias do **Motorhome Agrale Barracuda** (base em São Francisco do Sul — SC).

🔗 **Produção:** [https://barracudamapa.vercel.app](https://barracudamapa.vercel.app)

---

## ✨ Funcionalidades

- **Mapa Interativo (`/`):** Visualização vetorial com MapLibre GL JS destacando os municípios visitados (~5.570 cidades do IBGE) e centroides geográficos.
- **Conquistas & Medalhas (`/conquistas`):** Gamificação automática baseada no histórico de viagens e cidades visitadas.
- **Guia de Paradas (`/paradas`):** Registro de campings e pernoites com links diretos para traçar rotas no **Google Maps** e **Waze**.
- **Modo Estrada (`/na-estrada`):** Interface mobile de acesso rápido pensada para uso na cabine do motorhome.
- **Registro Completo (`/registrar`):** Criação de viagens, visitas em cidades, pontos de parada, link do Instagram (`instagram_url`) e galeria de fotos.
- **Diário Imprimível / PDF (`/viagens/print`):** Layout limpo preparado para impressão física ou exportação em PDF (`window.print()`).
- **Segurança & Upload:** Autenticação via Supabase Auth com políticas **RLS**, botões de gravação ocultos para visitantes e upload assinado de fotos via **Cloudinary**.

---

## 🛠️ Stack Tecnológica

- **Framework:** [Next.js](https://nextjs.org/) (App Router, TypeScript)
- **Estilização:** [Tailwind CSS](https://tailwindcss.com/) + fontes Geist
- **Mapas:** [MapLibre GL JS](https://maplibre.org/)
- **Banco de Dados & Auth:** [Supabase](https://supabase.com/) (PostgreSQL, Auth, RLS, `@supabase/ssr`)
- **Mídia:** [Cloudinary](https://cloudinary.com/) (Signed Uploads via API Route)
- **Deploy:** [Vercel](https://vercel.com/)

---

## 🚀 Como Rodar Localmente

### 1. Clone o repositório e instale as dependências
```bash
git clone https://github.com/SEU_USUARIO/barracuda-app.git
cd barracuda-app
npm install
```

### 2. Configure as variáveis de ambiente
Crie um arquivo `.env.local` na raiz do projeto com as suas chaves:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua_anon_key_do_supabase

# Cloudinary (Upload Assinado)
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=seu_cloud_name
CLOUDINARY_API_KEY=sua_api_key
CLOUDINARY_API_SECRET=seu_api_secret
```

### 3. Execute o servidor de desenvolvimento
```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

---

## 📁 Estrutura Principal

- `app/api/cloudinary/sign/route.ts` — Endpoint interno para assinatura de uploads no Cloudinary.
- `app/components/` — Formulários (`FullLogForm`, `QuickRoadModeForm`, `LoginForm`) e cabeçalho (`BarracudaHeader`).
- `app/services/` — Camada de acesso a dados (`tripsService.ts`, `storageService.ts`).
- `app/utils/` — Utilitários geográficos (`geoCentroids.ts`) e links de navegação (`navigationLinks.ts`).
- `app/types/database.ts` — Tipagens TypeScript do schema do banco.

---

## 🔒 Segurança

- As tabelas de escrita (`trips`, `trip_visits`, `stop_points`, `photos`) possuem **Row-Level Security (RLS)** habilitado no Supabase, permitindo `INSERT` apenas para usuários autenticados (`authenticated`).
- Os segredos do Cloudinary nunca são expostos no navegador: todo upload passa pela geração de assinatura no servidor.

---

Feito com carinho para colocar mais quilômetros e histórias no mapa do **Barracuda**! 🗺️