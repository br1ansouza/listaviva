import { ArrowRight, ChevronDown, Loader2, StickyNote } from 'lucide-react';
import { m } from 'motion/react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { ApiError, api } from '@/lib/api';
import { accentStyle, iconById, listTypeById } from '@/lib/list-catalog';
import { LIST_PRESETS, type ListPreset, presetCounts, presetItems } from '@/lib/list-presets';
import { fadeUp, staggerChildren } from '@/lib/motion';
import { cn } from '@/lib/utils';

function creationError(error: unknown): string {
  if (error instanceof ApiError && error.oldestList) {
    return 'Você chegou ao limite de listas. Exclua uma no histórico para criar outra.';
  }
  if (error instanceof ApiError && error.status === 429) {
    return 'Muitas tentativas de criação. Aguarde um pouco antes de tentar novamente.';
  }
  if (error instanceof ApiError && error.code === 'sem_capacidade') {
    return 'O ListaViva está sem espaço no momento. Tente mais tarde.';
  }
  return 'Não deu para criar agora. Tente de novo em instantes.';
}

export function PresetsPage() {
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);

  async function use(preset: ListPreset) {
    if (creatingId) return;
    setCreatingId(preset.id);
    try {
      const list = await api.createList(
        { title: preset.title, list_type: preset.listType, icon: preset.icon, color: preset.color },
        undefined,
        presetItems(preset),
      );
      navigate(`/lista/${list.id}`);
    } catch (error) {
      toast.error(creationError(error));
      setCreatingId(null);
    }
  }

  return (
    <m.div
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: staggerChildren(0.05) } }}
      className="mx-auto w-full max-w-2xl pt-6 sm:pt-9"
    >
      <m.div variants={fadeUp}>
        <p className="section-label mb-3">Para não começar do zero</p>
        <h1 className="page-title text-ink">Modelos prontos</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Listas já montadas para você adaptar. Depois de criar, dá para mudar, apagar ou
          acrescentar o que quiser.
        </p>
      </m.div>

      <m.ul
        variants={fadeUp}
        className="mt-6 overflow-hidden rounded-[1.25rem] border border-hairline bg-surface"
      >
        {LIST_PRESETS.map((preset) => {
          const Icon = iconById(preset.icon);
          const counts = presetCounts(preset);
          const open = openId === preset.id;
          const creating = creatingId === preset.id;

          return (
            <li
              key={preset.id}
              style={accentStyle(preset.color)}
              className="border-b border-hairline last:border-b-0"
            >
              <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
                <span className="mini-cover grid size-10 shrink-0 place-items-center rounded-xl">
                  <Icon className="size-[19px]" strokeWidth={2} />
                </span>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`preset-${preset.id}`}
                  onClick={() => setOpenId(open ? null : preset.id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.95rem] font-medium text-ink">
                      {preset.name}
                    </span>
                    <span className="mt-1 block text-[0.7rem] text-ink-faint">
                      {listTypeById(preset.listType).label} · {counts.checks} itens em{' '}
                      {counts.sections} seções
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 text-ink-faint transition-transform motion-reduce:transition-none',
                      open && 'rotate-180',
                    )}
                  />
                </button>
                <button
                  type="button"
                  disabled={creatingId !== null}
                  onClick={() => use(preset)}
                  aria-label={`Usar o modelo ${preset.name}`}
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-hairline px-3 text-sm font-semibold text-ink transition-colors hover:border-ink/30 disabled:opacity-50"
                >
                  {creating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                  {creating ? 'Criando' : 'Usar'}
                </button>
              </div>

              {open ? (
                <ul
                  id={`preset-${preset.id}`}
                  className="border-t border-hairline bg-surface-raised/50 px-4 py-3 sm:px-5"
                >
                  {preset.lines.map((line) => (
                    <li key={line.content} className="flex min-h-8 items-center gap-2.5">
                      {line.kind === 'section' ? (
                        <span className="hand-title mt-1.5 text-[1.2rem] text-ink">
                          {line.content}
                        </span>
                      ) : (
                        <>
                          {line.kind === 'note' ? (
                            <StickyNote className="size-4 shrink-0 text-ink-faint" />
                          ) : (
                            <span className="size-4 shrink-0 rounded-[5px] border border-ink/25" />
                          )}
                          <span className="text-sm text-ink-soft">{line.content}</span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </m.ul>
    </m.div>
  );
}
