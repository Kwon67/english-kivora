<div align="center">

  <img src="public/images/kivora_banner.png" alt="Kivora English" width="100%" />

  # Kivora English

  **Aprenda inglês de verdade com IA — prática diária, revisão inteligente e desafios no Blitz.**

  <br />

  [![Live](https://img.shields.io/badge/Site-english--kivora.vercel.app-1C1915?style=for-the-badge)](https://english-kivora.vercel.app)
  [![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
  [![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
  [![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
  [![Supabase](https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
  [![PWA](https://img.shields.io/badge/PWA-Mobile_Ready-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/explore/progressive-web-apps)

</div>

---

## O que é

**Kivora English** é uma plataforma de estudos de inglês feita para brasileiros que querem **praticar todos os dias** sem depender de aulas longas ou gramática decorada.

O foco é simples: sessões curtas, feedback imediato, progresso visível e gamificação que mantém o hábito vivo.

---

## Para quem é

- **Iniciantes** que querem começar com confiança, do vocabulário essencial
- **Intermediários** que buscam fluência com revisão espaçada e prática variada
- **Avançados** que precisam de desafios rápidos, correção fina e métricas de progresso

---

## O que você encontra no app

| | |
| :--- | :--- |
| **Prática multi-modo** | Flashcards, escuta, fala, digitação e combinação de palavras |
| **Revisão espaçada (SRS)** | O sistema lembra o que você quase esqueceu e traz de volta na hora certa |
| **AI Tutor** | Converse em inglês e receba correções em tempo real |
| **Blitz** | Partidas solo rápidas com combos, vidas e ranking semanal |
| **Blitz IA** | A IA monta um pack sob medida para o seu nível em cada rodada |
| **Progresso real** | Streaks, heatmap, histórico, ranking e missões diárias |
| **Treino pessoal automático** | Groq cria frases conforme nível, interesses e dificuldades; o catálogo ElevenLabs fornece as gravações disponíveis (o que falta usa a voz gratuita da Microsoft) e o sistema entrega um pack privado na rotina |
| **PWA** | Funciona no navegador do celular e pode ser instalado como app |

---

## Blitz — o coração gamificado

O antigo modo de duelos ao vivo (Arena) foi substituído pelo **Blitz**, um desafio relâmpago pensado para sessões de poucos minutos:

**Modo padrão** — partida solo com modos mistos, três vidas, combos que multiplicam pontos e competição no ranking semanal.

**Blitz IA** — escolha seu nível (A1 a B2), a IA gera frases para aquela partida e, no final, você decide se salva o pack na biblioteca ou descarta.

---

## Como o Kivora te ajuda a evoluir

1. **Pratique** — escolha um modo, um pack ou uma missão diária
2. **Receba feedback** — o tutor e os modos interativos corrigem na hora
3. **Revise no momento certo** — o SRS reforça o que você quase esqueceu
4. **Acompanhe** — dados reais de progresso, não só sensação de estudo
5. **Mantenha o hábito** — Blitz, streaks e missões tornam a constância mais leve

---

## Tecnologias

### Aprendizagem adaptativa

O treino automático exige a migração `20260910185333_adaptive_learning_pipeline.sql`, `GROQ_API_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. A home inicia a preparação sem intervenção administrativa, respeitando revisões e material pendente. Os níveis A1–C2 são estimativas de estudo, não certificações. Veja a [auditoria e operação](docs/auditoria-aprendizagem-2026-09-10.md) para detalhes históricos. A configuração atual está no [guia de áudio](audio/README.md).


Construído com **Next.js**, **React**, **TypeScript**, **Tailwind CSS**, **Supabase**, **Groq AI** **GSAP / ScrollTrigger** e **Motion** — com identidade visual em Inter, base clara e ilustrações originais, além da experiência PWA otimizada para mobile.

---

<div align="center">

  <br />

  [**Acessar o Kivora English →**](https://english-kivora.vercel.app)

  <br /><br />

  Desenvolvido por [Kwon67](https://github.com/Kwon67)

</div>

## Desenvolvimento local

Use **Node.js 22.12+** (validado em 26.8.2) e **pnpm 12.31.0**, fixado em `packageManager`.
Ative essa versão pelo Corepack, quando disponível (`corepack enable`), ou pelo instalador oficial do pnpm.

```sh
pnpm --version
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm start
pnpm peers check
pnpm audit
```

O TypeScript do projeto é o 7 (`tsc`, `pnpm typecheck` e o `next build` usam o 7.1). O pacote
`typescript` aponta para `@typescript/typescript6` só porque o `typescript-eslint`, usado pelo
`eslint-config-next`, ainda exige a API JavaScript do TypeScript 6 e recusa o 7. Ninguém compila
nem checa tipos com ele; quando o `typescript-eslint` aceitar o 7, remova o alias.

Mantenha apenas `pnpm-lock.yaml`. As configurações e permissões de scripts de instalação ficam em
`pnpm-workspace.yaml`. Comandos do projeto usam as ferramentas locais, incluindo `pnpm seed:catalog`
e `pnpm audit:rls`; consulte cada script antes de executar operações sobre dados.

O Playwright usa `pnpm dev`. Os testes completos exigem `.env.e2e` e preparam contas de teste;
use um projeto Supabase dedicado. Veja [e2e/README.md](e2e/README.md).

O `vercel.json` agora usa `pnpm install --frozen-lockfile` e `pnpm build`, com a versão fixada no `packageManager`. Em projetos com
Corepack, habilite `ENABLE_EXPERIMENTAL_COREPACK=1` e remova qualquer override legado de instalação
com npm. Não houve alteração remota ou implantação nesta migração.

Veja [a auditoria da migração e do admin](docs/design/pnpm-admin-modernization.md) para versões,
validação, screenshots e limitações.
