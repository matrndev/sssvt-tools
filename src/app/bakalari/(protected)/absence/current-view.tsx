"use client";

import { useCallback } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, type IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { ABSENCE_CHIPS } from "@/app/components/timetable";
import type { AbsenceType } from "@/lib/timetable";
import { getSemesterStart, type SchoolCalendar } from "./calendar";
import LateArrivals from "./late-arrivals";
import { getSubjectStats, loadLessons, type Absence, type Lesson, type LoadWeek } from "./lessons";
import SubjectTable from "./subject-table";
import { RequestError, useRequest } from "./use-request";

const TOTALS: { type: AbsenceType; label: string; always?: boolean }[] = [
  { type: "AbsentOk", label: "Excused", always: true },
  { type: "AbsentMiss", label: "Unexcused", always: true },
  { type: "Absent", label: "Not excused yet", always: true },
  { type: "AbsentLate", label: "Late", always: true },
  { type: "AbsentSoon", label: "Left early" },
  { type: "AbsentSchool", label: "School event" },
  { type: "DistanceTeaching", label: "Distance teaching" },
];

function Total({ icon, chipClass, flip, label, count }: { icon: IconDefinition; chipClass: string; flip?: boolean; label: string; count: number }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`inline-flex size-4 items-center justify-center rounded text-[10px] text-white ${chipClass}`}>
        <FontAwesomeIcon icon={icon} flip={flip ? "horizontal" : undefined} />
      </span>
      {label} <span className="text-slate-200 tabular-nums">{count}</span>
    </li>
  );
}

function Totals({ pastLessons, absences }: { pastLessons: Lesson[]; absences: Absence[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-400">
      <Total icon={faCheck} chipClass="bg-slate-700" label="Attended" count={pastLessons.filter(({ absence }) => absence === null).length} />
      {TOTALS.map(({ type, label, always }) => {
        const count = absences.filter((absence) => absence.type === type).length;
        if (count === 0 && !always) return null;
        const { icon, className } = ABSENCE_CHIPS[type];
        // Bakaláři's slash leans the other way
        return <Total key={type} icon={icon} chipClass={className} flip={type === "Absent"} label={label} count={count} />;
      })}
    </ul>
  );
}

export default function CurrentView({ calendar, today, loadWeek }: { calendar: SchoolCalendar; today: string; loadWeek: LoadWeek }) {
  const start = getSemesterStart(calendar, today);
  // Percentages end yesterday, but today's late arrivals already count toward the limit
  const load = useCallback(() => loadLessons(loadWeek, calendar, { start, end: today }), [loadWeek, calendar, start, today]);
  const { data, isPending, error, retry } = useRequest(load);

  if (error) return <RequestError error={error} onRetry={retry} />;
  if (!data) return <p role="status" className="py-12 text-center text-sm text-slate-400">Loading...</p>;

  const pastLessons = data.lessons.filter(({ date }) => date < today);
  return (
    <div aria-busy={isPending} className={isPending ? "opacity-50" : undefined}>
      <Totals pastLessons={pastLessons} absences={data.absences} />
      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/30">
        <SubjectTable subjects={getSubjectStats(pastLessons)} />
      </div>
      <LateArrivals absences={data.absences} />
    </div>
  );
}
