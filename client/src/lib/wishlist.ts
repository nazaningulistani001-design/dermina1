import { useSyncExternalStore } from "react";

const KEY = "dermina_wishlist";
const listeners = new Set<() => void>();

function read(): number[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value.filter(Number.isInteger).slice(0, 60) : [];
  } catch {
    return [];
  }
}

let ids: number[] = read();

function write(next: number[]) {
  ids = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: keep it in memory */ }
  listeners.forEach(listener => listener());
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** Saved products live in the visitor's browser; no account is needed. */
export function useWishlist() {
  const list = useSyncExternalStore(subscribe, () => ids, () => ids);
  return {
    ids: list,
    has: (id: number) => list.includes(id),
    toggle: (id: number) => write(list.includes(id) ? list.filter(item => item !== id) : [id, ...list].slice(0, 60)),
  };
}
