import { expect, test } from 'bun:test';

import { isCheckable, itemKind, kindMetadata } from './item-kind';

test('item sem tipo e com tipo desconhecido continua sendo de marcar', () => {
  expect(itemKind({ metadata: null })).toBe('check');
  expect(itemKind({ metadata: { kind: 'video' } })).toBe('check');
  expect(itemKind({ metadata: { quantity_millis: 2000 } })).toBe('check');
});

test('anotação e seção não entram na contagem de marcáveis', () => {
  expect(itemKind({ metadata: { kind: 'note' } })).toBe('note');
  expect(isCheckable({ metadata: { kind: 'section' } })).toBe(false);
  expect(isCheckable({ metadata: null })).toBe(true);
});

test('só anotação e seção gravam o tipo', () => {
  expect(kindMetadata('check')).toBeNull();
  expect(kindMetadata('note')).toEqual({ kind: 'note' });
});
