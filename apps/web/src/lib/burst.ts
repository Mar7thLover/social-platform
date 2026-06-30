// Dependency-free particle bursts via the Web Animations API. Each spawns
// short-lived absolutely-positioned nodes on <body> and removes them on finish.
// Both no-op under prefers-reduced-motion.

const CONFETTI_COLORS = ['#C4633F', '#E89015', '#329C6A', '#2389C9', '#8158CC', '#D6446E'];

function reducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function center(anchor: HTMLElement): { x: number; y: number } {
  const r = anchor.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function spawn(el: HTMLElement, frames: Keyframe[], opts: KeyframeAnimationOptions) {
  document.body.appendChild(el);
  const anim = el.animate(frames, opts);
  anim.onfinish = () => el.remove();
}

/** A celebratory burst of colored confetti from the center of `anchor`. */
export function confettiBurst(anchor: HTMLElement | null) {
  if (!anchor || typeof document === 'undefined' || reducedMotion()) return;
  const { x, y } = center(anchor);
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#C4633F';
    const angle = Math.random() * Math.PI * 2;
    const dist = 50 + Math.random() * 90;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 30;
    const size = 6 + Math.random() * 6;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${color};border-radius:2px;pointer-events:none;z-index:9999;will-change:transform,opacity;`;
    spawn(
      el,
      [
        { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${Math.random() * 360}deg)`,
          opacity: 1,
          offset: 0.7,
        },
        {
          transform: `translate(calc(-50% + ${dx * 1.1}px), calc(-50% + ${dy + 170}px)) rotate(${Math.random() * 540}deg)`,
          opacity: 0,
        },
      ],
      { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.21,.6,.35,1)' },
    );
  }
}

/** A small upward pop of the reacted emoji from `anchor` (custom emoji → ✨). */
export function emojiBurst(anchor: HTMLElement | null, emoji: string) {
  if (!anchor || typeof document === 'undefined' || reducedMotion()) return;
  const glyph = emoji.startsWith(':') ? '✨' : emoji;
  const { x, y } = center(anchor);
  for (let i = 0; i < 6; i++) {
    const el = document.createElement('div');
    const dx = (Math.random() - 0.5) * 64;
    const rise = 38 + Math.random() * 44;
    el.textContent = glyph;
    el.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${14 + Math.random() * 10}px;line-height:1;pointer-events:none;z-index:9999;will-change:transform,opacity;`;
    spawn(
      el,
      [
        { transform: 'translate(-50%,-50%) scale(0.6)', opacity: 0 },
        {
          transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% - ${rise * 0.5}px)) scale(1.15)`,
          opacity: 1,
          offset: 0.3,
        },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% - ${rise}px)) scale(1)`,
          opacity: 0,
        },
      ],
      { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
  }
}
