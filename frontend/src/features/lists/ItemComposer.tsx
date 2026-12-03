import { ChevronUp, Heading, ListChecks, type LucideIcon, Plus, StickyNote } from 'lucide-react';
import { m } from 'motion/react';
import { type FormEvent, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { ItemKind } from '@/lib/item-kind';
import { spring } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface ItemComposerProps {
  placeholder: string;
  onAdd: (content: string, kind: ItemKind) => void;
  atLimit?: boolean;
}

interface KindOption {
  id: ItemKind;
  label: string;
  hint: string;
  placeholder?: string;
  icon: LucideIcon;
}

const KINDS: KindOption[] = [
  { id: 'check', label: 'Item de marcar', hint: 'Para riscar quando resolver', icon: ListChecks },
  {
    id: 'note',
    label: 'Anotação',
    hint: 'Um lembrete sem caixinha',
    placeholder: 'Escreva uma anotação…',
    icon: StickyNote,
  },
  {
    id: 'section',
    label: 'Seção',
    hint: 'Um título para separar a lista',
    placeholder: 'Nome da seção…',
    icon: Heading,
  },
];

export function ItemComposer({ placeholder, onAdd, atLimit = false }: ItemComposerProps) {
  const [content, setContent] = useState('');
  const [kind, setKind] = useState<ItemKind>('check');
  const [choosing, setChoosing] = useState(false);
  const active = KINDS.find((option) => option.id === kind) ?? KINDS[0];
  const hint = active?.placeholder ?? placeholder;
  const ActiveIcon = active?.icon;

  function submit(event: FormEvent) {
    event.preventDefault();

    const trimmed = content.trim();
    if (!trimmed || atLimit) return;

    onAdd(trimmed, kind);
    setContent('');
    if (kind === 'section') setKind('check');
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-center gap-3 pr-1 pl-3"
      style={{ minHeight: 'var(--rule-height)' }}
    >
      <m.button
        type="submit"
        whileTap={{ scale: 0.85 }}
        transition={spring.snappy}
        aria-label={`Adicionar ${active?.label.toLowerCase() ?? 'item'}`}
        disabled={atLimit}
        className="grid size-[22px] shrink-0 place-items-center rounded-md border border-dashed border-accent-list/70 bg-accent-list-soft/55 text-accent-list transition-colors hover:bg-accent-list-soft disabled:opacity-40"
      >
        <Plus className="size-3.5" strokeWidth={3} />
      </m.button>

      <input
        value={content}
        onChange={(event) => setContent(event.target.value)}
        placeholder={atLimit ? '230 itens. Exclua um para adicionar outro.' : hint}
        aria-label={atLimit ? 'Limite de 230 itens atingido' : hint}
        readOnly={atLimit}
        maxLength={500}
        className="min-w-0 flex-1 bg-transparent text-[0.95rem] leading-[var(--rule-height)] text-ink outline-none placeholder:text-ink-faint"
      />

      <Popover open={choosing} onOpenChange={setChoosing}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={atLimit}
            aria-label={`Tipo: ${active?.label ?? 'Item de marcar'}. Trocar`}
            className="flex h-8 shrink-0 items-center gap-1 rounded-md px-1.5 text-ink-soft transition-colors hover:text-ink disabled:opacity-40"
          >
            {ActiveIcon ? <ActiveIcon className="size-4" /> : null}
            <ChevronUp className="size-3" />
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-64 p-1.5">
          <ul>
            {KINDS.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  aria-pressed={kind === option.id}
                  onClick={() => {
                    setKind(option.id);
                    setChoosing(false);
                  }}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors',
                    kind === option.id ? 'bg-muted text-ink' : 'text-ink-soft',
                  )}
                >
                  <option.icon className="size-4 shrink-0" />
                  <span className="flex flex-col gap-0.5 leading-tight">
                    <span className="font-medium text-ink">{option.label}</span>
                    <span className="text-xs text-ink-faint">{option.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </form>
  );
}
