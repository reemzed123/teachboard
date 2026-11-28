import { ChevronLeft, ChevronRight, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useBoard, useRuntime } from '../app/StoreContext';
import { MAX_PAGE_NAME } from '../core/document/types';
import { t } from '../i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { IconButton } from './IconButton';

// סרגל העמודים בתחתית הלוח: מעבר בין עמודים והוספה.
// גרירת עמוד משנה את הסדר; לחצן ימני (או לחיצה ארוכה) פותח תפריט: שינוי שם, שכפול, מחיקה.
// לחיצה כפולה – שינוי שם. בכיוון ימין-לשמאל: "הבא" הוא שמאלה.

const DRAG_START_PX = 6;

interface Menu {
  pageId: string;
  x: number;
  y: number;
}

export function PageStrip() {
  const rt = useRuntime();
  const pages = useBoard((s) => s.doc.pages);
  const pageId = useBoard((s) => s.pageId);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; target: number } | null>(null);
  const dragRef = useRef<{ id: string; x: number; y: number; active: boolean } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const index = pages.findIndex((p) => p.id === pageId);
  const board = () => rt.board.getState();
  const numberOf = (id: string) => pages.findIndex((p) => p.id === id) + 1;

  /** לאיזה מקום ברשימה נגרר העמוד (לפי מרכזי הלשוניות) */
  const targetIndex = (clientX: number) => {
    const tabs = [...(listRef.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])];
    const rtl = getComputedStyle(listRef.current ?? document.body).direction === 'rtl';
    let i = 0;
    for (const tab of tabs) {
      const r = tab.getBoundingClientRect();
      const mid = r.left + r.width / 2;
      if (rtl ? clientX < mid : clientX > mid) i++;
    }
    return i;
  };

  const onPointerDown = (e: ReactPointerEvent, id: string) => {
    if (e.button !== 0 || renaming) return;
    dragRef.current = { id, x: e.clientX, y: e.clientY, active: false };
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_START_PX) return;
    d.active = true;
    setDrag({ id: d.id, target: targetIndex(e.clientX) });
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (!d.active) {
      board().goToPage(d.id);
      return;
    }
    setDrag(null);
    const from = pages.findIndex((p) => p.id === d.id);
    let to = targetIndex(e.clientX);
    if (to > from) to--; // אחרי הוצאת העמוד ממקומו
    if (to !== from) board().movePage(d.id, to);
  };
  const onPointerCancel = () => {
    dragRef.current = null;
    setDrag(null);
  };

  return (
    <div className="tb-pages" role="toolbar" aria-label={t('pages.label')}>
      <IconButton
        icon={ChevronRight}
        label={t('pages.prev')}
        tooltipSide="above"
        disabled={index <= 0}
        onClick={() => board().goToPage(pages[index - 1]!.id)}
        data-action="page.prev"
      />
      <div
        ref={listRef}
        className="tb-page-list"
        role="tablist"
        aria-label={t('pages.list')}
        data-dragging={drag ? 'true' : undefined}
      >
        {pages.map((p, i) => {
          const label = p.name
            ? t('pages.pageNamed', { n: i + 1, name: p.name })
            : t('pages.page', { n: i + 1 });
          const dropBefore = drag && drag.id !== p.id && drag.target === i;
          const dropAfter = drag && drag.target === pages.length && i === pages.length - 1;
          return renaming === p.id ? (
            <RenameInput
              key={p.id}
              initial={p.name ?? ''}
              label={t('pages.renameField', { n: i + 1 })}
              onDone={(name) => {
                if (name !== null) board().renamePage(p.id, name);
                setRenaming(null);
              }}
            />
          ) : (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === pageId}
              className="tb-page-btn"
              aria-label={label}
              title={`${label}\n${t('pages.hint')}`}
              data-page-id={p.id}
              data-drop={dropBefore ? 'before' : dropAfter ? 'after' : undefined}
              data-dragged={drag?.id === p.id ? 'true' : undefined}
              onPointerDown={(e) => onPointerDown(e, p.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onClick={(e) => {
                // מקלדת (Enter/רווח) – מעבר לעמוד; לחיצת עכבר/עט מטופלת ב-pointerup
                if (e.detail === 0) board().goToPage(p.id);
              }}
              onDoubleClick={() => setRenaming(p.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                onPointerCancel();
                const r = e.currentTarget.getBoundingClientRect();
                const keyboard = e.clientX === 0 && e.clientY === 0;
                setMenu({
                  pageId: p.id,
                  x: keyboard ? r.left + r.width / 2 : e.clientX,
                  y: keyboard ? r.top : e.clientY,
                });
              }}
            >
              <span className="tb-page-num">{i + 1}</span>
              {p.name && <span className="tb-page-name">{p.name}</span>}
            </button>
          );
        })}
      </div>
      <IconButton
        icon={ChevronLeft}
        label={t('pages.next')}
        tooltipSide="above"
        disabled={index >= pages.length - 1}
        onClick={() => board().goToPage(pages[index + 1]!.id)}
        data-action="page.next"
      />
      <span className="tb-pages-sep" aria-hidden="true" />
      <IconButton
        icon={Plus}
        label={t('pages.add')}
        tooltipSide="above"
        onClick={() => board().addPage()}
        data-action="page.add"
      />
      {menu && (
        <PageMenu
          menu={menu}
          canDelete={pages.length > 1}
          onClose={() => setMenu(null)}
          onRename={() => setRenaming(menu.pageId)}
          onDuplicate={() => board().duplicatePage(menu.pageId)}
          onDelete={() => setConfirmDelete(menu.pageId)}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          title={t('pages.delete.title', { n: numberOf(confirmDelete) })}
          message={t('pages.delete.message')}
          confirmLabel={t('pages.delete.confirm')}
          cancelLabel={t('common.cancel')}
          danger
          onConfirm={() => {
            board().deletePage(confirmDelete);
            setConfirmDelete(null);
          }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function RenameInput({
  initial,
  label,
  onDone,
}: {
  initial: string;
  label: string;
  onDone(name: string | null): void;
}) {
  const [value, setValue] = useState(initial);
  const done = useRef(false);
  const finish = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(name);
  };
  return (
    <input
      className="tb-page-rename"
      aria-label={label}
      placeholder={t('pages.namePlaceholder')}
      value={value}
      maxLength={MAX_PAGE_NAME}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(value);
        if (e.key === 'Escape') finish(null);
      }}
    />
  );
}

function PageMenu({
  menu,
  canDelete,
  onClose,
  onRename,
  onDuplicate,
  onDelete,
}: {
  menu: Menu;
  canDelete: boolean;
  onClose(): void;
  onRename(): void;
  onDuplicate(): void;
  onDelete(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown, true);
    };
  }, [onClose]);
  const item = (
    icon: typeof Copy,
    label: string,
    action: string,
    run: () => void,
    disabled = false,
  ) => {
    const Icon = icon;
    return (
      <button
        type="button"
        role="menuitem"
        className={`tb-page-menu-item${action === 'page.delete' ? ' tb-danger' : ''}`}
        disabled={disabled}
        data-action={action}
        onClick={() => {
          onClose();
          run();
        }}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </button>
    );
  };
  return createPortal(
    <div
      ref={ref}
      className="tb-page-menu"
      role="menu"
      aria-label={t('pages.menu')}
      style={{
        left: Math.min(Math.max(8, menu.x), window.innerWidth - 200),
        top: Math.max(8, menu.y - 8),
      }}
    >
      {item(Pencil, t('pages.rename'), 'page.rename', onRename)}
      {item(Copy, t('pages.duplicate'), 'page.duplicate', onDuplicate)}
      {item(Trash2, t('pages.delete'), 'page.delete', onDelete, !canDelete)}
    </div>,
    document.body,
  );
}
