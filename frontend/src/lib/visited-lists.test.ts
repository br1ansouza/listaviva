import { describe, expect, test } from 'bun:test';

import type { ListPayload } from './api';
import {
  forgetVisitedList,
  readVisitedLists,
  rememberVisitedList,
  VISITED_LISTS_LIMIT,
} from './visited-lists';

const HOUR = 60 * 60_000;
const NOW = Date.UTC(2026, 11, 4, 12);

function memoryStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set('listaviva:visited-lists', initial);

  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

function sharedList(overrides: Partial<ListPayload> = {}): ListPayload {
  return {
    id: 'lista-1',
    title: 'Mercado Dezembro',
    list_type: 'shopping',
    icon: 'shopping-cart',
    color: 'rose',
    favorite: false,
    share_token: 'token-1',
    expires_at: new Date(NOW + 8 * HOUR).toISOString(),
    expired: false,
    is_creator: false,
    participant_id: 'participante',
    items: [],
    ...overrides,
  } as ListPayload;
}

describe('listas visitadas por convite', () => {
  test('guarda a lista aberta pelo link com o token usado', () => {
    const storage = memoryStorage();

    rememberVisitedList(sharedList(), 'token-1', NOW, storage);

    expect(readVisitedLists(NOW, storage)).toEqual([
      {
        id: 'lista-1',
        token: 'token-1',
        title: 'Mercado Dezembro',
        list_type: 'shopping',
        icon: 'shopping-cart',
        color: 'rose',
        expires_at: new Date(NOW + 8 * HOUR).toISOString(),
        items_count: 0,
        visited_at: new Date(NOW).toISOString(),
      },
    ]);
  });

  test('não guarda a lista do próprio criador', () => {
    const storage = memoryStorage();

    rememberVisitedList(sharedList({ is_creator: true }), 'token-1', NOW, storage);

    expect(readVisitedLists(NOW, storage)).toEqual([]);
  });

  test('revisitar atualiza os dados e sobe a lista para o topo', () => {
    const storage = memoryStorage();

    rememberVisitedList(sharedList(), 'token-1', NOW, storage);
    rememberVisitedList(
      sharedList({ id: 'lista-2', title: 'Churrasco' }),
      'token-2',
      NOW + 1,
      storage,
    );
    rememberVisitedList(sharedList({ title: 'Mercado de Natal' }), 'token-novo', NOW + 2, storage);

    const visited = readVisitedLists(NOW + 2, storage);
    expect(visited.map((entry) => entry.title)).toEqual(['Mercado de Natal', 'Churrasco']);
    expect(visited[0]?.token).toBe('token-novo');
  });

  test('link vencido some da leitura', () => {
    const storage = memoryStorage();

    rememberVisitedList(sharedList(), 'token-1', NOW, storage);

    expect(readVisitedLists(NOW + 9 * HOUR, storage)).toEqual([]);
  });

  test('esquece a lista pelo token', () => {
    const storage = memoryStorage();
    const expiresAt = new Date(Date.now() + HOUR).toISOString();

    rememberVisitedList(sharedList({ expires_at: expiresAt }), 'token-1', Date.now(), storage);
    forgetVisitedList('token-1', storage);

    expect(readVisitedLists(Date.now(), storage)).toEqual([]);
  });

  test('mantém só as mais recentes dentro do limite', () => {
    const storage = memoryStorage();

    for (let index = 0; index < VISITED_LISTS_LIMIT + 5; index += 1) {
      rememberVisitedList(
        sharedList({ id: `lista-${index}` }),
        `token-${index}`,
        NOW + index,
        storage,
      );
    }

    const visited = readVisitedLists(NOW + VISITED_LISTS_LIMIT + 5, storage);
    expect(visited).toHaveLength(VISITED_LISTS_LIMIT);
    expect(visited[0]?.id).toBe(`lista-${VISITED_LISTS_LIMIT + 4}`);
  });

  test('conteúdo corrompido vira lista vazia', () => {
    expect(readVisitedLists(NOW, memoryStorage('{quebrado'))).toEqual([]);
    expect(readVisitedLists(NOW, memoryStorage('[{"id":1}]'))).toEqual([]);
  });
});
