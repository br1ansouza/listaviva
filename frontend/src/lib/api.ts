import { deviceId, readDeviceName } from './device';

const BASE_URL = (process.env.PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const SERVER_RESCUE_DELAY = 90_000;
const SERVER_RESCUE_ENABLED = process.env.NODE_ENV === 'production';

let serverRescueTimer: ReturnType<typeof setTimeout> | null = null;
let serverRescueRequested = false;

function armServerRescue() {
  if (!SERVER_RESCUE_ENABLED || serverRescueRequested || serverRescueTimer) return;
  serverRescueTimer = setTimeout(requestServerRescue, SERVER_RESCUE_DELAY);
}

function disarmServerRescue() {
  if (!serverRescueTimer) return;
  clearTimeout(serverRescueTimer);
  serverRescueTimer = null;
}

function requestServerRescue() {
  serverRescueTimer = null;
  serverRescueRequested = true;
  fetch('/wake', { method: 'POST', keepalive: true }).catch(() => undefined);
}

export interface ListItemPayload {
  id: string;
  list_id: string;
  content: string;
  done: boolean;
  position: number;
  metadata: Record<string, unknown> | null;
  created_by_id: string | null;
  updated_by_id: string | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ListPayload {
  id: string;
  title: string;
  list_type: string;
  icon: string;
  color: string;
  favorite: boolean;
  share_token: string | null;
  expires_at: string | null;
  expired: boolean;
  is_creator: boolean;
  participant_id: string;
  your_name?: string | null;
  created_at: string;
  updated_at: string;
  items: ListItemPayload[];
}

export interface ListSummaryPayload extends Omit<ListPayload, 'items'> {
  items_count: number;
}

export interface SharePayload extends ListPayload {
  share_url: string;
  whatsapp_url: string;
}

export interface StarterItem {
  content: string;
  metadata?: Record<string, unknown>;
}

export const MAX_ITEMS_PER_LIST = 230;
export const MAX_LIST_TITLE_LENGTH = 15;

export interface ListReplacement {
  id: string;
  title: string;
  created_at: string;
  items_count: number;
  version: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly oldestList?: ListReplacement;

  constructor(status: number, code: string, oldestList?: ListReplacement) {
    super(`${status} ${code}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.oldestList = oldestList;
  }

  get isExpired(): boolean {
    return this.status === 410;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isDuplicate(): boolean {
    return this.code === 'item_duplicado';
  }
}

export class NetworkError extends Error {
  constructor() {
    super('rede_indisponivel');
    this.name = 'NetworkError';
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  shareToken?: string | null;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Device-Id': deviceId(),
  };

  if (options.shareToken) headers['X-Share-Token'] = options.shareToken;

  const name = readDeviceName();
  if (name) headers['X-Device-Name'] = encodeURIComponent(name);

  let response: Response;

  armServerRescue();

  try {
    response = await fetch(`${BASE_URL}/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch {
    throw new NetworkError();
  }

  disarmServerRescue();

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const data = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    const code =
      data && typeof data === 'object' && 'error' in data
        ? String(data.error)
        : 'erro_desconhecido';
    const oldestList =
      code === 'limite_de_listas' && data && typeof data === 'object' && 'oldest_list' in data
        ? (data.oldest_list as ListReplacement)
        : undefined;
    throw new ApiError(response.status, code, oldestList);
  }

  return data as T;
}

export interface ListDraft {
  title: string;
  list_type: string;
  icon: string;
  color: string;
}

export interface ListChanges {
  title?: string;
  list_type?: string;
  icon?: string;
  color?: string;
  favorite?: boolean;
}

export interface ItemOrderPayload {
  order: string[];
  order_updated_at: string;
}

export const api = {
  moveItem: (listId: string, itemId: string, beforeId: string | null, shareToken?: string | null) =>
    request<ItemOrderPayload>(`/lists/${listId}/items/${itemId}/move`, {
      method: 'POST',
      body: { before_id: beforeId },
      shareToken,
    }),
  createList: (list: ListDraft, replacement?: ListReplacement, items?: StarterItem[]) =>
    request<ListPayload>('/lists', {
      method: 'POST',
      body: {
        list,
        ...(items?.length && { items }),
        ...(replacement && {
          replace_list_id: replacement.id,
          replace_list_version: replacement.version,
        }),
      },
    }),

  getList: (id: string, shareToken?: string | null) =>
    request<ListPayload>(`/lists/${id}`, { shareToken }),

  updateList: (id: string, list: ListChanges, shareToken?: string | null) =>
    request<ListPayload>(`/lists/${id}`, { method: 'PATCH', body: { list }, shareToken }),

  myLists: () => request<ListSummaryPayload[]>('/lists/mine'),

  shareList: (id: string, expiresIn: string) =>
    request<SharePayload>(`/lists/${id}/share`, {
      method: 'POST',
      body: { expires_in: expiresIn },
    }),

  listByToken: (token: string) => request<ListPayload>('/lists/shared', { shareToken: token }),

  createItem: (
    listId: string,
    item: { content: string; metadata?: Record<string, unknown> },
    shareToken?: string | null,
  ) =>
    request<ListItemPayload>(`/lists/${listId}/items`, {
      method: 'POST',
      body: { item },
      shareToken,
    }),

  updateItem: (
    listId: string,
    itemId: string,
    item: { content?: string; done?: boolean; metadata?: Record<string, unknown> },
    shareToken?: string | null,
  ) =>
    request<ListItemPayload>(`/lists/${listId}/items/${itemId}`, {
      method: 'PATCH',
      body: { item },
      shareToken,
    }),

  deleteItem: (listId: string, itemId: string, shareToken?: string | null) =>
    request<void>(`/lists/${listId}/items/${itemId}`, { method: 'DELETE', shareToken }),
};

export const apiBaseUrl = BASE_URL;
