/**
 * Wait-state handwriting: SVG strokes draw left to right, then lift.
 * Adapted from anime.js createDrawable (`draw: ['0 0', '0 1', '1 1']`).
 * Card entrance stays the result moment.
 */

type Anime = typeof import("animejs");

let modulePromise: Promise<Anime> | null = null;
const load = () => (modulePromise ??= import("animejs"));

export const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const spread = (count: number, per: number, ceiling: number) =>
  count > 1 ? Math.min(per, ceiling / (count - 1)) : per;

export async function composeLine(root: HTMLElement): Promise<void> {
  const keys = [...root.querySelectorAll<HTMLElement>("[data-word-block]")];
  const coda = [...root.querySelectorAll<HTMLElement>("[data-coda]")];

  if (reducedMotion()) {
    for (const el of [...keys, ...coda]) {
      el.style.opacity = "1";
      el.style.transform = "none";
      el.style.filter = "none";
    }
    return;
  }

  const { animate, stagger } = await load();
  const step = spread(keys.length, 42, 560);

  if (keys.length > 0) {
    animate(keys, {
      opacity: [0, 1],
      scale: [0.86, 1],
      duration: 340,
      ease: "outBack(1.4)",
      delay: stagger(step),
    });
  }

  if (coda.length > 0) {
    animate(coda, {
      opacity: [0, 1],
      translateY: [12, 0],
      duration: 380,
      ease: "outCubic",
      delay: stagger(80, { start: keys.length * step * 0.45 + 160 }),
    });
  }
}

export async function writeStrokes(root: SVGSVGElement): Promise<() => void> {
  const lines = [...root.querySelectorAll<SVGGeometryElement>(".stroke")];
  if (lines.length === 0) return () => {};

  if (reducedMotion()) {
    for (const line of lines) {
      line.style.strokeDasharray = "none";
      line.style.strokeDashoffset = "0";
    }
    return () => {};
  }

  const { animate, svg, stagger } = await load();
  const animation = animate(svg.createDrawable(lines), {
    draw: ["0 0", "0 1", "1 1"],
    ease: "inOutQuad",
    duration: 2200,
    delay: stagger(140, { start: 80 }),
    loop: true,
  });
  return () => animation.pause();
}

export async function runCaret(element: HTMLElement): Promise<() => void> {
  if (reducedMotion()) return () => {};
  const { animate } = await load();
  const animation = animate(element, {
    translateX: ["0%", "100%"],
    duration: 900,
    ease: "linear",
    loop: true,
  });
  return () => animation.pause();
}

export async function crossfadeTheme(): Promise<void> {
  if (reducedMotion() || typeof document === "undefined") return;
  const { animate } = await load();
  const veil = document.createElement("div");
  veil.style.cssText =
    "position:fixed;inset:0;z-index:70;pointer-events:none;background:var(--cue);opacity:0";
  document.body.append(veil);
  animate(veil, {
    opacity: [0, 0.7, 0],
    duration: 380,
    ease: "inOutQuad",
    onComplete: () => veil.remove(),
  });
}
