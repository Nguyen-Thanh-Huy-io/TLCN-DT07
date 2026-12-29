'use client';

import { useRef, useState } from 'react';
import { MindmapShortcutKey } from '../constants/mindmap.constants';

export function MindmapNodeTitleEditor({
  title,
  onSave,
  onClose,
}: {
  title: string;
  onSave: (title: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(title);
  const finished = useRef(false);

  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    const next = draft.trim();
    if (save && next && next !== title) onSave(next);
    onClose();
  };

  return (
    <div className="nodrag nopan nowheel absolute top-0 left-0 z-40 w-max min-w-32 max-w-[min(24rem,70vw)]"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <div aria-hidden="true" className="invisible whitespace-pre-wrap wrap-anywhere px-2 py-1 text-xs font-bold leading-snug">
        {draft || '\u00a0'}
      </div>
      <textarea
        autoFocus
        rows={1}
        aria-label="Tên nút sơ đồ"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === MindmapShortcutKey.ENTER || event.key === MindmapShortcutKey.ESCAPE) {
            event.preventDefault();
            finish(event.key === MindmapShortcutKey.ENTER);
          }
        }}
        className="absolute inset-0 h-full w-full resize-none rounded bg-white px-2 py-1 text-xs font-bold leading-snug text-slate-900 outline-none ring-1 ring-blue-400"
      />
    </div>
  );
}
