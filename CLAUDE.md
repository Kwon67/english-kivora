@AGENTS.md

## Movimento - Kivora English

Toda animação precisa explicar, provar ou guiar. Se não fizer nenhuma das três, não anime.

- **Conteúdo visível por padrão.** Título, subtítulo e CTA saem do servidor visíveis. Nunca `opacity: 0` no HTML renderizado nem gate de IntersectionObserver acima da dobra. Animações de entrada partem de um estado já legível (o hero sai de opacidade 0.55).
- **Um momento orquestrado por página:** a timeline do hero. O resto é feedback e hierarquia. Hover, foco, aperto e toggles ficam no CSS.
- **Anime só `transform` e `opacity`.** Nunca width, height, top, left, margin ou box-shadow numa animação de scroll.
- **GSAP só por `@/lib/gsap`.** Importe `gsap`, `useGSAP`, `ScrollTrigger`, `SplitText` e `Flip` de lá. Não chame `gsap.registerPlugin` em componentes. O módulo já liga `ignoreMobileResize` (barra de endereço do Safari no iPhone).
- **ScrollTrigger:** `useGSAP` com `scope`; um ScrollTrigger por timeline, nunca nos tweens filhos; `scrub` numérico (0.3 a 1.2), nunca `true`; fixe o invólucro e anime os filhos; crie de cima para baixo; `ScrollTrigger.refresh()` só depois de fontes/imagens e na navegação, nunca no scroll.
- **Movimento reduzido:** o ramo animado entra em `gsap.matchMedia()` com `(prefers-reduced-motion: no-preference)`. Remova parallax, pin e loops; mantenha fades curtos, foco e progresso. Nada em autoplay por mais de 5 s sem pausa.
- **Celular:** teste em 390 px e no Safari do iOS. Pin e cenas horizontais trocam por pilha vertical via `gsap.matchMedia()`.
- **Tempos:** use `src/lib/motion-tokens.ts`. Para algo novo: micro 120-200 ms, estado 180-260 ms, seção 400-800 ms, stagger 40-90 ms.
- **Bibliotecas:** a stack de movimento é CSS + GSAP + Rive (só no mascote/ilustração, com poster e lazy-load). Não adicione Motion, Lenis, Three.js, Lottie ou Spline. Qualquer dependência nova de animação precisa de justificativa na mensagem do commit.
- **CTA:** contraste de pelo menos 4,5:1 e foco sempre visível.
