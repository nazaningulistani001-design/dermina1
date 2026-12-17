import { useSyncExternalStore } from "react";

/** A small persisted list kept in the visitor's browser (no account needed). Falls back to memory if storage is blocked. */
function createStore<T>(key: string, limit: number, valid: (value: unknown) => value is T) {
  const listeners = new Set<() => void>();
  const read = (): T[] => { try { const raw = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(raw) ? raw.filter(valid).slice(0, limit) : []; } catch { return []; } };
  let items: T[] = read();
  const write = (next: T[]) => { items = next.slice(0, limit); try { localStorage.setItem(key, JSON.stringify(items)); } catch { /* keep in memory */ } listeners.forEach(listener => listener()); };
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  return { limit, get: () => items, write, subscribe };
}

const isId = (value: unknown): value is number => Number.isInteger(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length < 80;

const compareStore = createStore<number>("dermina_compare", 3, isId);
const recentStore = createStore<number>("dermina_recent", 12, isId);
const historyStore = createStore<string>("dermina_search_history", 10, isText);

export function useCompare() {
  const ids = useSyncExternalStore(compareStore.subscribe, compareStore.get, compareStore.get);
  return {
    ids, max: compareStore.limit, has: (id: number) => ids.includes(id), full: ids.length >= compareStore.limit,
    toggle: (id: number) => { if (ids.includes(id)) compareStore.write(ids.filter(item => item !== id)); else if (ids.length < compareStore.limit) compareStore.write([...ids, id]); },
    remove: (id: number) => compareStore.write(ids.filter(item => item !== id)),
    clear: () => compareStore.write([]),
  };
}

export function useRecentlyViewed() {
  const ids = useSyncExternalStore(recentStore.subscribe, recentStore.get, recentStore.get);
  return { ids, record: (id: number) => { const current = recentStore.get(); if (current[0] !== id) recentStore.write([id, ...current.filter(item => item !== id)]); } };
}

export function useSearchHistory() {
  const items = useSyncExternalStore(historyStore.subscribe, historyStore.get, historyStore.get);
  return {
    items,
    add: (term: string) => { const clean = term.trim(); if (clean.length >= 2) historyStore.write([clean, ...historyStore.get().filter(item => item !== clean)]); },
    clear: () => historyStore.write([]),
  };
}
