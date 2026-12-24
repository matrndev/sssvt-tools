"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarCheck } from "@fortawesome/free-solid-svg-icons";
import { stargazerIcon } from "@/app/components/stargazer-icon";
import type { SchoolEvent } from "@/lib/school-events";
import type { RoomInfo } from "@/lib/timetable";
import { getStudent } from "../timetable/lesson-absences";
import { getToday } from "../timetable/week";
import { createCalendar, type DateRange } from "./calendar";
import CurrentView from "./current-view";
import { createWeekLoader } from "./lessons";
import ProjectionView from "./projection-view";
import { RequestError, useRequest } from "./use-request";

const MODES = [
  { label: "Current", icon: faCalendarCheck, projection: false },
  { label: "Projection", icon: stargazerIcon, projection: true },
];

export default function AbsenceOverview({ events, roomInfo }: { events: SchoolEvent[]; roomInfo: RoomInfo }) {
  const isProjection = useSearchParams().get("mode") === "projection";
  const today = getToday();
  const [loadWeek] = useState(createWeekLoader);
  // Kept here, so that switching modes doesn't reset it. null means the default range.
  const [projectionRange, setProjectionRange] = useState<DateRange | null>(null);
  // Fourth years have different deadlines, and internships depend on the year
  const { data: student, error, retry } = useRequest(getStudent);
  const calendar = useMemo(() => student && createCalendar(events, student.StudyYear), [events, student]);

  function setMode(projection: boolean) {
    const url = new URL(window.location.href);
    if (projection) url.searchParams.set("mode", "projection");
    else url.searchParams.delete("mode");
    // Only the browser needs the mode, so this skips asking our server for the page again
    window.history.pushState(null, "", url);
  }

  return (
    <>
      <h1 className="text-lg font-medium text-slate-200">Absence</h1>
      <div role="radiogroup" aria-label="Mode" className="relative my-4 grid grid-cols-2 rounded-lg border border-slate-700 bg-slate-900 p-1">
        <span aria-hidden="true" className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-blue-400/20 transition-transform duration-200 ease-out motion-reduce:transition-none ${isProjection ? "translate-x-full" : ""}`} />
        {MODES.map(({ label, icon, projection }) => (
          <label key={label} className="relative flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md text-sm text-slate-400 transition-colors hover:text-slate-200 has-checked:text-blue-200 has-focus-visible:outline-2 has-focus-visible:outline-blue-400">
            <input type="radio" name="absence-mode" checked={projection === isProjection} onChange={() => setMode(projection)} className="absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
            <FontAwesomeIcon icon={icon} aria-hidden="true" className="size-3.5" />{label}
          </label>
        ))}
      </div>

      {error ? <RequestError error={error} onRetry={retry} />
        : !student ? <p role="status" className="py-12 text-center text-sm text-slate-400">Loading...</p>
        : !calendar ? <RequestError error="Could not load the semester dates." onRetry={() => window.location.reload()} />
        : isProjection ? <ProjectionView calendar={calendar} today={today} loadWeek={loadWeek} roomInfo={roomInfo} range={projectionRange} onRangeChange={setProjectionRange} />
        : <CurrentView calendar={calendar} today={today} loadWeek={loadWeek} />}
    </>
  );
}
