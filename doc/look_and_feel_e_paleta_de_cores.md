# Look and Feel e Paleta de Cores

A identidade visual do **Motorhome Barracuda** combina o espírito aventureiro de estrada com alta legibilidade tanto em desktop quanto no celular dentro da cabine do motorhome.

## Paleta de Cores

| Elemento / Uso | Cor / Referência Tailwind | Código Hex | Aplicação |
| :--- | :--- | :--- | :--- |
| **Fundo Escuro / Destaque** | `slate-950` / `slate-900` | `#020617` / `#0f172a` | Tela de login, botões secundários de ação e contrastes fortes |
| **Azul Principal (Marca)** | `blue-700` / `blue-800` | `#1d4ed8` / `#1e40af` | Botões primários de envio, títulos institucionais e acentos |
| **Superfície / Cartões** | `white` / `slate-100` | `#ffffff` / `#f1f5f9` | Cards de formulário, modais, skeletons de carregamento e visão de impressão |
| **Texto Principal** | `slate-900` | `#0f172a` | Títulos, rótulos e leitura de alta prioridade |
| **Texto Secundário** | `slate-600` | `#475569` | Descrições, legendas e links de retorno |
| **Aviso / Visitante** | `amber-50` / `amber-300` / `amber-950` | `#fffbeb` / `#fcd34d` / `#451a03` | Banner informando que é necessário login para salvar registros |

## Tipografia

- **Fonte Principal (`--font-geist-sans`):** `Geist`, carregada via `next/font/google`, usada em títulos, botões, textos e formulários.
- **Fonte Monoespaçada (`--font-geist-mono`):** `Geist Mono`, usada para códigos, dados tabulares e metadados técnicos.
- **Suavização:** Aplicação global de `antialiased` no `<html>`.

## Identidade Gráfica

- **Mascote:** Ilustração oficial do **Motorhome Barracuda** em azul marinho com boné camuflado e texto curvo *"MOTORHOME BARRACUDA"*.
- **Compartilhamento Social:** Configurado via OpenGraph e Twitter Cards no `app/layout.tsx` para exibição em aplicativos de mensagem como o WhatsApp.