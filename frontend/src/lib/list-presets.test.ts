import { expect, test } from 'bun:test';

import { MAX_ITEMS_PER_LIST, MAX_LIST_TITLE_LENGTH } from './api';
import { LIST_ICONS, LIST_TYPES } from './list-catalog';
import { LIST_PRESETS, presetCounts, presetItems } from './list-presets';

const STARTER_ITEMS_LIMIT = 60;

test('todo modelo cabe nos limites da API e usa o catálogo', () => {
  for (const preset of LIST_PRESETS) {
    expect(preset.title.length).toBeLessThanOrEqual(MAX_LIST_TITLE_LENGTH);
    expect(preset.lines.length).toBeLessThanOrEqual(
      Math.min(STARTER_ITEMS_LIMIT, MAX_ITEMS_PER_LIST),
    );
    expect(LIST_TYPES.some((type) => type.id === preset.listType)).toBe(true);
    expect(preset.icon in LIST_ICONS).toBe(true);
  }
});

test('nenhum modelo repete conteúdo, que a API recusaria', () => {
  for (const preset of LIST_PRESETS) {
    const contents = preset.lines.map((line) => line.content.trim().toLowerCase());
    expect(new Set(contents).size).toBe(contents.length);
  }
});

test('itens do modelo levam o tipo só quando não são de marcar', () => {
  const [churrasco] = LIST_PRESETS;
  if (!churrasco) throw new Error('sem modelos');
  const items = presetItems(churrasco);
  expect(items[0]).toEqual({ content: 'Carnes', metadata: { kind: 'section' } });
  expect(items[1]).toEqual({ content: 'Picanha' });
  expect(presetCounts(churrasco)).toEqual({ sections: 4, checks: 11, notes: 1 });
});
