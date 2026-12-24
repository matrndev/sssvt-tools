"use client";

import { useRef, useState, type Ref } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faFileExport, faFileImport, faPen, faPlus, faTrash, faWandMagicSparkles, faXmark, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import type { RoomInfo } from "@/lib/timetable";
import { formatDateRange } from "../timetable/week";
import type { SchoolCalendar } from "./calendar";
import type { Lesson, LoadWeek } from "./lessons";
import RecommendedPrefire from "./recommended-prefire";
import { scrollToOpened } from "./scroll";
import SequenceEditor from "./sequence-editor";
import { addSequence, deleteSequence, exportSequences, importSequences, updateSequence, type AbsenceSequence } from "./sequences";

const buttonClass =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-slate-300 transition-colors hover:bg-slate-800/60 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400 disabled:pointer-events-none disabled:opacity-40";

function IconButton({ icon, label, onClick }: { icon: IconDefinition; label: string; onClick: () => void }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick}
      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-400 sm:size-8">
      <FontAwesomeIcon icon={icon} aria-hidden="true" className="size-3.5" />
    </button>
  );
}

function describeLessons(lessons: string[]) {
  if (lessons.length === 0) return "No lessons";
  const dates = lessons.map((key) => key.split(":")[0]).sort();
  return `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"} · ${formatDateRange(dates[0], dates[dates.length - 1])}`;
}

const menuItemClass =
  "group/item flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-md px-3 text-left text-sm whitespace-nowrap text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-default disabled:text-slate-600 disabled:hover:bg-transparent";

const menuIconClass = "size-3.5 text-slate-400 group-disabled/item:text-slate-600";

function NewMenu({ onCustom, onRecommended }: { onCustom: () => void; onRecommended: (() => void) | null }) {
  const details = useRef<HTMLDetailsElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  // The button is often at the very bottom of the page
  const [opensUp, setOpensUp] = useState(false);

  function choose(action: () => void) {
    if (details.current) details.current.open = false;
    action();
  }

  return (
    <details ref={details} className="group relative"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpensUp(event.currentTarget.getBoundingClientRect().bottom + menu.current!.offsetHeight + 16 > window.innerHeight);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !details.current?.open) return;
        details.current.open = false;
        details.current.querySelector("summary")?.focus();
      }}>
      <summary className={`${buttonClass} list-none select-none group-open:bg-slate-800/60 group-open:text-white [&::-webkit-details-marker]:hidden`}>
        <FontAwesomeIcon icon={faPlus} aria-hidden="true" className="size-3.5 text-slate-400" />New…
      </summary>
      {/* Focusable, so that clicking between the items doesn't close it */}
      <div ref={menu} tabIndex={-1} className={`absolute right-0 z-50 rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl shadow-black/30 outline-none group-open:animate-fade-in ${opensUp ? "bottom-[calc(100%+0.25rem)]" : "top-[calc(100%+0.25rem)]"}`}>
        <button type="button" onClick={() => choose(onCustom)} className={menuItemClass}>
          <FontAwesomeIcon icon={faPen} aria-hidden="true" className={menuIconClass} />Custom Prefire
        </button>
        <button type="button" disabled={!onRecommended} onClick={() => { if (onRecommended) choose(onRecommended); }} className={menuItemClass}>
          <FontAwesomeIcon icon={faWandMagicSparkles} aria-hidden="true" className={menuIconClass} />Recommended Prefire
        </button>
      </div>
    </details>
  );
}

export default function SequenceList({ sequences, editedId, onEdit, calendar, today, lastDate, loadWeek, roomInfo, lessons, isPlanned, ref }: {
  sequences: AbsenceSequence[];
  editedId: string | null;
  onEdit: (id: string | null) => void;
  calendar: SchoolCalendar;
  today: string;
  lastDate: string;
  loadWeek: LoadWeek;
  roomInfo: RoomInfo;
  // In the projected dates, null until they load
  lessons: Lesson[] | null;
  isPlanned: (lesson: Lesson) => boolean;
  ref: Ref<HTMLElement>;
}) {
  const [isRecommending, setIsRecommending] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function importFile(file: File) {
    try {
      importSequences(await file.text());
      setImportError(null);
    } catch (error) {
      setImportError(`Could not import ${file.name}: ${error instanceof Error ? error.message : "unknown error"}.`);
    }
  }

  return (
    <section ref={ref} aria-labelledby="sequences-heading" className="mt-6 scroll-mt-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="sequences-heading" className="font-medium text-slate-200">Prefire Sequences</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => fileInput.current?.click()} className={buttonClass}>
            <FontAwesomeIcon icon={faFileImport} aria-hidden="true" className="size-3.5 text-slate-400" />Import
          </button>
          <input ref={fileInput} type="file" accept=".absprefire" hidden onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) importFile(file);
            // Lets the same file be chosen again
            event.target.value = "";
          }} />
          <button type="button" disabled={sequences.length === 0} onClick={exportSequences} className={buttonClass}>
            <FontAwesomeIcon icon={faFileExport} aria-hidden="true" className="size-3.5 text-slate-400" />Export
          </button>
          <NewMenu
            onCustom={() => {
              setIsRecommending(false);
              onEdit(addSequence(`Prefire Sequence ${sequences.length + 1}`));
            }}
            onRecommended={lessons && (() => {
              setIsRecommending(true);
              onEdit(null);
            })} />
        </div>
      </div>
      {importError && <p role="alert" className="mt-1 text-sm wrap-anywhere text-red-300">{importError}</p>}
      {isRecommending && lessons && (
        <div ref={scrollToOpened} className="mt-1 mb-3 scroll-my-4 rounded-lg border border-slate-800 bg-slate-900/30 p-3 sm:p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-medium text-slate-200">Recommended Prefire</h3>
            <IconButton icon={faXmark} label="Close recommendations" onClick={() => setIsRecommending(false)} />
          </div>
          <RecommendedPrefire lessons={lessons} isPlanned={isPlanned} today={today} onCreate={(name, keys) => {
            addSequence(name, keys);
            setIsRecommending(false);
          }} />
        </div>
      )}
      {sequences.length > 0 && (
        <ul className="mt-1 overflow-hidden rounded-lg border border-slate-800 bg-slate-900/30">
          {sequences.map((sequence) => {
            const { id, name, selected, lessons: missed } = sequence;
            const isEdited = id === editedId;
            return (
              <li key={id} className="border-t border-slate-800 first:border-t-0">
                <div className="flex items-center gap-1 pr-2">
                  <label className="relative flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-slate-800/40 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-blue-400">
                    <input type="checkbox" checked={selected} onChange={(event) => updateSequence(id, { selected: event.target.checked })}
                      className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
                    <span aria-hidden="true" className="flex size-4 shrink-0 items-center justify-center rounded border border-slate-600 bg-slate-950 text-slate-950 peer-checked:border-blue-400 peer-checked:bg-blue-400">
                      {selected && <FontAwesomeIcon icon={faCheck} className="text-xs" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block wrap-anywhere text-slate-200">{name || "Unnamed"}</span>
                      <span className="block text-xs text-slate-400">{describeLessons(missed)}</span>
                    </span>
                  </label>
                  {isEdited ? (
                    <button type="button" onClick={() => onEdit(null)}
                      className="mr-1 inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-blue-400/20 px-3 text-sm text-blue-200 transition-colors hover:bg-blue-400/30 focus-visible:outline-2 focus-visible:outline-blue-400 sm:min-h-8">
                      <FontAwesomeIcon icon={faCheck} aria-hidden="true" className="size-3" />Done
                    </button>
                  ) : <IconButton icon={faPen} label={`Edit ${name}`} onClick={() => onEdit(id)} />}
                  <IconButton icon={faTrash} label={`Delete ${name}`} onClick={() => {
                    if (missed.length > 0 && !window.confirm(`Delete ${name || "this Prefire Sequence"}?`)) return;
                    if (isEdited) onEdit(null);
                    deleteSequence(id);
                  }} />
                </div>
                {isEdited && <SequenceEditor sequence={sequence} calendar={calendar} today={today} lastDate={lastDate} loadWeek={loadWeek} roomInfo={roomInfo} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
