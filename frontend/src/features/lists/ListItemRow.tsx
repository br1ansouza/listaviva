import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, MoreHorizontal, StickyNote } from 'lucide-react';
import { m } from 'motion/react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ListItemPayload } from '@/lib/api';
import { itemKind } from '@/lib/item-kind';
import { easing, spring } from '@/lib/motion';
import { formatQuantity, type ShoppingChanges, shoppingValues } from '@/lib/shopping';
import { cn } from '@/lib/utils';
import { HandStrike } from './HandStrike';
import { ShoppingFields } from './ShoppingFields';

interface ListItemRowProps {
  item: ListItemPayload;
  readOnly?: boolean;
  byOther?: boolean;
  authorLabel?: string;
  authorName?: string | null;
  authorStyle?: CSSProperties;
  arriving?: boolean;
  onToggle: (done: boolean) => void;
  onRename: (content: string) => void;
  onActions: () => void;
  shopping?: boolean;
  shoppingExpanded?: boolean;
  onShoppingChange?: (changes: ShoppingChanges) => Promise<void>;
}

export function ListItemRow({
  item,
  readOnly = false,
  byOther = false,
  authorLabel,
  authorName,
  authorStyle,
  arriving = false,
  onToggle,
  onRename,
  onActions,
  shopping = false,
  shoppingExpanded = false,
  onShoppingChange,
}: ListItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.content);
  const inputRef = useRef<HTMLInputElement>(null);
  const actionable = !readOnly && !item.id.startsWith('temp-');
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !actionable || editing,
  });
  const kind = itemKind(item);
  const checkable = kind === 'check';
  const priced = shopping && checkable;
  const attributed = byOther && checkable;
  const { quantityMillis } = shoppingValues(item);
  const showQuantity = priced && !shoppingExpanded && quantityMillis > 1000;

  useEffect(() => {
    if (!editing) setDraft(item.content);
  }, [editing, item.content]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function commit() {
    const trimmed = draft.trim();
    setEditing(false);

    if (!trimmed) {
      setDraft(item.content);
      return;
    }

    if (trimmed !== item.content) onRename(trimmed);
  }

  return (
    <li
      ref={setNodeRef}
      data-item-id={item.id}
      data-dragging={isDragging || undefined}
      data-kind={kind}
      className={cn(
        'group relative gap-x-3 pr-1 pl-3',
        priced
          ? cn('shopping-item', !shoppingExpanded && 'shopping-item-collapsed')
          : cn('flex', attributed && 'attributed-item'),
        kind === 'note' ? 'items-start' : 'items-center',
      )}
      style={{
        ...authorStyle,
        minHeight: 'var(--rule-height)',
        transform: CSS.Translate.toString(transform),
        transition: transition
          ? `${transition}, padding-block 240ms cubic-bezier(0.22, 1, 0.36, 1), row-gap 240ms cubic-bezier(0.22, 1, 0.36, 1)`
          : undefined,
        opacity: isDragging ? 0.25 : 1,
      }}
    >
      {byOther ? (
        <span
          aria-hidden
          className="-translate-y-1/2 absolute top-1/2 left-0 h-6 w-[3px] rounded-full bg-[var(--author-color)]"
        />
      ) : null}

      {arriving && (
        <m.span
          aria-hidden
          initial={{ opacity: 0.55 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 1.6, ease: easing.out }}
          className="pointer-events-none absolute inset-x-1 inset-y-1 rounded-md bg-[var(--author-background)]"
        />
      )}

      {checkable ? (
        <m.button
          type="button"
          disabled={readOnly}
          onClick={() => onToggle(!item.done)}
          whileTap={readOnly ? undefined : { scale: 0.85 }}
          transition={spring.snappy}
          aria-pressed={item.done}
          aria-label={item.done ? 'Desmarcar item' : 'Marcar item como feito'}
          className={cn(
            'item-check grid size-[22px] shrink-0 place-items-center rounded-md border transition-colors',
            item.done
              ? 'border-accent-list bg-accent-list'
              : 'border-ink/25 bg-surface/70 hover:border-accent-list/70',
            readOnly && 'cursor-default opacity-70',
          )}
        >
          <m.span
            initial={false}
            animate={{ opacity: item.done ? 1 : 0, scale: item.done ? 1 : 0.6 }}
            transition={spring.snappy}
          >
            <Check className="size-3.5 text-accent-list-foreground" strokeWidth={3.5} />
          </m.span>
        </m.button>
      ) : kind === 'note' ? (
        <span
          aria-hidden
          className="mt-[calc((var(--rule-height)-22px)/2)] grid size-[22px] shrink-0 place-items-center text-ink-faint"
        >
          <StickyNote className="size-4" />
        </span>
      ) : null}

      <div className="item-main">
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit();
              if (event.key === 'Escape') {
                setDraft(item.content);
                setEditing(false);
              }
            }}
            maxLength={500}
            className={cn(
              'item-content min-w-0 flex-auto bg-transparent text-ink outline-none',
              kind === 'section' ? 'hand-title pr-[0.35em] text-[1.35rem]' : 'text-[0.95rem]',
            )}
          />
        ) : (
          <button
            type="button"
            disabled={readOnly}
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`${item.content}. Segure para arrastar ou toque para editar`}
            onClick={() => setEditing(true)}
            onContextMenu={(event) => event.preventDefault()}
            className={cn(
              'item-content min-w-0 flex-auto text-left',
              showQuantity && 'flex items-baseline gap-1.5',
            )}
          >
            <span
              className={cn(
                'relative inline-block min-w-0 max-w-full align-middle',
                kind === 'section' &&
                  'hand-title truncate py-0.5 pr-[0.35em] text-[1.35rem] text-ink',
                kind === 'note' &&
                  'whitespace-normal break-words text-[0.9rem] leading-[var(--rule-height)] text-ink-soft',
                checkable && 'truncate text-[0.95rem]',
                checkable && (item.done ? 'text-ink-faint' : 'text-ink'),
              )}
            >
              {item.content}
              {checkable ? <HandStrike active={item.done} /> : null}
            </span>
            {showQuantity ? (
              <span className="shrink-0 text-[0.72rem] font-medium tabular-nums text-ink-faint">
                {formatQuantity(quantityMillis)}x
              </span>
            ) : null}
          </button>
        )}

        {attributed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label={authorLabel} className="author-badge">
                <span
                  aria-hidden
                  className="size-1.5 shrink-0 rounded-full bg-[var(--author-color)]"
                />
                <span className="truncate">{authorName ?? 'Outra pessoa'}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" align="end">
              {authorLabel}
            </TooltipContent>
          </Tooltip>
        ) : null}
      </div>

      {priced && onShoppingChange ? (
        <ShoppingFields
          expanded={shoppingExpanded}
          item={item}
          readOnly={readOnly || item.id.startsWith('temp-')}
          onChange={onShoppingChange}
        />
      ) : null}

      {!readOnly && (
        <button
          type="button"
          onClick={onActions}
          id={`item-actions-${item.id}`}
          disabled={!actionable}
          aria-label={`Opções de ${item.content}`}
          aria-haspopup="dialog"
          className={cn(
            kind === 'note' && 'mt-[calc((var(--rule-height)-1.75rem)/2)]',
            'item-remove grid size-7 shrink-0 place-items-center rounded-full text-ink-faint opacity-45 transition-[opacity,color,background-color] hover:bg-muted hover:text-ink group-hover:opacity-100 focus-visible:opacity-100 sm:opacity-0',
          )}
        >
          <MoreHorizontal className="size-4" />
        </button>
      )}
    </li>
  );
}
