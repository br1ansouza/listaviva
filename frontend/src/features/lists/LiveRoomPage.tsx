import { useEffect } from 'react';
import { useParams } from 'react-router';

import { ConnectionState } from '@/components/ConnectionState';
import { useColdStartHint } from '@/lib/use-cold-start';
import { forgetVisitedList, rememberVisitedList } from '@/lib/visited-lists';
import { ExpiredList } from './ExpiredList';
import { ListSheet } from './ListSheet';
import { report } from './report';
import { useListChannel } from './useListChannel';
import { useListStore } from './useListStore';
import { ListUnavailable, WaitingForList } from './WaitingForList';

export function LiveRoomPage() {
  const { token } = useParams();
  const list = useListStore((state) => state.list);
  const status = useListStore((state) => state.status);
  const loadByToken = useListStore((state) => state.loadByToken);
  const reset = useListStore((state) => state.reset);
  const addItem = useListStore((state) => state.addItem);
  const toggleItem = useListStore((state) => state.toggleItem);
  const renameItem = useListStore((state) => state.renameItem);
  const updateList = useListStore((state) => state.updateList);

  const connection = useListChannel(list?.id ?? null, token ?? null);
  const waiting = status === 'loading' || status === 'idle';
  const coldStart = useColdStartHint(waiting || connection !== 'live');

  useEffect(() => {
    if (token) loadByToken(token);
    return reset;
  }, [token, loadByToken, reset]);

  useEffect(() => {
    if (!token) return;
    if (list && status === 'ready') rememberVisitedList(list, token);
    if (status === 'expired' || status === 'missing') forgetVisitedList(token);
  }, [token, list, status]);

  if (waiting) return <WaitingForList coldStart={coldStart} />;

  if (status === 'expired') return <ExpiredList />;

  if (!list) {
    return (
      <ListUnavailable title="Link inválido">
        Esse link não existe mais. Peça outro para quem criou a lista.
      </ListUnavailable>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-1 sm:block sm:pt-4">
      <ListSheet
        list={list}
        editable
        customizable={list.is_creator}
        onAddItem={(content, kind) => report(addItem(content, kind))}
        onToggleItem={(itemId, done) => report(toggleItem(itemId, done))}
        onRenameItem={(itemId, content) => report(renameItem(itemId, content))}
        onRenameList={(title) => report(updateList({ title }))}
        onChangeIcon={(icon) => report(updateList({ icon }))}
        onChangeColor={(color) => report(updateList({ color }))}
      />

      <div className="shrink-0">
        <ConnectionState status={connection} coldStart={coldStart} />
      </div>
    </div>
  );
}
