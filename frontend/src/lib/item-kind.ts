import type { ListItemPayload } from './api';

export type ItemKind = 'check' | 'note' | 'section';

export function itemKind(item: Pick<ListItemPayload, 'metadata'>): ItemKind {
  const kind = item.metadata?.kind;
  return kind === 'note' || kind === 'section' ? kind : 'check';
}

export function isCheckable(item: Pick<ListItemPayload, 'metadata'>): boolean {
  return itemKind(item) === 'check';
}

export function kindMetadata(kind: ItemKind): Record<string, unknown> | null {
  return kind === 'check' ? null : { kind };
}
