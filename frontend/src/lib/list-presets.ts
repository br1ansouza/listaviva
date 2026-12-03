import type { ItemKind } from './item-kind';
import { kindMetadata } from './item-kind';
import type { ListColor, ListIconId, ListTypeId } from './list-catalog';

export interface PresetLine {
  kind: ItemKind;
  content: string;
}

export interface ListPreset {
  id: string;
  name: string;
  summary: string;
  title: string;
  listType: ListTypeId;
  icon: ListIconId;
  color: ListColor;
  lines: PresetLine[];
}

const section = (content: string): PresetLine => ({ kind: 'section', content });
const check = (content: string): PresetLine => ({ kind: 'check', content });
const note = (content: string): PresetLine => ({ kind: 'note', content });

export const LIST_PRESETS: ListPreset[] = [
  {
    id: 'churrasco',
    name: 'Churrasco',
    summary: 'Carnes, acompanhamentos e bebidas',
    title: 'Churrasco',
    listType: 'event',
    icon: 'beer',
    color: 'coral',
    lines: [
      section('Carnes'),
      check('Picanha'),
      check('Linguiça'),
      check('Frango'),
      section('Acompanhamentos'),
      check('Pão de alho'),
      check('Vinagrete'),
      check('Farofa'),
      section('Bebidas'),
      check('Cerveja'),
      check('Refrigerante'),
      check('Gelo'),
      section('Para levar'),
      check('Carvão'),
      check('Sal grosso'),
      note('Combinar quem leva a caixa de som.'),
    ],
  },
  {
    id: 'mercado',
    name: 'Mercado do mês',
    summary: 'Básico, hortifruti e limpeza',
    title: 'Mercado do mês',
    listType: 'shopping',
    icon: 'shopping-cart',
    color: 'mint',
    lines: [
      section('Básico'),
      check('Arroz'),
      check('Feijão'),
      check('Café'),
      check('Açúcar'),
      check('Óleo'),
      section('Hortifruti'),
      check('Tomate'),
      check('Cebola'),
      check('Banana'),
      section('Limpeza'),
      check('Detergente'),
      check('Sabão em pó'),
      check('Papel higiênico'),
    ],
  },
  {
    id: 'viagem-de-moto',
    name: 'Viagem de moto',
    summary: 'Revisão rápida e bagagem',
    title: 'Viagem de moto',
    listType: 'todo',
    icon: 'backpack',
    color: 'sky',
    lines: [
      section('Antes de sair'),
      check('Calibrar os pneus'),
      check('Lubrificar a corrente'),
      check('Conferir o óleo'),
      section('Na bagagem'),
      check('Capa de chuva'),
      check('Kit de reparo de pneu'),
      check('Documentos e CNH'),
      check('Carregador do celular'),
      note('Ver a previsão do tempo no dia anterior.'),
    ],
  },
  {
    id: 'aniversario',
    name: 'Aniversário',
    summary: 'Festa, convidados e comes',
    title: 'Aniversário',
    listType: 'event',
    icon: 'cake',
    color: 'blush',
    lines: [
      section('Festa'),
      check('Reservar o local'),
      check('Bolo'),
      check('Velas'),
      check('Decoração'),
      section('Convidados'),
      check('Fechar a lista de convidados'),
      check('Enviar o convite'),
      section('Comes e bebes'),
      check('Salgados'),
      check('Docinhos'),
      check('Refrigerante'),
    ],
  },
  {
    id: 'mudanca',
    name: 'Mudança',
    summary: 'Antes, no dia e depois',
    title: 'Mudança',
    listType: 'todo',
    icon: 'home',
    color: 'butter',
    lines: [
      section('Antes'),
      check('Contratar o frete'),
      check('Conseguir caixas'),
      check('Avisar o condomínio'),
      section('No dia'),
      check('Desligar o gás'),
      check('Conferir todos os cômodos'),
      check('Entregar as chaves'),
      section('Depois'),
      check('Atualizar o endereço'),
      check('Instalar a internet'),
    ],
  },
];

export function presetItems(preset: ListPreset) {
  return preset.lines.map((line) => {
    const metadata = kindMetadata(line.kind);
    return { content: line.content, ...(metadata && { metadata }) };
  });
}

export function presetCounts(preset: ListPreset) {
  const count = (kind: ItemKind) => preset.lines.filter((line) => line.kind === kind).length;
  return { sections: count('section'), checks: count('check'), notes: count('note') };
}
