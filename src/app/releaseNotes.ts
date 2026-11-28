import type { MessageKey } from '../i18n/he';

// פרטי הגרסאות (מהחדשה לישנה). הטקסטים עצמם ב-i18n.
export interface ReleaseNote {
  version: string;
  date: string;
  items: MessageKey[];
}

export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '0.9.3',
    date: '2026-11-28',
    items: ['notes.093.1', 'notes.093.2', 'notes.093.3', 'notes.093.4', 'notes.093.5'],
  },
  {
    version: '0.9.2',
    date: '2026-11-28',
    items: ['notes.092.1', 'notes.092.2', 'notes.092.3', 'notes.092.4', 'notes.092.5'],
  },
  {
    version: '0.9.1',
    date: '2026-11-26',
    items: ['notes.091.1', 'notes.091.2', 'notes.091.3'],
  },
  {
    version: '0.9.0',
    date: '2026-11-26',
    items: ['notes.090.1', 'notes.090.2', 'notes.090.3'],
  },
];
