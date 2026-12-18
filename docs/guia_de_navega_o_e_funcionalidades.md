# Guia de Navegação do Usuário e Funcionalidades

Este guia descreve todas as rotas da aplicação **Motorhome Barracuda — Mapa & Diário de Bordo**, seus níveis de acesso e funcionalidades disponíveis.

## Mapa de Rotas

| Rota | Acesso | Descrição e Funcionalidades |
| :--- | :--- | :--- |
| **`/`** | Público | **Mapa Interativo Principal:** Exibe as cidades visitadas coloridas, pins de localização (base fixa em São Francisco do Sul - SC), estatísticas e links de navegação. |
| **`/conquistas`** | Público | **Conquistas & Medalhas:** Painel gamificado calculado automaticamente a partir das visitas registradas (ex.: estados, cidades, quilometragem e marcos). |
| **`/paradas`** | Público | **Guia de Paradas:** Listagem de campings, pernoites e pontos de apoio do motorhome, com links diretos para traçar rotas no Google Maps e Waze (`navigationLinks.ts`). |
| **`/viagens/print`** | Público | **Diário Imprimível / PDF:** Versão limpa formatada para impressão física ou exportação em PDF (`window.print()`). |
| **`/registrar`** | Autenticado | **Registro Completo de Viagem:** Formulário completo para criar viagens, adicionar cidades visitadas, pontos de parada, recursos do local, localização GPS opcional, link do Instagram (`instagram_url`) e fotos. O rascunho de texto é salvo neste dispositivo. |
| **`/na-estrada`** | Autenticado | **Modo Estrada (Mobile):** Registro simplificado com GPS opcional, seleção explícita da viagem e rascunho local para retomada após perda de conexão. |
| **`/login`** | Público | **Área da Família:** Tela de autenticação com suporte a redirecionamento seguro (`?next=/rota`) e `<Suspense>` para compatibilidade com prerender/Cache Components. |

## Fluxo de Experiência por Perfil

### 1. Visitante (Não Autenticado)
- Navega livremente pelo mapa (`/`), guia de paradas (`/paradas`), conquistas (`/conquistas`) e versão de impressão (`/viagens/print`).
- Ao acessar `/registrar` ou `/na-estrada`, visitantes são redirecionados para o login (`/login?next=...`), evitando gravações sem autenticação.

### 2. Família / Administrador (Autenticado)
- Realiza login em `/login` e é redirecionado diretamente para a rota de destino sem necessidade de clicar duas vezes.
- Pode cadastrar novas viagens completas, registrar paradas rápidas na estrada, anexar fotos com upload seguro para o Cloudinary e vincular postagens do Instagram.
- Pode corrigir e excluir viagens, passagens e paradas; escolher fotos de capa; filtrar o diário; e imprimir/exportar o álbum com as fotos.
