import type { ReactNode } from 'react';
import { useApp, useBoard } from '../app/StoreContext';
import {
  ERASER_SIZES,
  HIGHLIGHTER_COLORS,
  HIGHLIGHTER_WIDTHS,
  PEN_COLORS,
  PEN_WIDTHS,
} from '../features/board/toolPrefs';
import { t } from '../i18n';

// בר קטן לשינוי צבע ועובי מהיר, כשהחלונית הצידית סגורה והכלי הוא עט, מרקר או מחק.
// לא כל ההגדרות – רק מה שמשנים באמצע שיעור. לשאר – החלונית "כתיבה וציור".

const MAX_COLORS = 6;

export function QuickPenBar() {
  const tool = useBoard((s) => s.tool);
  const prefs = useBoard((s) => s.prefs);
  const updatePrefs = useBoard((s) => s.updatePrefs);
  const panelOpen = useApp((s) => s.openPanel !== null);
  if (panelOpen || (tool !== 'pen' && tool !== 'highlighter' && tool !== 'eraser')) return null;

  const swatch = (c: string, active: boolean, onClick: () => void) => (
    <button
      key={c}
      type="button"
      className="tb-swatch"
      style={{ background: c }}
      aria-pressed={active}
      aria-label={t('drawing.colorValue', { color: c })}
      onClick={onClick}
    />
  );
  const size = (n: number, dot: number, color: string, active: boolean, onClick: () => void) => (
    <button
      key={n}
      type="button"
      className="tb-quickpen-size"
      aria-pressed={active}
      aria-label={t('drawing.sizeValue', { n })}
      onClick={onClick}
    >
      <span style={{ width: dot, height: dot, background: color }} />
    </button>
  );

  let colors: ReactNode = null;
  let sizes: ReactNode;
  if (tool === 'pen') {
    const list = [...new Set([...PEN_COLORS.slice(0, MAX_COLORS), ...prefs.favorites])];
    colors = list.map((c) =>
      swatch(c, prefs.pen.color === c, () =>
        updatePrefs((p) => ({ ...p, pen: { ...p.pen, color: c } })),
      ),
    );
    sizes = PEN_WIDTHS.map((w) =>
      size(
        w,
        [8, 12, 17][PEN_WIDTHS.indexOf(w)] ?? 12,
        prefs.pen.color,
        prefs.pen.width === w,
        () => updatePrefs((p) => ({ ...p, pen: { ...p.pen, width: w } })),
      ),
    );
  } else if (tool === 'highlighter') {
    colors = HIGHLIGHTER_COLORS.map((c) =>
      swatch(c, prefs.highlighter.color === c, () =>
        updatePrefs((p) => ({ ...p, highlighter: { ...p.highlighter, color: c } })),
      ),
    );
    sizes = HIGHLIGHTER_WIDTHS.map((w, i) =>
      size(w, 10 + i * 4, prefs.highlighter.color, prefs.highlighter.width === w, () =>
        updatePrefs((p) => ({ ...p, highlighter: { ...p.highlighter, width: w } })),
      ),
    );
  } else {
    sizes = ERASER_SIZES.map((n, i) =>
      size(n, 9 + i * 5, 'transparent', prefs.eraser.size === n, () =>
        updatePrefs((p) => ({ ...p, eraser: { ...p.eraser, size: n } })),
      ),
    );
  }

  return (
    <div
      className="tb-quickpen"
      role="toolbar"
      aria-label={t('quickpen.label')}
      data-testid="quick-pen-bar"
      data-tool={tool}
    >
      {colors && (
        <div className="tb-quickpen-group" role="group" aria-label={t('drawing.color')}>
          {colors}
        </div>
      )}
      {colors && <span className="tb-pages-sep" aria-hidden="true" />}
      <div
        className="tb-quickpen-group"
        role="group"
        aria-label={t(tool === 'eraser' ? 'drawing.eraserSize' : 'drawing.width')}
      >
        {sizes}
      </div>
    </div>
  );
}
