"use client";

import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowDown, faChevronDown, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import type { RoomInfo } from "@/lib/timetable";
import { formatDateRange, getSchoolYear, isDate } from "../timetable/week";
import { getProjectionRange, type DatePreset, type DateRange, type SchoolCalendar } from "./calendar";
import { getLessonKey, getMissableCounts, getSubjectStats, loadLessons, type Lesson, type LoadWeek } from "./lessons";
import { scrollTo } from "./scroll";
import SequenceList from "./sequence-list";
import { deselectSequences, getSequences, getServerSequences, subscribeToSequences, type AbsenceSequence } from "./sequences";
import SubjectTable from "./subject-table";
import { RequestError, useRequest } from "./use-request";

const warningButtonClass =
  "inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-3 transition-colors hover:bg-yellow-500/15 hover:text-yellow-100 focus-visible:outline-2 focus-visible:outline-yellow-400";

function DateField({ label, date, presets, min, max, onChange }: {
  label: string;
  date: string;
  presets: DatePreset[];
  min: string;
  max: string;
  onChange: (date: string) => void;
}) {
  const isPreset = presets.some((preset) => preset.date === date);
  return (
    <div className="w-44 min-w-0">
      <input type="date" aria-label={label} required min={min} max={max} value={date} onChange={(event) => onChange(event.target.value)}
        className="block h-9 w-full min-w-0 rounded-md border border-slate-700 px-3 text-sm text-slate-200 scheme-dark transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-blue-400" />
      <div className="relative mt-1.5 flex items-center text-xs text-slate-300 transition-colors hover:text-white">
        <select aria-label={`${label} preset`} value={isPreset ? date : ""} onChange={(event) => onChange(event.target.value)}
          className="h-7 w-full min-w-0 cursor-pointer appearance-none truncate rounded-md bg-slate-800/70 pr-7 pl-3 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400 [&>option]:bg-slate-900 [&>option]:text-slate-200">
          {!isPreset && <option value="" disabled>Custom</option>}
          {presets.map((preset) => <option key={preset.label} value={preset.date}>{preset.label}</option>)}
        </select>
        <FontAwesomeIcon icon={faChevronDown} aria-hidden="true" className="pointer-events-none absolute right-2.5 size-2.5 text-slate-400" />
      </div>
    </div>
  );
}

// `onReset` is only there when the dates aren't the default ones.
function RangePicker({ calendar, range, onChange, onReset }: {
  calendar: SchoolCalendar;
  range: DateRange;
  onChange: (range: DateRange) => void;
  onReset?: () => void;
}) {
  const limits = { min: calendar.firstSemester.start, max: calendar.yearEnd };
  return (
    <div className="flex flex-col items-center">
      <div className="flex max-w-full gap-2 sm:gap-3">
        <DateField label="From" date={range.start} presets={calendar.startPresets} {...limits} onChange={(start) => onChange({ ...range, start })} />
        <span aria-hidden="true" className="flex h-9 items-center text-slate-500">–</span>
        <DateField label="To" date={range.end} presets={calendar.endPresets} {...limits} onChange={(end) => onChange({ ...range, end })} />
      </div>
      {onReset && (
        <button type="button" onClick={onReset} className="mt-1.5 h-6 cursor-pointer rounded px-2 text-xs text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-400">
          Back to default
        </button>
      )}
    </div>
  );
}

export default function ProjectionView({ calendar, today, loadWeek, roomInfo, range: chosenRange, onRangeChange }: {
  calendar: SchoolCalendar;
  today: string;
  loadWeek: LoadWeek;
  roomInfo: RoomInfo;
  range: DateRange | null;
  onRangeChange: (range: DateRange | null) => void;
}) {
  const defaultRange = getProjectionRange(calendar, today);
  const range = chosenRange ?? defaultRange;
  const { start, end } = range;
  const isDefault = start === defaultRange.start && end === defaultRange.end;
  const { firstSemester, yearEnd } = calendar;
  // Dates are invalid while they are being typed
  const rangeError = !isDate(start) || !isDate(end) || start < firstSemester.start || end > yearEnd
    ? "Choose dates in this school year."
    : start > end ? "The first date is after the last one." : null;
  const sequenceList = useRef<HTMLElement>(null);
  const sequences = useSyncExternalStore(subscribeToSequences, getSequences, getServerSequences);
  // The open sequence and its lessons from before the changes, which count until it is closed.
  // Otherwise, the whole table would change with every click.
  const [edited, setEdited] = useState<Pick<AbsenceSequence, "id" | "lessons"> | null>(null);

  function editSequence(id: string | null) {
    // Not from `sequences`, because a new sequence isn't there yet
    setEdited(getSequences().find((sequence) => sequence.id === id) ?? null);
  }

  const load = useCallback(
    async () => rangeError ? { lessons: [], absences: [] } : loadLessons(loadWeek, calendar, { start, end }),
    [loadWeek, calendar, start, end, rangeError],
  );
  const { data, isPending, error, retry } = useRequest(load);

  // What really happened is more important than what was planned
  const isUpcoming = useCallback((lesson: Lesson) => lesson.date >= today && lesson.absence === null, [today]);
  const isPlanned = useMemo(() => {
    const planned = new Set(sequences.filter(({ selected }) => selected)
      .flatMap(({ id, lessons }) => id === edited?.id ? edited.lessons : lessons));
    return (lesson: Lesson) => isUpcoming(lesson) && planned.has(getLessonKey(lesson));
  }, [sequences, edited, isUpcoming]);
  const subjects = data && getSubjectStats(data.lessons, isPlanned);
  const endPreset = calendar.endPresets.find(({ date }) => date === end);

  // The API only knows the current school year
  const lastDate = yearEnd < getSchoolYear(today).end ? yearEnd : getSchoolYear(today).end;

  return (
    <>
      <RangePicker calendar={calendar} range={range} onChange={onRangeChange} onReset={isDefault ? undefined : () => onRangeChange(null)} />
      {/* Only when the numbers below include planned absences, not for sequences outside the chosen dates */}
      <div role="status">
        {!rangeError && !error && subjects?.some(({ planned }) => planned > 0) && (
          <div className="mt-4 flex flex-wrap items-center gap-x-1 rounded-lg border border-yellow-500/40 bg-yellow-500/10 py-1 pr-1 pl-3 text-sm text-yellow-200 sm:pl-4">
            <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" className="mr-1 size-3.5 text-yellow-400" />
            <p className="mr-auto">Prefire active</p>
            <button type="button" onClick={deselectSequences} className={warningButtonClass}>Disable all</button>
            <button type="button" onClick={() => scrollTo(sequenceList.current, "start")} className={warningButtonClass}>
              View<FontAwesomeIcon icon={faArrowDown} aria-hidden="true" className="size-3" />
            </button>
          </div>
        )}
      </div>
      <div aria-busy={isPending} className="mt-4 rounded-lg border border-slate-800 bg-slate-900/30">
        {rangeError ? <p role="alert" className="px-4 py-12 text-center text-sm text-red-300">{rangeError}</p>
          : error ? <RequestError error={error} onRetry={retry} />
          : !subjects ? <p role="status" className="py-12 text-center text-sm text-slate-400">Loading...</p>
          : <div className={`transition-opacity motion-reduce:transition-none ${isPending ? "opacity-50" : ""}`}>
              <SubjectTable subjects={subjects} missable={{
                counts: getMissableCounts(subjects, data.lessons, (lesson) => isUpcoming(lesson) && !isPlanned(lesson)),
                until: endPreset ? `the ${endPreset.label} (${formatDateRange(end, end)})` : formatDateRange(end, end),
              }} />
            </div>}
      </div>
      <SequenceList ref={sequenceList} sequences={sequences} editedId={edited?.id ?? null} onEdit={editSequence} calendar={calendar} today={today} lastDate={lastDate} loadWeek={loadWeek} roomInfo={roomInfo}
        lessons={data && !rangeError && !error ? data.lessons : null} isPlanned={isPlanned} />
    </>
  );
}
