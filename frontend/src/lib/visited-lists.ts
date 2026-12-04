import type { ListPayload } from '@/lib/api';

const STORAGE_KEY = 'listaviva:visited-lists';

export const VISITED_LISTS_LIMIT = 30;

export interface VisitedList {
  id: string;
  token: string;
  title: string;
  list_type: string;
  icon: string;
  color: string;
  expires_at: string | null;
  items_count: number;
  visited_at: string;
}

type VisitedStorage = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): VisitedStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isVisitedList(value: unknown): value is VisitedList {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;

  return (
    typeof entry.id === 'string' &&
    typeof entry.token === 'string' &&
    typeof entry.title === 'string' &&
    typeof entry.list_type === 'string' &&
    typeof entry.icon === 'string' &&
    typeof entry.color === 'string' &&
    (entry.expires_at === null || typeof entry.expires_at === 'string') &&
    typeof entry.items_count === 'number' &&
    typeof entry.visited_at === 'string'
  );
}

function isOpen(entry: VisitedList, now: number): boolean {
  return entry.expires_at !== null && new Date(entry.expires_at).getTime() > now;
}

function write(entries: VisitedList[], storage: VisitedStorage | null): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    return;
  }
}

export function readVisitedLists(
  now: number = Date.now(),
  storage: VisitedStorage | null = browserStorage(),
): VisitedList[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(isVisitedList)
      .filter((entry) => isOpen(entry, now))
      .sort((a, b) => b.visited_at.localeCompare(a.visited_at));
  } catch {
    return [];
  }
}

export function rememberVisitedList(
  list: ListPayload,
  token: string,
  now: number = Date.now(),
  storage: VisitedStorage | null = browserStorage(),
): void {
  if (list.is_creator) return;

  const entry: VisitedList = {
    id: list.id,
    token,
    title: list.title,
    list_type: list.list_type,
    icon: list.icon,
    color: list.color,
    expires_at: list.expires_at,
    items_count: list.items.length,
    visited_at: new Date(now).toISOString(),
  };
  const others = readVisitedLists(now, storage).filter((current) => current.id !== list.id);

  write([entry, ...others].slice(0, VISITED_LISTS_LIMIT), storage);
}

export function forgetVisitedList(
  token: string,
  storage: VisitedStorage | null = browserStorage(),
): void {
  const kept = readVisitedLists(Date.now(), storage).filter((entry) => entry.token !== token);

  write(kept, storage);
}
