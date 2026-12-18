# Arquitetura do Projeto — Motorhome Barracuda

O **Motorhome Barracuda** é uma aplicação web *full-stack* moderna baseada em **Next.js (App Router)** com renderização híbrida (Server Components para carregamento inicial rápido e Client Components para interatividade do mapa e formulários), **Supabase** como *Backend-as-a-Service* (PostgreSQL, Auth e RLS) e **Cloudinary** para armazenamento e entrega otimizada de imagens.

## Stack Tecnológica

- **Frontend & Framework:** Next.js (App Router), React, TypeScript e Tailwind CSS.
- **Mapa & Geoprocessamento:** MapLibre GL JS para renderização vetorial interativa, base de municípios do IBGE (~5.570 cidades brasileiras) e cálculo de centroides via GeoJSON (`geoCentroids.ts`).
- **GPS nos formulários:** A posição solicitada pelo usuário é comparada com os polígonos municipais locais; o código IBGE correspondente preenche a cidade e as coordenadas exatas podem ser gravadas nos pontos de parada.
- **Banco de Dados & Autenticação:** Supabase (PostgreSQL com políticas de *Row-Level Security* — RLS e `@supabase/ssr`).
- **Armazenamento de Mídia:** Cloudinary com **upload assinado** via rota interna segura (`/api/cloudinary/sign`).
- **Hospedagem & Deploy:** Vercel (`https://barracudamapa.vercel.app/`).

## Fluxo de Dados e Segurança

1. **Acesso Público vs. Privado:** Visitantes podem explorar o mapa interativo, consultar paradas, conquistas e o diário de viagens em modo somente leitura. Ações de escrita (`INSERT` em `trips`, `trip_visits`, `stop_points` e `photos`) são protegidas tanto na interface (ocultando botões de gravação quando deslogado) quanto no banco via **RLS** (`to authenticated`).
2. **Autenticação Sem Race Condition:** O login via `LoginForm` grava o cookie de sessão do Supabase e utiliza `window.location.assign(redirectTo)` para ignorar o cache em memória do Next.js App Router e garantir acesso imediato às rotas protegidas (`/registrar`, `/na-estrada`).
3. **Busca de Municípios:** Pesquisa direta no Supabase usando `ilike` com fallback *accent-insensitive* para contornar limites de busca e facilitar encontrar cidades com ou sem acento.
4. **Upload Seguro de Fotos:** O cliente solicita uma assinatura criptográfica para a rota `/api/cloudinary/sign` e envia a imagem diretamente para o Cloudinary sem expor segredos no frontend (`storageService.ts`).

## Principais Tabelas do Banco (Supabase / PostgreSQL)

- **`municipalities`:** Base com ~5.570 municípios brasileiros (código IBGE, nome, UF e flag `is_home_base` para São Francisco do Sul - SC).
- **`trips`:** Cabeçalho das viagens (`id` uuid, `title`, `summary`, `start_date`, `end_date`, `origin_ibge_code`, `odometer_km`, `instagram_url`).
- **`trip_visits`:** Passagens por cidades dentro de uma viagem (permite repetir cidades, ordem de visita `visit_order`, noites, título, notas e cor customizada).
- **`stop_points`:** Pontos de parada vinculados a uma visita (categoria, nome, notas, avaliação e coordenadas lat/long).
- **`photos`:** Metadados das imagens salvas no Cloudinary vinculadas às viagens/visitas.

`supabase/migrations/202612180001_barracuda_diary_features.sql` adiciona campos de estrutura a `stop_points`, políticas de edição/exclusão para a conta autenticada da família e funções transacionais de exclusão. A migração precisa ser aplicada ao banco antes de publicar esta versão.
