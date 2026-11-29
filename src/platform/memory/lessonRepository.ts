import { newId } from '../../core/document/ids';
import type {
  FolderMeta,
  LessonMeta,
  LessonRecord,
  LessonRepository,
  StoredAsset,
  VersionMeta,
} from '../types';
import type { BoardDocument } from '../../core/document/types';
import { MAX_VERSIONS } from '../web/lessonRepository';

/**
 * אחסון בזיכרון בלבד – גיבוי כשהדפדפן חוסם אחסון מקומי (למשל מציג HTML בטלפון).
 * התוכנה עובדת רגיל, אבל שום דבר לא נשמר אחרי סגירה. המשתמש מקבל אזהרה בולטת,
 * ויכול לשמור לקובץ ‎.board.
 */
export function createMemoryLessonRepository(): LessonRepository {
  const lessons = new Map<string, LessonMeta>();
  const docs = new Map<string, { doc: BoardDocument; view: LessonRecord['view'] }>();
  const versions = new Map<number, VersionMeta & { doc: BoardDocument }>();
  const assets = new Map<string, StoredAsset>();
  const folders = new Map<string, FolderMeta>();
  const kv = new Map<string, unknown>();
  let nextVersion = 1;
  // העתקה עמוקה – כמו IndexedDB, מה ששמור לא משתנה כשהמסמך בזיכרון משתנה
  const copy = <T>(v: T): T => structuredClone(v);

  return {
    async list() {
      return [...lessons.values()].sort((a, b) => b.updatedAt - a.updatedAt).map(copy);
    },
    async load(id) {
      const meta = lessons.get(id);
      const row = docs.get(id);
      return meta && row ? copy({ meta, doc: row.doc, view: row.view }) : null;
    },
    async save(record) {
      lessons.set(record.meta.id, copy(record.meta));
      docs.set(record.meta.id, copy({ doc: record.doc, view: record.view }));
    },
    async rename(id, title) {
      const m = lessons.get(id);
      if (m) lessons.set(id, { ...m, title, updatedAt: Date.now() });
    },
    async duplicate(id, title) {
      const meta = lessons.get(id);
      const row = docs.get(id);
      if (!meta || !row) throw new Error('Lesson not found');
      const now = Date.now();
      const c: LessonMeta = { ...meta, id: newId('l'), title, createdAt: now, updatedAt: now };
      lessons.set(c.id, c);
      docs.set(c.id, copy(row));
      return copy(c);
    },
    async remove(id) {
      lessons.delete(id);
      docs.delete(id);
      for (const [k, v] of versions) if (v.lessonId === id) versions.delete(k);
    },
    async saveVersion(lessonId, doc, reason) {
      const id = nextVersion++;
      versions.set(id, {
        id,
        lessonId,
        savedAt: Date.now(),
        pageCount: doc.pages.length,
        reason,
        doc: copy(doc),
      });
      const mine = [...versions.values()].filter((v) => v.lessonId === lessonId);
      for (const v of mine.slice(0, Math.max(0, mine.length - MAX_VERSIONS))) versions.delete(v.id);
    },
    async listVersions(lessonId) {
      return [...versions.values()]
        .filter((v) => v.lessonId === lessonId)
        .reverse()
        .map((v): VersionMeta => ({
          id: v.id,
          lessonId: v.lessonId,
          savedAt: v.savedAt,
          pageCount: v.pageCount,
          reason: v.reason,
        }));
    },
    async loadVersion(versionId) {
      const v = versions.get(versionId);
      return v ? copy(v.doc) : null;
    },
    async putAsset(asset) {
      assets.set(asset.id, asset);
    },
    async getAsset(id) {
      return assets.get(id) ?? null;
    },
    async listFolders() {
      return [...folders.values()].map(copy);
    },
    async saveFolder(folder) {
      folders.set(folder.id, copy(folder));
    },
    async removeFolder(id) {
      const f = folders.get(id);
      if (!f) return;
      for (const [k, v] of folders)
        if (v.parentId === id) folders.set(k, { ...v, parentId: f.parentId });
      for (const [k, l] of lessons)
        if (l.folderId === id) lessons.set(k, { ...l, folderId: f.parentId });
      folders.delete(id);
    },
    async moveLesson(lessonId, folderId) {
      const l = lessons.get(lessonId);
      if (l) lessons.set(lessonId, { ...l, folderId });
    },
    async getValue(key) {
      return copy(kv.get(key));
    },
    async setValue(key, value) {
      kv.set(key, copy(value));
    },
  };
}

/** האם אפשר לשמור ב-IndexedDB (חסום בחלק ממציגי ה-HTML ובמצבי פרטיות מסוימים) */
export function canUseIndexedDB(timeoutMs = 2000): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => resolve(false), timeoutMs);
    try {
      const req = indexedDB.open('teachboard-probe');
      req.onsuccess = () => {
        req.result.close();
        done(true);
      };
      req.onerror = () => done(false);
      req.onblocked = () => done(true);
    } catch {
      done(false);
    }
  });
}
