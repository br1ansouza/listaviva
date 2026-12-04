import { Clock, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { ConnectionState } from '@/components/ConnectionState';
import { AppHeaderActions } from '@/components/layout/AppShell';
import { remainingLabel } from '@/lib/expiry';
import type { ListColor, ListIconId } from '@/lib/list-catalog';
import { useColdStartHint } from '@/lib/use-cold-start';
import { ExpiredList } from './ExpiredList';
import { ListSheet } from './ListSheet';
import { report } from './report';
import { ShareDialog } from './ShareDialog';
import { useListChannel } from './useListChannel';
import { useListStore } from './useListStore';
import { ListUnavailable, WaitingForList } from './WaitingForList';

export function ListPage() {
  const { id } = useParams();
  const list = useListStore((state) => state.list);
  const status = useListStore((state) => state.status);
  const loadById = useListStore((state) => state.loadById);
  const reset = useListStore((state) => state.reset);
  const addItem = useListStore((state) => state.addItem);
  const toggleItem = useListStore((state) => state.toggleItem);
  const renameItem = useListStore((state) => state.renameItem);
  const updateList = useListStore((state) => state.updateList);
  const [shareOpen, setShareOpen] = useState(false);
  const connection = useListChannel(list?.id ?? null, null);
  const waiting = status === 'loading' || status === 'idle';
  const coldStart = useColdStartHint(waiting || connection !== 'live');

  useEffect(() => {
    if (id) loadById(id);
    return reset;
  }, [id, loadById, reset]);

  if (waiting) return <WaitingForList coldStart={coldStart} />;

  if (status === 'expired') return <ExpiredList isCreator />;

  if (!list) {
    return (
      <ListUnavailable title="Lista indisponível">
        Ela pode ter sido apagada, ou este dispositivo não tem acesso a ela.
      </ListUnavailable>
    );
  }

  const expiry = remainingLabel(list.expires_at);

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1 sm:block sm:pt-4">
      <ListSheet
        list={list}
        editable
        customizable={list.is_creator}
        coverActions={
          list.is_creator ? (
            <>
              {expiry ? (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <Clock className="size-3" />
                  {expiry.replace('expira em ', '')}
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label={list.share_token ? 'Compartilhar de novo' : 'Compartilhar'}
                aria-haspopup="dialog"
                className="cover-control -my-2 -mr-1.5 grid size-9 place-items-center rounded-full transition-colors"
              >
                <Share2 className="size-4" />
              </button>
            </>
          ) : null
        }
        onAddItem={(content, kind) => report(addItem(content, kind))}
        onToggleItem={(itemId, done) => report(toggleItem(itemId, done))}
        onRenameItem={(itemId, content) => report(renameItem(itemId, content))}
        onRenameList={(title) => report(updateList({ title }))}
        onChangeIcon={(icon: ListIconId) => report(updateList({ icon }))}
        onChangeColor={(color: ListColor) => report(updateList({ color }))}
      />

      {list.is_creator && (
        <AppHeaderActions>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label={list.share_token ? 'Compartilhar de novo' : 'Compartilhar'}
            title={list.share_token ? 'Compartilhar de novo' : 'Compartilhar'}
            aria-haspopup="dialog"
            className="grid size-10 shrink-0 place-items-center rounded-full text-primary transition-colors hover:bg-primary/10"
          >
            <Share2 className="size-[18px]" />
          </button>

          {expiry && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-faint">
              <Clock className="size-3.5" />
              {expiry}
            </span>
          )}
        </AppHeaderActions>
      )}

      <ConnectionState status={connection} coldStart={coldStart} />

      <ShareDialog
        listId={list.id}
        open={shareOpen}
        onOpenChange={setShareOpen}
        onShared={(share) => useListStore.setState({ list: { ...list, ...share } })}
      />
    </div>
  );
}
