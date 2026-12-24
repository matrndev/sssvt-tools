"use client";

import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { formatDay } from "../timetable/week";
import { getLessonKey, type Lesson } from "./lessons";
import { recommendDays } from "./recommendations";
import { AbsenceShare } from "./subject-table";

const MAX_DAYS = 14;

export default function RecommendedPrefire({ lessons, isPlanned, today, onCreate }: {
  lessons: Lesson[];
  isPlanned: (lesson: Lesson) => boolean;
  today: string;
  onCreate: (name: string, lessons: string[]) => void;
}) {
  // Kept as text, because the field is empty while a new number is being typed
  const [days, setDays] = useState("1");
  const length = Number(days);
  const isValid = Number.isInteger(length) && length >= 1 && length <= MAX_DAYS;
  const recommendations = useMemo(() => isValid ? recommendDays(lessons, isPlanned, today, length) : [], [lessons, isPlanned, today, length, isValid]);

  return (
    <>
      <label className="flex items-center gap-3 text-sm text-slate-400">
        Days to miss
        <input type="number" inputMode="numeric" min={1} max={MAX_DAYS} required value={days} onChange={(event) => setDays(event.target.value)}
          className="h-9 w-20 rounded-md border border-slate-700 px-3 text-slate-200 tabular-nums scheme-dark transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-blue-400" />
      </label>
      {recommendations.length === 0 ? (
        <p role="status" className="py-6 text-center text-sm text-slate-400">
          {!isValid ? `Choose 1 to ${MAX_DAYS} days.` : length === 1 ? "No school days left in these dates." : `No ${length} school days in a row left in these dates.`}
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          {recommendations.map(({ dates, lessons, subjects }) => {
            const name = dates.length === 1 ? formatDay(dates[0]) : `${formatDay(dates[0])} – ${formatDay(dates[dates.length - 1])}`;
            return (
              <li key={name} className="flex flex-col rounded-lg bg-slate-800/40 p-4 text-sm">
                <p className="font-medium text-slate-200">{name}</p>
                <p className="text-xs text-slate-400">{lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}</p>
                <ul className="mt-3 flex-1 space-y-1">
                  {subjects.map(({ id, abbrev, name, share, shareBefore }) => (
                    <li key={id} className="flex justify-between gap-2">
                      <span title={name} className="text-slate-400">{abbrev}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <AbsenceShare share={shareBefore} /><span aria-hidden="true" className="text-slate-500">→</span><span className="sr-only">to</span><AbsenceShare share={share} />
                      </span>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => onCreate(name, lessons.map(getLessonKey))}
                  className="mt-3 inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400">
                  <FontAwesomeIcon icon={faPlus} aria-hidden="true" className="size-3 text-slate-400" />Create Prefire Sequence
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
