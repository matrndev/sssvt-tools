"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDays, faChevronLeft, faChevronRight, faCircleXmark } from "@fortawesome/free-solid-svg-icons";
import Timetable from "@/app/components/timetable";
import type { RoomInfo } from "@/lib/timetable";
import { BakalariError, NotLoggedInError } from "../../client";
import { getActualTimetable, parseActualTimetable, type WeekTimetable } from "./actual-timetable";
import { getAbsences } from "./lesson-absences";
import { addDays, formatDateRange, getMonday, getSchoolYear, getToday, isDate } from "./week";

type Result = { week: string; timetable: WeekTimetable; absencesFailed: boolean } | { week: string; error: string };

// As wide as the timetable's day column, so the left arrow lines up with it
const arrowClass =
  "flex w-12 shrink-0 cursor-pointer items-center justify-center border-slate-500 text-slate-300 transition-colors enabled:hover:bg-slate-500/20 enabled:hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400 disabled:cursor-default disabled:text-slate-600 sm:w-14";

export default function HistoricalTimetable({ roomInfo }: { roomInfo: RoomInfo }) {
  const dateParam = useSearchParams().get("date");
  const today = getToday();
  // Bakaláři only has the current school year, and answers other dates with its first or last week.
  const { start, end } = getSchoolYear(today);
  const clamp = (value: string) => value < start ? start : value > end ? end : value;
  const date = clamp(isDate(dateParam) ? dateParam : today);
  const week = getMonday(date);
  const requestDate = clamp(week);
  const lastDate = clamp(addDays(week, 4));

  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const dateInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ignore = false;
    // The timetable is still useful without absences, so only a lost login may stop it
    const absencesRequest = getAbsences(requestDate, lastDate).catch((error) => {
      if (error instanceof NotLoggedInError) throw error;
      return null;
    });
    Promise.all([getActualTimetable(requestDate), absencesRequest])
      .then(([data, absences]) => {
        if (ignore) return;
        setResult({ week, timetable: parseActualTimetable(data, roomInfo, absences ?? new Map()), absencesFailed: absences === null });
      })
      .catch((error) => {
        // The layout redirects to the login page when the token is gone
        if (ignore || error instanceof NotLoggedInError) return;
        setResult({
          week,
          error: error instanceof BakalariError ? error.message : "Could not load the timetable from Bakaláři. Check your connection and try again.",
        });
      });
    return () => { ignore = true; };
  }, [week, requestDate, lastDate, roomInfo, attempt]);

  function goTo(next: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("date", clamp(next));
    // Only the browser needs the new date, so this skips asking our server for the page again
    if (getMonday(clamp(next)) === week) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }

  function retry() {
    setResult(null);
    setAttempt((current) => current + 1);
  }

  const isPending = result?.week !== week;
  const timetable = result && "timetable" in result ? result.timetable : null;
  const error = !isPending && result && "error" in result ? result.error : null;
  const absencesFailed = !isPending && result && "absencesFailed" in result && result.absencesFailed;
  const shownDays = isPending ? [] : timetable?.days.filter((day) => day !== null) ?? [];
  const range = shownDays.length
    ? formatDateRange(shownDays[0].date, shownDays[shownDays.length - 1].date)
    : formatDateRange(week, addDays(week, 4));

  return (
    <div aria-busy={isPending} className="mt-4 overflow-hidden rounded-lg border border-slate-500">
      <div className="flex min-h-14 border-b border-slate-500 bg-slate-500/30">
        <button type="button" aria-label="Previous week" title="Previous week" disabled={week <= getMonday(start)}
          onClick={() => goTo(addDays(week, -7))} className={`border-r ${arrowClass}`}>
          <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" className="size-3.5" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center justify-center py-1.5 text-center">
          <div className="relative">
            {/* Only here for its date picker, which opens next to it */}
            <input ref={dateInput} type="date" tabIndex={-1} aria-hidden="true" min={start} max={end} value={date}
              onChange={(event) => { if (isDate(event.target.value)) goTo(event.target.value); }}
              className="pointer-events-none absolute inset-0 size-full opacity-0 scheme-dark" />
            <button type="button" title="Choose a week" onClick={() => dateInput.current?.showPicker()}
              className="relative inline-flex min-h-7 cursor-pointer items-center gap-2 rounded px-2 text-sm font-medium text-slate-200 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400 sm:text-base">
              <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
              {range}
            </button>
          </div>
          {week === getMonday(today) ? <p className="text-xs leading-5 text-slate-400">This week</p> : (
            <button type="button" onClick={() => goTo(today)}
              className="cursor-pointer rounded px-2 text-xs leading-5 text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-400">
              Back to this week
            </button>
          )}
        </div>
        <button type="button" aria-label="Next week" title="Next week" disabled={week >= getMonday(end)}
          onClick={() => goTo(addDays(week, 7))} className={`border-l ${arrowClass}`}>
          <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" className="size-3.5" />
        </button>
      </div>
      <p role="status" className="sr-only">{isPending ? "Loading timetable…" : ""}</p>

      {error ? (
        <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-red-300">
          <p className="max-w-full wrap-anywhere"><FontAwesomeIcon icon={faCircleXmark} aria-hidden="true" className="mr-2" />{error}</p>
          <button type="button" onClick={retry}
            className="min-h-11 cursor-pointer rounded-lg border border-slate-600 px-4 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400">
            Try again
          </button>
        </div>
      ) : timetable ? (
        <div className={`transition-opacity motion-reduce:transition-none ${isPending ? "opacity-50" : ""}`}>
          <Timetable title={`Timetable for ${range}`} lessons={timetable.lessons} days={timetable.days} linkFilters={false} currentTime={false} showToolbar absenceSwitch embedded />
          {absencesFailed && (
            <p role="alert" className="border-t border-slate-500 px-4 py-2 text-center text-xs text-red-300">
              Could not load your absences.{" "}
              <button type="button" onClick={retry} className="cursor-pointer rounded underline hover:text-red-200 focus-visible:outline-2 focus-visible:outline-blue-400">Try again</button>
            </p>
          )}
        </div>
      ) : (
        <p className="px-4 py-12 text-center text-sm text-slate-400">Loading...</p>
      )}
    </div>
  );
}
