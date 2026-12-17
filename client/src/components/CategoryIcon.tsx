import type { ReactNode } from "react";

/** Simple original line icons (gold on dark, or inherited colour) for the ten DERMINA categories. */
const PATHS: Record<string, ReactNode> = {
  "skin-care": <><path d="M24 6c-8 0-13 6-13 14 0 9 6 18 13 18s13-9 13-18c0-8-5-14-13-14Z" /><path d="M17 22c1.5-1.6 3.5-1.6 5 0M26 22c1.5-1.6 3.5-1.6 5 0M19 31c3 2.4 7 2.4 10 0" /><path d="M38 8l1.2 2.8L42 12l-2.8 1.2L38 16l-1.2-2.8L34 12l2.8-1.2Z" /></>,
  "hair-care": <><path d="M24 5c-9 0-14 7-14 16 0 6 2 11 2 17M24 5c9 0 14 7 14 16 0 6-2 11-2 17" /><path d="M18 14c1 6 1 14-1 24M24 12c1 8 1 17 0 26M30 14c-1 6-1 14 1 24" /></>,
  "body-care": <><circle cx="24" cy="9" r="4.5" /><path d="M14 20c4-3 6-4 10-4s6 1 10 4l-3 8c-1 3-1 6 0 9l1 6h-16l1-6c1-3 1-6 0-9Z" /></>,
  "personal-hygiene": <><path d="M24 5 8 11v11c0 10 7 17 16 21 9-4 16-11 16-21V11Z" /><path d="M24 17v14M17 24h14" /></>,
  "oral-care": <><path d="M14 8c-4 0-7 3-7 8 0 6 3 8 4 14 1 6 2 10 5 10 2 0 3-5 4-9 .5-2 1-3 2-3s1.500 1 2 3c1 4 2 9 4 9 3 0 4-4 5-10 1-6 4-8 4-14 0-5-3-8-7-8-3 0-4 1-8 1s-5-1-8-1Z" /></>,
  makeup: <><rect x="19" y="22" width="10" height="16" rx="1.500" /><path d="M20 22v-4h8v4M21 18l1-10c.3-2 3.700-2 4 0l1 10" /><path d="M16 42h16" /></>,
  "nail-care": <><rect x="14" y="22" width="20" height="20" rx="6" /><rect x="20" y="10" width="8" height="12" rx="2" /><path d="M22 14v4M26 14v4M19 32c3 2 7 2 10 0" /></>,
  "baby-care": <><circle cx="24" cy="25" r="14" /><path d="M24 11c-3-5 3-7 5-4M18 24h.1M30 24h.1M19 31c3 2.500 7 2.500 10 0" /></>,
  "men-s-grooming": <><path d="M24 7c-7 0-11 5-11 11v4c0 8 5 16 11 16s11-8 11-16v-4c0-6-4-11-11-11Z" /><path d="M13 22c0 6 3 8 5 8 2 0 3-2 6-2s4 2 6 2c2 0 5-2 5-8M18 36c4 3 8 3 12 0" /><path d="M13 18c4-1 8-5 11-5s7 4 11 5" /></>,
  "special-hygiene": <><path d="M24 40c-6-4-10-9-10-16 4 0 8 3 10 8 2-5 6-8 10-8 0 7-4 12-10 16Z" /><path d="M24 32c-3-4-3-11 0-17 3 6 3 13 0 17ZM9 24c3-1 5 1 7 4M39 24c-3-1-5 1-7 4" /></>,
};

export function CategoryIcon({ slug, size = 44 }: { slug: string; size?: number }) {
  return <svg className="category-icon" width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {PATHS[slug] ?? <><path d="M24 40C12 34 8 24 12 12c12 0 22 6 24 18-3-3-8-5-12-4" /><path d="M12 12c8 4 14 12 12 28" /></>}
  </svg>;
}
