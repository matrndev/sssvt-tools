import { isDate } from "../timetable/week";
import { getLessonKey } from "./lessons";

const STORAGE_KEY = "sssvt-tools:absence-sequences";
const CHANGE_EVENT = "sssvt-tools:absence-sequences";
const FILE_VERSION = 1;

// A group of lessons the student plans to miss
export type AbsenceSequence = {
  id: string;
  name: string;
  // Whether the projection counts it
  selected: boolean;
  // Made by getLessonKey
  lessons: string[];
};

type SequenceFile = {
  version: number;
  sequences: { name: string; selected: boolean; lessons: { date: string; period: number }[] }[];
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

// crypto.randomUUID isn't available over plain HTTP, like on a phone opening the dev server
const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function parseLessonKey(key: string) {
  const [date, period] = key.split(":");
  return { date, period: Number(period) };
}

const isLesson = (value: unknown): value is { date: string; period: number } =>
  isRecord(value) && typeof value.date === "string" && isDate(value.date) && Number.isInteger(value.period);

function parseStored(raw: string | null): AbsenceSequence[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is AbsenceSequence => isRecord(item) && typeof item.id === "string" && typeof item.name === "string"
      && typeof item.selected === "boolean" && Array.isArray(item.lessons)
      && item.lessons.every((key) => typeof key === "string" && isLesson(parseLessonKey(key))));
  } catch {
    return [];
  }
}

// useSyncExternalStore needs the same array until something changes
let cache: { raw: string | null; sequences: AbsenceSequence[] } = { raw: null, sequences: [] };

export function getSequences() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cache.raw) cache = { raw, sequences: parseStored(raw) };
  return cache.sequences;
}

const NO_SEQUENCES: AbsenceSequence[] = [];
export const getServerSequences = () => NO_SEQUENCES;

// `storage` only fires in other tabs
export function subscribeToSequences(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function save(sequences: AbsenceSequence[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sequences));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const createSequence = (name: string, lessons: string[], selected: boolean): AbsenceSequence =>
  ({ id: createId(), name, selected, lessons: [...new Set(lessons)].sort() });

export function addSequence(name: string, lessons: string[] = []) {
  const sequence = createSequence(name, lessons, true);
  save([...getSequences(), sequence]);
  return sequence.id;
}

export function updateSequence(id: string, changes: Partial<Omit<AbsenceSequence, "id">>) {
  save(getSequences().map((sequence) => sequence.id === id ? { ...sequence, ...changes } : sequence));
}

// Reads the current lessons itself, because dragging changes them faster than React renders
export function setSequenceLessons(id: string, keys: string[], isSelected: boolean) {
  const lessons = new Set(getSequences().find((sequence) => sequence.id === id)?.lessons);
  for (const key of keys) {
    if (isSelected) lessons.add(key);
    else lessons.delete(key);
  }
  updateSequence(id, { lessons: [...lessons].sort() });
}

export function deselectSequences() {
  save(getSequences().map((sequence) => ({ ...sequence, selected: false })));
}

export function deleteSequence(id: string) {
  save(getSequences().filter((sequence) => sequence.id !== id));
}

export function exportSequences() {
  const file: SequenceFile = {
    version: FILE_VERSION,
    sequences: getSequences().map(({ name, selected, lessons }) => ({ name, selected, lessons: lessons.map(parseLessonKey) })),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "Prefire Sequences.absprefire";
  link.click();
  URL.revokeObjectURL(url);
}

const isFileSequence = (value: unknown): value is SequenceFile["sequences"][number] =>
  isRecord(value) && typeof value.name === "string" && typeof value.selected === "boolean" && Array.isArray(value.lessons) && value.lessons.every(isLesson);

// Adds the sequences from an exported file to the current ones, all or none of them.
export function importSequences(text: string) {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("it isn't valid JSON");
  }
  if (!isRecord(file) || !Array.isArray(file.sequences) || !file.sequences.every(isFileSequence)) {
    throw new Error("it doesn't contain exported Prefire Sequences");
  }
  if (file.version !== FILE_VERSION) throw new Error("it was exported by a different version");

  const current = getSequences();
  const getContent = ({ name, lessons }: Pick<AbsenceSequence, "name" | "lessons">) => JSON.stringify([name, lessons]);
  const existing = new Set(current.map(getContent));
  const imported = file.sequences
    .map(({ name, selected, lessons }) => createSequence(name, lessons.map(getLessonKey), selected))
    // Importing the same file twice shouldn't double everything
    .filter((sequence) => !existing.has(getContent(sequence)));
  save([...current, ...imported]);
}
