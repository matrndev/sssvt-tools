"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleXmark } from "@fortawesome/free-solid-svg-icons";
import Timetable from "@/app/components/timetable";
import type { RoomInfo } from "@/lib/timetable";
import { BakalariError, NotLoggedInError } from "../../client";
import { getActualTimetable, parseActualTimetable, type WeekTimetable } from "./actual-timetable";
import { getAbsences } from "./lesson-absences";
import { addDays, formatDateRange, getMonday, getSchoolYear, getToday, isDate } from "./week";
import WeekNavigation from "./week-navigation";

type Result = { week: string; timetable: WeekTimetable; absencesFailed: boolean } | { week: string; error: string };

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
      <WeekNavigation date={date} today={today} min={start} max={end} range={range} onChange={goTo} />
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
