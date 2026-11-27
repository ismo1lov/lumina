import type { MotionProps } from "motion/react";

/**
 * Shared "Nordic minimalism" motion language for the admin panel.
 * Soft, quick and calm — opacity, a short slide and a whisper of scale.
 */
export const ADMIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Fade-in + slide-up + a whisper of scale (12–16px, 400ms, soft easing).
 * `scale` can be set to 1 for table rows where scaling would look off.
 */
export function reveal(delay = 0, distance = 14, scale = 0.985): MotionProps {
  return {
    initial: { opacity: 0, y: distance, scale },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: 0.4, ease: ADMIN_EASE, delay },
  };
}

/**
 * Delay for the nth item in a list. 40–60ms per step, capped so long
 * tables and grids never feel like they are crawling in.
 */
export function stagger(index: number, base = 0.08, step = 0.05, max = 0.5): number {
  return Math.min(base + index * step, max);
}

/** Hover motion for cards — a barely-there 2px lift with a soft ease. */
export const cardHover = {
  y: -2,
  transition: { duration: 0.2, ease: ADMIN_EASE },
};
