import { z } from "zod";
import { blankDraft, isBlank, lineDraftSchema, MAX_LINES, nextLineId, type LineDraft } from "./draft";

const STORAGE_KEY = "tokentrim.workload.v1";
const savedSchema = z.array(lineDraftSchema).min(1).max(MAX_LINES);

/** What the server renders, and what a first-time visitor sees. */
const INITIAL: LineDraft[] = [blankDraft("line-1")];

let current: LineDraft[] | undefined;
const listeners = new Set<() => void>();

export function parseSaved(raw: string | null): LineDraft[] {
  if (!raw) return INITIAL;
  try {
    const saved = savedSchema.safeParse(JSON.parse(raw));
    return saved.success ? saved.data : INITIAL;
  } catch {
    return INITIAL;
  }
}

function read(): LineDraft[] {
  try {
    return parseSaved(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return INITIAL; // storage blocked (private mode, strict cookie settings)
  }
}

function write(next: LineDraft[]) {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // The form still works for this visit; it just won't survive a reload.
  }
  listeners.forEach((notify) => notify());
}

/** Form state, kept in localStorage. Shaped for useSyncExternalStore. */
export const workloadStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: () => (current ??= read()),
  getServerSnapshot: () => INITIAL,

  update(id: string, patch: Partial<LineDraft>) {
    write(workloadStore.getSnapshot().map((d) => (d.id === id ? { ...d, ...patch } : d)));
  },

  /** Adds an empty line and returns its id. */
  add(): string {
    const drafts = workloadStore.getSnapshot();
    const id = nextLineId(drafts);
    write([...drafts, blankDraft(id)]);
    return id;
  },

  remove(id: string) {
    const rest = workloadStore.getSnapshot().filter((d) => d.id !== id);
    write(rest.length > 0 ? rest : INITIAL);
  },

  /** Adds ready-made lines after whatever the user has already typed. */
  append(lines: LineDraft[]) {
    let drafts = workloadStore.getSnapshot().filter((d) => !isBlank(d));
    for (const line of lines) drafts = [...drafts, { ...line, id: nextLineId(drafts) }];
    write(drafts.slice(0, MAX_LINES));
  },
};
