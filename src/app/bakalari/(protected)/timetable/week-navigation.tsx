"use client";

import { useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDays, faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { addDays, getMonday, isDate } from "./week";

// As wide as the timetable's day column, so the left arrow lines up with it
const arrowClass =
  "flex w-12 shrink-0 cursor-pointer items-center justify-center border-slate-500 text-slate-300 transition-colors enabled:hover:bg-slate-500/20 enabled:hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-default disabled:text-slate-600 sm:w-14";

// `onChange` can get dates outside of `min` and `max`, because only a part of their week may be allowed.
export default function WeekNavigation({ date, today, min, max, range, onChange }: {
  date: string;
  today: string;
  min: string;
  max: string;
  range: string;
  onChange: (date: string) => void;
}) {
  const dateInput = useRef<HTMLInputElement>(null);
  const week = getMonday(date);

  return (
    <div className="flex min-h-14 border-b border-slate-500 bg-slate-500/30">
      <button type="button" aria-label="Previous week" title="Previous week" disabled={week <= getMonday(min)}
        onClick={() => onChange(addDays(week, -7))} className={`border-r ${arrowClass}`}>
        <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" className="size-3.5" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center py-1.5 text-center">
        <div className="relative">
          {/* Only here for its date picker, which opens next to it */}
          <input ref={dateInput} type="date" tabIndex={-1} aria-hidden="true" min={min} max={max} value={date}
            onChange={(event) => { if (isDate(event.target.value)) onChange(event.target.value); }}
            className="pointer-events-none absolute inset-0 size-full opacity-0 scheme-dark" />
          <button type="button" title="Choose a week" onClick={() => dateInput.current?.showPicker()}
            className="relative inline-flex min-h-7 cursor-pointer items-center gap-2 rounded px-2 text-sm font-medium text-slate-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400 sm:text-base">
            <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
            {range}
          </button>
        </div>
        {week === getMonday(today) ? <p className="text-xs leading-5 text-slate-400">This week</p> : (
          <button type="button" onClick={() => onChange(today)}
            className="cursor-pointer rounded px-2 text-xs leading-5 text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-400">
            Back to this week
          </button>
        )}
      </div>
      <button type="button" aria-label="Next week" title="Next week" disabled={week >= getMonday(max)}
        onClick={() => onChange(addDays(week, 7))} className={`border-l ${arrowClass}`}>
        <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
