"use client";

import { useCallback, useState } from "react";
import Timetable from "@/app/components/timetable";
import type { RoomInfo, TimetableLesson } from "@/lib/timetable";
import { parseActualTimetable } from "../timetable/actual-timetable";
import { parseAbsences } from "../timetable/lesson-absences";
import { addDays, formatDateRange, getMonday } from "../timetable/week";
import WeekNavigation from "../timetable/week-navigation";
import { getDayOff, getNextSchoolDay, type SchoolCalendar } from "./calendar";
import { getLessonKey, type LoadWeek } from "./lessons";
import { scrollToOpened } from "./scroll";
import { updateSequence, type AbsenceSequence } from "./sequences";
import { RequestError, useRequest } from "./use-request";

export default function SequenceEditor({ sequence, calendar, today, lastDate, loadWeek, roomInfo }: {
  sequence: AbsenceSequence;
  calendar: SchoolCalendar;
  today: string;
  lastDate: string;
  loadWeek: LoadWeek;
  roomInfo: RoomInfo;
}) {
  const { id, name, lessons: selected } = sequence;
  const clamp = (date: string) => date < today ? today : date > lastDate ? lastDate : date;
  const [date, setDate] = useState(() =>
    clamp(selected.map((key) => key.split(":")[0]).sort().find((day) => day >= today) ?? getNextSchoolDay(calendar, today)));
  const monday = getMonday(date);

  const load = useCallback(async () => {
    const week = await loadWeek(monday);
    const timetable = parseActualTimetable(week.timetable, roomInfo, week.student ? parseAbsences(week.student) : new Map());
    const days = timetable.days.map((day) => day && { ...day, note: getDayOff(calendar, day.date)?.note ?? day.note });
    const getDate = (lesson: TimetableLesson) => days[lesson.weekday - 1]!.date;
    return {
      monday,
      days,
      lessons: timetable.lessons.filter((lesson) => !getDayOff(calendar, getDate(lesson))),
      // Only what the projection counts can be missed
      selectable: new Set(week.lessons.filter((lesson) => lesson.absence === null).map(getLessonKey)),
    };
  }, [loadWeek, monday, roomInfo, calendar]);
  const { data, isPending, error, retry } = useRequest(load);

  const range = formatDateRange(monday, addDays(monday, 4));

  function getKey(lesson: TimetableLesson) {
    return getLessonKey({ date: data!.days[lesson.weekday - 1]!.date, period: lesson.period });
  }

  function toggle(lesson: TimetableLesson) {
    const key = getKey(lesson);
    updateSequence(id, { lessons: selected.includes(key) ? selected.filter((other) => other !== key) : [...selected, key].sort() });
  }

  return (
    <div className="border-t border-slate-800 p-3 sm:px-4 sm:pb-4">
      <div className="mb-3">
        <input type="text" aria-label="Name" value={name} autoFocus onFocus={(event) => event.target.select()}
          onChange={(event) => updateSequence(id, { name: event.target.value })}
          className="min-h-11 w-full max-w-sm rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-200 transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-blue-400" />
      </div>
      <div aria-busy={isPending} className="overflow-hidden rounded-lg border border-slate-500">
        <WeekNavigation date={date} today={today} min={today} max={lastDate} range={range} onChange={(next) => setDate(clamp(next))} />
        {error ? <RequestError error={error} onRetry={retry} />
          : !data ? <p role="status" className="px-4 py-12 text-center text-sm text-slate-400">Loading...</p>
          : <div ref={scrollToOpened} inert={isPending} className={`scroll-my-8 transition-opacity motion-reduce:transition-none ${isPending ? "opacity-50" : ""}`}>
              <Timetable title={`Timetable for ${range}`} lessons={data.lessons} days={data.days} linkFilters={false} currentTime={false} embedded compact
                selection={{
                  isSelected: (lesson) => {
                    const key = getKey(lesson);
                    return key >= today && !lesson.isCancelled && data.selectable.has(key) ? selected.includes(key) : undefined;
                  },
                  onToggle: toggle,
                }} />
            </div>}
      </div>
    </div>
  );
}
