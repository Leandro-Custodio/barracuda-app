# Documentação de Pastas e Componentes

Estrutura organizada seguindo as convenções do **Next.js App Router**, separando páginas, componentes de interface, serviços de dados, tipagens e utilitários.

## Árvore de Diretórios

```text
barracuda-app/
├── app/
│   ├── api/
│   │   └── cloudinary/
│   │       └── sign/
│   │           └── route.ts          # Gera assinatura segura para upload no Cloudinary
│   ├── components/
│   │   ├── auth/
│   │   │   └── LoginForm.tsx         # Formulário de login com redirect limpo via window.location.assign
│   │   ├── BarracudaHeader.tsx       # Cabeçalho global e controles de sessão (Entrar / Sair)
│   │   ├── FullLogForm.tsx           # Formulário completo de registro (oculto para visitantes)
│   │   └── QuickRoadModeForm.tsx     # Formulário rápido mobile (/na-estrada)
│   ├── login/
│   │   └── page.tsx                  # Página de login com fronteira <Suspense> em searchParams
│   ├── na-estrada/
│   │   └── page.tsx                  # Rota do Modo Estrada
│   ├── registrar/
│   │   └── page.tsx                  # Rota de registro completo de viagens
│   ├── conquistas/
│   │   └── page.tsx                  # Painel de medalhas e estatísticas
│   ├── paradas/
│   │   └── page.tsx                  # Guia de pontos de parada com Google Maps / Waze
│   ├── viagens/
│   │   └── print/
│   │       └── page.tsx              # Visão de impressão / PDF do diário
│   ├── services/
│   │   ├── tripsService.ts           # CRUD de viagens, visitas, pontos de parada e busca IBGE
│   │   └── storageService.ts         # Upload de imagens via Cloudinary
│   ├── types/
│   │   └── database.ts               # Tipagens TypeScript espelhando o schema do Supabase
│   ├── utils/
│   │   ├── geoCentroids.ts           # Cálculo de centroides GeoJSON para pins no mapa
│   │   └── navigationLinks.ts        # Geradores de links para Google Maps e Waze
│   ├── globals.css                   # Estilos globais e Tailwind CSS
│   ├── layout.tsx                    # Layout raiz, fontes Geist e metadados OpenGraph / Twitter
│   └── page.tsx                      # Página inicial com o mapa interativo
└── public/
    └── logo.png / logo.jpg           # Identidade visual do Motorhome Barracuda
```

## Responsabilidade dos Principais Módulos

- **`app/services/tripsService.ts`:** Centraliza a busca de municípios (`searchMunicipalities`), listagem de viagens com visitas e paradas (`listTripsWithVisits`), criação de viagens (`createTrip`), registro de visitas (`addTripVisit`) e adição de paradas avulsas (`addStopPointToVisit`).
- **`app/services/storageService.ts`:** Gerencia o fluxo de upload assinado de imagens para o Cloudinary consumindo `/api/cloudinary/sign`.
- **`app/components/auth/LoginForm.tsx`:** Autenticação via Supabase Auth com navegação limpa (`window.location.assign`).
- **`app/components/FullLogForm.tsx` e `QuickRoadModeForm.tsx`:** Formulários cliente que recebem `isAuthenticated` da Server Component para exibir ou ocultar os controles de gravação.
- **`app/utils/geoCentroids.ts` e `navigationLinks.ts`:** Utilitários puros para posicionamento geográfico no mapa e abertura de rotas no Google Maps e Waze.