import { Check, Loader2, Pencil } from 'lucide-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';

import { BackButton } from '@/components/layout/AppShell';
import { spring, transition } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { HandStrike } from './HandStrike';

const WAKING_PAGES = [
  [
    'Bater na porta do servidor',
    'Esperar ele achar o chinelo',
    'Passar um café bem forte',
    'Abrir o caderno',
  ],
  ['Acender a luz da sala', 'Achar a caneta que sumiu', 'Virar a página', 'Chamar a sua lista'],
  [
    'Espreguiçar os cabos',
    'Tirar a poeira da capa',
    'Apontar o lápis',
    'Conferir se está tudo aqui',
  ],
];

const BEAT_MS = 1_150;
const WRITING_SECONDS = 0.95;
const ROWS_PER_PAGE = 4;
const BEATS_PER_PAGE = ROWS_PER_PAGE * 2 + 2;
const TEXT_HIDDEN = 'inset(-10% 100% -10% 0%)';
const TEXT_WRITTEN = 'inset(-10% -4% -10% 0%)';

const WAKING_CAPTIONS = [
  { after: 0, text: 'O servidor dorme quando ninguém usa. Ele já está levantando.' },
  { after: 14, text: 'Falta pouco. A primeira visita do dia leva até um minuto.' },
  { after: 45, text: 'Hoje ele acordou devagar, mas está vindo.' },
];

function WakingServer() {
  const still = useReducedMotion();
  const [beat, setBeat] = useState(0);
  const pageIndex = Math.floor(beat / BEATS_PER_PAGE) % WAKING_PAGES.length;
  const pageBeat = beat % BEATS_PER_PAGE;
  const page = WAKING_PAGES[pageIndex] ?? [];
  const seconds = (beat * BEAT_MS) / 1_000;
  const caption = WAKING_CAPTIONS.findLast((entry) => seconds >= entry.after)?.text;

  useEffect(() => {
    const timer = setInterval(() => setBeat((current) => current + 1), BEAT_MS);

    return () => clearInterval(timer);
  }, []);

  return (
    <div role="status" className="mx-auto flex w-full max-w-[19rem] flex-col items-center pt-10">
      <div aria-hidden className="demo-sheet w-full rotate-[-1.5deg] px-4 pt-4 pb-1">
        <p className="hand-title px-1 pb-2 text-[1.7rem] text-ink">Antes de abrir</p>

        <AnimatePresence mode="wait" initial={false}>
          <m.ul
            key={pageIndex}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition.base}
            className="list-rules"
          >
            {page.map((line, row) => {
              const writing = !still && pageBeat === row * 2;
              const written = still || pageBeat >= row * 2;
              const done = !still && pageBeat > row * 2 + 1;

              return (
                <li
                  key={line}
                  className="flex items-center gap-3 px-1"
                  style={{ height: 'var(--rule-height)' }}
                >
                  <span
                    className={cn(
                      'grid size-[22px] shrink-0 place-items-center rounded-md border transition-colors',
                      done ? 'border-brand bg-brand' : 'border-ink/25',
                    )}
                  >
                    <m.span
                      initial={false}
                      animate={{ opacity: done ? 1 : 0, scale: done ? 1 : 0.6 }}
                      transition={spring.snappy}
                    >
                      <Check className="size-3.5 text-primary-foreground" strokeWidth={3.5} />
                    </m.span>
                  </span>

                  <span className="relative inline-block min-w-0">
                    <m.span
                      initial={false}
                      animate={{ clipPath: written ? TEXT_WRITTEN : TEXT_HIDDEN }}
                      transition={{ duration: writing ? WRITING_SECONDS : 0, ease: 'linear' }}
                      className={cn(
                        'hand-title relative block whitespace-nowrap text-[1.3rem] transition-colors',
                        done ? 'text-ink-faint' : 'text-ink',
                      )}
                    >
                      {line}
                      <HandStrike active={done} />
                    </m.span>

                    <m.span
                      initial={false}
                      animate={{
                        left: written ? '100%' : '0%',
                        opacity: writing ? 1 : 0,
                        rotate: writing ? [0, -9, 4, -7, 3, 0] : 0,
                      }}
                      transition={{
                        left: { duration: writing ? WRITING_SECONDS : 0, ease: 'linear' },
                        opacity: { duration: 0.12 },
                        rotate: { duration: WRITING_SECONDS, ease: 'linear' },
                      }}
                      className="-translate-y-[78%] pointer-events-none absolute top-1/2 origin-bottom-left text-ink-soft"
                    >
                      <Pencil className="size-4" strokeWidth={2} />
                    </m.span>
                  </span>
                </li>
              );
            })}
          </m.ul>
        </AnimatePresence>
      </div>

      <p className="mt-9 text-sm font-medium text-ink">Acordando o servidor</p>
      <p className="mt-1.5 min-h-10 max-w-[17rem] text-center text-xs leading-5 text-ink-faint">
        {caption}
      </p>
    </div>
  );
}

export function WaitingForList({ coldStart }: { coldStart: boolean }) {
  return (
    <div className="flex flex-col">
      <BackButton className="-ml-1.5 text-ink-soft sm:hidden" />

      {coldStart ? (
        <WakingServer />
      ) : (
        <div className="grid place-items-center pt-24 text-ink-faint max-sm:pt-14">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
    </div>
  );
}

export function ListUnavailable({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="pt-20 text-center max-sm:pt-1">
      <BackButton className="-ml-1.5 mb-8 text-ink-soft sm:hidden" />
      <h1 className="hand-title text-4xl text-ink">{title}</h1>
      <p className="mx-auto mt-3 max-w-xs text-sm text-ink-soft">{children}</p>
    </section>
  );
}
