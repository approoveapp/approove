"use client";

import { useEffect, useRef } from "react";

/** Fração do trilho em que a moldura termina de chegar ao centro do palco. */
const APPROACH_END = 0.4;
/** Progresso em que cada passo da demo dispara: comentário, nova versão, aprovação. */
const STEP_AT = [0.46, 0.64, 0.82];

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function offsetWithin(el: HTMLElement, ancestor: HTMLElement) {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== ancestor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/**
 * Prende o hero enquanto o scroll traz a moldura do produto para a frente do
 * título e toca a demo (comentário, nova versão, aprovação). Sem JS ou com
 * prefers-reduced-motion nada é preso: o hero fica no fluxo normal, com a
 * moldura já no estado final.
 */
export function HeroScroll({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stage = root.querySelector<HTMLElement>("[data-hero-stage]");
    const frame = root.querySelector<HTMLElement>("[data-hero-frame]");
    const screen = root.querySelector<HTMLElement>("[data-hero-screen]");
    const cursor = root.querySelector<HTMLElement>("[data-hero-cursor]");
    const canvas = root.querySelector<HTMLElement>("[data-hero-canvas]");
    const pin = root.querySelector<HTMLElement>("[data-hero-pin]");
    const approve = root.querySelector<HTMLElement>("[data-hero-approve]");
    const captions = root.querySelector<HTMLElement>(".hero-captions");
    if (!stage || !frame) return;

    root.dataset.pinned = "true";

    let raf = 0;
    let step = -1;
    // Progresso suavizado: a roda do mouse anda em degraus, a cena não.
    let smooth = -1;
    let last = 0;
    let geometry = { startY: 0, endY: 0, startScale: 1, endScale: 1, travel: 1, stickyTop: 0 };
    const placeCursor = () => {
      if (!cursor || !screen || !canvas) return;
      let point = offsetWithin(canvas, screen);
      point = { x: point.x + canvas.offsetWidth * 0.82, y: point.y + canvas.offsetHeight * 0.8 };
      if ((step === 1 || step === 2) && pin) {
        const at = offsetWithin(pin, screen);
        point = { x: at.x + pin.offsetWidth * 0.55, y: at.y + pin.offsetHeight * 0.55 };
      } else if (step === 3 && approve) {
        const at = offsetWithin(approve, screen);
        point = { x: at.x + approve.offsetWidth * 0.6, y: at.y + approve.offsetHeight * 0.55 };
      }
      cursor.style.transform = `translate3d(${point.x.toFixed(1)}px, ${point.y.toFixed(1)}px, 0)`;
    };

    const measure = () => {
      const stageHeight = stage.clientHeight;
      const frameTop = frame.offsetTop;
      const frameHeight = frame.offsetHeight;
      // Faixa reservada embaixo da moldura para a legenda e o trilho.
      const reserve = captions?.offsetHeight ?? 0;
      const room = stageHeight - reserve;
      const fit = Math.min(1, (room - 28) / frameHeight);
      const peek = window.innerWidth < 640 ? 64 : 120;
      geometry = {
        // Em telas baixas a moldura ficaria toda abaixo da dobra: sobe até espiar.
        startY: Math.min(0, stageHeight - peek - frameTop),
        endY: Math.max(16, (room - frameHeight * fit) / 2) - frameTop,
        startScale: fit * 0.9,
        endScale: fit,
        travel: Math.max(1, root.offsetHeight - stageHeight),
        stickyTop: parseFloat(getComputedStyle(stage).top) || 0,
      };
    };

    const render = () => {
      raf = 0;
      const now = performance.now();
      const elapsed = now - last;
      last = now;
      const target = clamp((geometry.stickyTop - root.getBoundingClientRect().top) / geometry.travel);
      // Suavização por tempo, não por quadro: igual em 60 Hz, 120 Hz ou aba lenta.
      smooth = smooth < 0 ? target : lerp(smooth, target, 1 - Math.exp(-elapsed / 110));
      if (Math.abs(target - smooth) < 0.0004) smooth = target;
      const progress = smooth;
      const arrive = easeInOut(clamp(progress / APPROACH_END));
      const demo = clamp((progress - APPROACH_END) / (1 - APPROACH_END));

      root.style.setProperty("--hy", `${lerp(geometry.startY, geometry.endY, arrive).toFixed(1)}px`);
      root.style.setProperty("--hs", lerp(geometry.startScale, geometry.endScale, arrive).toFixed(4));
      root.style.setProperty("--hk", (1 - arrive).toFixed(4));
      root.style.setProperty("--ht", clamp((arrive - 0.12) / 0.6).toFixed(4));
      root.style.setProperty("--hd", clamp((arrive - 0.4) / 0.6).toFixed(4));
      // Órbita leve: a moldura gira de um lado ao outro enquanto a demo avança.
      root.style.setProperty("--ho", (arrive * (demo * 2 - 1)).toFixed(4));
      STEP_AT.forEach((from, index) => {
        const to = STEP_AT[index + 1] ?? 1;
        root.style.setProperty(`--p${index + 1}`, clamp((progress - from) / (to - from)).toFixed(4));
      });

      const next = progress < STEP_AT[0] ? 0 : progress < STEP_AT[1] ? 1 : progress < STEP_AT[2] ? 2 : 3;
      if (next !== step) {
        step = next;
        root.dataset.step = String(step);
        placeCursor();
      }
      // O texto coberto pela moldura sai da ordem de tabulação.
      root.toggleAttribute("data-covered", arrive > 0.74);

      if (smooth !== target) schedule();
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const onResize = () => {
      measure();
      placeCursor();
      schedule();
    };

    measure();
    render();

    const observer = new ResizeObserver(onResize);
    observer.observe(stage);
    observer.observe(frame);
    window.addEventListener("scroll", schedule, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      if (raf) cancelAnimationFrame(raf);
      delete root.dataset.pinned;
      delete root.dataset.step;
      root.removeAttribute("data-covered");
      for (const name of ["--hy", "--hs", "--hk", "--ht", "--hd", "--ho", "--p1", "--p2", "--p3"]) root.style.removeProperty(name);
    };
  }, []);

  return (
    <section ref={ref} className={`hero-scroll ${className}`}>
      {children}
    </section>
  );
}
