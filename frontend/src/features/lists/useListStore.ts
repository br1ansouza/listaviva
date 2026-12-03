import { create } from 'zustand';

import {
  ApiError,
  api,
  type ListChanges,
  type ListItemPayload,
  type ListPayload,
  MAX_ITEMS_PER_LIST,
} from '@/lib/api';
import { readDeviceName } from '@/lib/device';
import { type ItemKind, kindMetadata } from '@/lib/item-kind';
import { applyItemOrder, type ItemMove } from '@/lib/item-order';
import type { ShoppingChanges } from '@/lib/shopping';

export type ListStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'expired'
  | 'forbidden'
  | 'missing'
  | 'error';

export interface ListEvent {
  event:
    | 'list_updated'
    | 'item_created'
    | 'item_updated'
    | 'item_destroyed'
    | 'access_changed'
    | 'items_reordered';
  payload: Record<string, unknown>;
}

const ARRIVAL_HIGHLIGHT_MS = 2_600;
let orderQueue = Promise.resolve();
let orderSession = 0;

interface PendingMove extends ItemMove {
  id: string;
}

export class DuplicateItemError extends Error {
  constructor() {
    super('item_duplicado');
    this.name = 'DuplicateItemError';
  }
}

export function normalizeContent(content: string): string {
  return content.replace(/\s+/g, ' ').trim();
}

function duplicateOf(
  items: ListItemPayload[],
  content: string,
  ignoreItemId?: string,
): ListItemPayload | undefined {
  const target = normalizeContent(content).toLocaleLowerCase();

  return items.find(
    (item) =>
      item.id !== ignoreItemId && normalizeContent(item.content).toLocaleLowerCase() === target,
  );
}

interface ListState {
  list: ListPayload | null;
  status: ListStatus;
  shareToken: string | null;
  arrivingItemIds: string[];
  itemRenderKeys: Record<string, string>;
  orderUpdatedAt: string | null;
  confirmedOrder: string[];
  pendingMoves: PendingMove[];
  loadById: (id: string) => Promise<void>;
  loadByToken: (token: string) => Promise<void>;
  refresh: () => Promise<void>;
  addItem: (content: string, kind?: ItemKind) => Promise<void>;
  toggleItem: (itemId: string, done: boolean) => Promise<void>;
  renameItem: (itemId: string, content: string) => Promise<void>;
  updateShoppingItem: (itemId: string, changes: ShoppingChanges) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  moveItem: (itemId: string, beforeId: string | null) => Promise<void>;
  updateList: (changes: ListChanges) => Promise<void>;
  applyRemoteEvent: (event: ListEvent) => void;
  reset: () => void;
}

function sortItems(items: ListItemPayload[]): ListItemPayload[] {
  return [...items].sort(
    (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
}

function withItem(
  items: ListItemPayload[],
  item: ListItemPayload,
  replacedId?: string,
): ListItemPayload[] {
  const others = items.filter((current) => current.id !== item.id && current.id !== replacedId);

  return sortItems([...others, item]);
}

function optimisticTwinId(
  items: ListItemPayload[],
  item: ListItemPayload,
  participantId: string,
): string | undefined {
  if (item.created_by_id !== participantId) return undefined;

  return items.find((current) => current.id.startsWith('temp-') && current.content === item.content)
    ?.id;
}

function restoreItems(
  set: (partial: Partial<ListState>) => void,
  get: () => ListState,
  listId: string,
  restore: (items: ListItemPayload[]) => ListItemPayload[],
): void {
  const current = get().list;
  if (current?.id === listId) set({ list: { ...current, items: restore(current.items) } });
}

function statusFromError(error: unknown): ListStatus {
  if (error instanceof ApiError) {
    if (error.isExpired) return 'expired';
    if (error.isForbidden) return 'forbidden';
    if (error.isNotFound) return 'missing';
  }

  return 'error';
}

export const useListStore = create<ListState>((set, get) => ({
  list: null,
  status: 'idle',
  shareToken: null,
  arrivingItemIds: [],
  itemRenderKeys: {},
  orderUpdatedAt: null,
  confirmedOrder: [],
  pendingMoves: [],

  reset: () => {
    orderSession += 1;
    orderQueue = Promise.resolve();
    set({
      list: null,
      status: 'idle',
      shareToken: null,
      arrivingItemIds: [],
      itemRenderKeys: {},
      orderUpdatedAt: null,
      confirmedOrder: [],
      pendingMoves: [],
    });
  },

  loadById: async (id) => {
    set({ status: 'loading' });

    try {
      const list = await api.getList(id, get().shareToken);
      set({ list: { ...list, items: sortItems(list.items) }, status: 'ready' });
    } catch (error) {
      set({ status: statusFromError(error) });
    }
  },

  loadByToken: async (token) => {
    set({ status: 'loading', shareToken: token });

    try {
      const list = await api.listByToken(token);
      set({ list: { ...list, items: sortItems(list.items) }, status: 'ready' });
    } catch (error) {
      set({ status: statusFromError(error) });
    }
  },

  refresh: async () => {
    const { list, shareToken } = get();
    if (!list) return;

    try {
      const fresh = shareToken ? await api.listByToken(shareToken) : await api.getList(list.id);
      const current = get().list;
      if (!current || current.id !== list.id) return;

      const unsaved = current.items.filter((item) => item.id.startsWith('temp-'));
      const order = fresh.items.map((item) => item.id);
      set({
        confirmedOrder: order,
        list: {
          ...fresh,
          items: [...applyItemOrder(sortItems(fresh.items), order, get().pendingMoves), ...unsaved],
        },
      });
    } catch (error) {
      if (get().list?.id !== list.id) return;
      const status = statusFromError(error);
      if (status !== 'error') set({ list: null, status });
    }
  },

  addItem: async (content, kind = 'check') => {
    const { list, shareToken } = get();
    if (!list) return;

    const normalized = normalizeContent(content);
    if (!normalized) return;
    if (duplicateOf(list.items, normalized)) throw new DuplicateItemError();
    if (list.items.length >= MAX_ITEMS_PER_LIST) throw new ApiError(422, 'limite_de_itens');

    const optimisticId = `temp-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const optimistic: ListItemPayload = {
      id: optimisticId,
      list_id: list.id,
      content: normalized,
      done: false,
      position: (list.items.at(-1)?.position ?? 0) + 1,
      metadata: kindMetadata(kind),
      created_by_id: list.participant_id,
      updated_by_id: list.participant_id,
      created_by_name: list.your_name ?? readDeviceName(),
      updated_by_name: list.your_name ?? readDeviceName(),
      created_at: now,
      updated_at: now,
    };

    set({ list: { ...list, items: [...list.items, optimistic] } });

    try {
      const metadata = kindMetadata(kind);
      const saved = await api.createItem(
        list.id,
        { content: normalized, ...(metadata && { metadata }) },
        shareToken,
      );
      const current = get().list;
      if (!current || current.id !== list.id) return;

      set({
        list: { ...current, items: withItem(current.items, saved, optimisticId) },
        itemRenderKeys: { ...get().itemRenderKeys, [saved.id]: optimisticId },
      });
    } catch (error) {
      const current = get().list;
      if (current) {
        set({
          list: { ...current, items: current.items.filter((item) => item.id !== optimisticId) },
        });
      }
      throw error;
    }
  },

  toggleItem: async (itemId, done) => {
    const { list, shareToken } = get();
    if (!list || itemId.startsWith('temp-')) return;

    const previous = list.items.find((item) => item.id === itemId);
    if (!previous) return;
    set({
      list: {
        ...list,
        items: list.items.map((item) => (item.id === itemId ? { ...item, done } : item)),
      },
    });

    try {
      await api.updateItem(list.id, itemId, { done }, shareToken);
    } catch (error) {
      restoreItems(set, get, list.id, (items) =>
        items.map((item) =>
          item.id === itemId && item.done === done ? { ...item, done: previous.done } : item,
        ),
      );
      throw error;
    }
  },

  renameItem: async (itemId, content) => {
    const { list, shareToken } = get();
    if (!list || itemId.startsWith('temp-')) return;

    const normalized = normalizeContent(content);
    if (!normalized) return;
    if (duplicateOf(list.items, normalized, itemId)) throw new DuplicateItemError();

    const previous = list.items.find((item) => item.id === itemId);
    if (!previous) return;
    set({
      list: {
        ...list,
        items: list.items.map((item) =>
          item.id === itemId ? { ...item, content: normalized } : item,
        ),
      },
    });

    try {
      await api.updateItem(list.id, itemId, { content: normalized }, shareToken);
    } catch (error) {
      restoreItems(set, get, list.id, (items) =>
        items.map((item) =>
          item.id === itemId && item.content === normalized
            ? { ...item, content: previous.content }
            : item,
        ),
      );
      throw error;
    }
  },

  updateShoppingItem: async (itemId, changes) => {
    const { list, shareToken } = get();
    if (!list || itemId.startsWith('temp-')) return;
    const saved = await api.updateItem(list.id, itemId, { metadata: changes }, shareToken);
    if (get().list?.id === list.id && get().list?.items.some((item) => item.id === itemId)) {
      get().applyRemoteEvent({ event: 'item_updated', payload: { ...saved } });
    }
  },

  moveItem: (itemId, beforeId) => {
    const { list, shareToken } = get();
    if (!list || itemId.startsWith('temp-') || beforeId?.startsWith('temp-')) {
      return Promise.resolve();
    }
    const session = orderSession;
    const move = { id: crypto.randomUUID(), itemId, beforeId };
    const confirmedOrder = get().pendingMoves.length
      ? get().confirmedOrder
      : list.items.map((item) => item.id);
    const pendingMoves = [...get().pendingMoves, move];
    set({
      confirmedOrder,
      pendingMoves,
      list: { ...list, items: applyItemOrder(list.items, confirmedOrder, pendingMoves) },
    });

    const saving = orderQueue.then(async () => {
      if (session !== orderSession || get().list?.id !== list.id) return;
      try {
        const order = await api.moveItem(list.id, itemId, beforeId, shareToken);
        if (session !== orderSession || get().list?.id !== list.id) return;
        get().applyRemoteEvent({ event: 'items_reordered', payload: { ...order } });
      } finally {
        const current = get().list;
        if (session === orderSession && current?.id === list.id) {
          const remaining = get().pendingMoves.filter((pending) => pending.id !== move.id);
          set({
            pendingMoves: remaining,
            list: {
              ...current,
              items: applyItemOrder(current.items, get().confirmedOrder, remaining),
            },
          });
        }
      }
    });
    orderQueue = saving.catch(() => undefined);
    return saving;
  },

  removeItem: async (itemId) => {
    const { list, shareToken } = get();
    if (!list) return;

    const removed = list.items.find((item) => item.id === itemId);
    const removedIndex = list.items.findIndex((item) => item.id === itemId);
    set({ list: { ...list, items: list.items.filter((item) => item.id !== itemId) } });

    if (!removed || itemId.startsWith('temp-')) return;

    try {
      await api.deleteItem(list.id, itemId, shareToken);
    } catch (error) {
      restoreItems(set, get, list.id, (items) =>
        items.some((item) => item.id === itemId)
          ? items
          : items.toSpliced(removedIndex, 0, removed),
      );
      throw error;
    }
  },

  updateList: async (changes) => {
    const { list, shareToken } = get();
    if (!list) return;

    const reverted: ListChanges = {};
    for (const key of Object.keys(changes) as (keyof ListChanges)[]) {
      Object.assign(reverted, { [key]: list[key] });
    }
    set({ list: { ...list, ...changes } });

    try {
      const saved = await api.updateList(list.id, changes, shareToken);
      const current = get().list;
      if (current?.id === list.id) set({ list: { ...saved, items: current.items } });
    } catch (error) {
      const current = get().list;
      if (current?.id === list.id) set({ list: { ...current, ...reverted } });
      throw error;
    }
  },

  applyRemoteEvent: ({ event, payload }) => {
    const list = get().list;
    if (!list) return;
    if (event === 'access_changed') return;

    if (event === 'items_reordered') {
      if (!Array.isArray(payload.order) || typeof payload.order_updated_at !== 'string') return;
      const previousOrderAt = get().orderUpdatedAt;
      if (previousOrderAt && previousOrderAt >= payload.order_updated_at) return;
      const order = payload.order.filter((id): id is string => typeof id === 'string');
      set({
        orderUpdatedAt: payload.order_updated_at,
        confirmedOrder: order,
        list: {
          ...list,
          items: applyItemOrder(list.items, order, get().pendingMoves),
        },
      });
      return;
    }

    if (event === 'list_updated') {
      set({ list: { ...list, ...(payload as Partial<ListPayload>) } });
      return;
    }

    if (event === 'item_destroyed') {
      set({ list: { ...list, items: list.items.filter((item) => item.id !== payload.id) } });
      return;
    }

    const item = payload as unknown as ListItemPayload;
    const currentItem = list.items.find((current) => current.id === item.id);
    if (currentItem && currentItem.updated_at > item.updated_at) return;
    const exists = list.items.some((current) => current.id === item.id);
    const twinId = optimisticTwinId(list.items, item, list.participant_id);

    if (!exists && item.created_by_id !== list.participant_id) {
      set({ arrivingItemIds: [...get().arrivingItemIds, item.id] });
      setTimeout(() => {
        set({ arrivingItemIds: get().arrivingItemIds.filter((id) => id !== item.id) });
      }, ARRIVAL_HIGHLIGHT_MS);
    }

    set({
      list: {
        ...list,
        items: withItem(
          list.items,
          currentItem ? { ...item, position: currentItem.position } : item,
          twinId,
        ),
      },
      itemRenderKeys: twinId
        ? { ...get().itemRenderKeys, [item.id]: twinId }
        : get().itemRenderKeys,
    });
  },
}));
