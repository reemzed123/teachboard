import { useEffect, useRef, useState } from 'react';
import { RELEASE_NOTES } from '../app/releaseNotes';
import { t } from '../i18n';

/** חלון "מה חדש": פרטי הגרסאות בקצרה. */
export function ReleaseNotesDialog({ onClose }: { onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
  }, []);
  return (
    <dialog
      ref={ref}
      className="tb-dialog tb-notes-dialog"
      aria-labelledby="tb-notes-title"
      data-testid="release-notes"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id="tb-notes-title">{t('notes.title')}</h2>
      <div className="tb-notes-list">
        {RELEASE_NOTES.map((r) => (
          <section key={r.version} aria-label={t('app.version', { v: r.version })}>
            <h3>
              {t('app.version', { v: r.version })} <span className="tb-help">{r.date}</span>
            </h3>
            <ul>
              {r.items.map((k) => (
                <li key={k}>{t(k)}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="tb-dialog-actions">
        <button type="button" className="tb-btn tb-btn-primary" onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </dialog>
  );
}

/** כפתור "גרסה X" שפותח את פרטי הגרסאות */
export function VersionButton({ version, className }: { version: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={`tb-version-btn ${className ?? ''}`}
        data-action="release-notes"
        title={t('notes.open')}
        onClick={() => setOpen(true)}
      >
        {t('app.version', { v: version })}
      </button>
      {open && <ReleaseNotesDialog onClose={() => setOpen(false)} />}
    </>
  );
}
