import type { SchoolEvent } from "@/lib/school-events";
import { addDays, getSchoolYear } from "../timetable/week";

export type DateRange = { start: string; end: string };
export type DatePreset = { label: string; date: string };

export type SchoolCalendar = {
  // From the first day to the grading deadline
  firstSemester: DateRange;
  // null when its dates are missing or still from the previous school year
  secondSemester: DateRange | null;
  // Dates the projection offers. Semesters and quarters end with their grading deadline.
  startPresets: DatePreset[];
  endPresets: DatePreset[];
  // The last day before the summer holidays
  yearEnd: string;
  daysOff: (DateRange & { note: string })[];
};

const FINAL_STUDY_YEAR = 13;

// Returns null when the events don't even describe the first semester.
export function createCalendar(events: SchoolEvent[], studyYear: number): SchoolCalendar | null {
  const find = (name: string) => events.find((event) => event.name === name);
  const range = (start: string | undefined, end: string | undefined) => start && end && start <= end ? { start, end } : null;

  const firstStart = find("1_sem_start")?.start;
  const firstSemester = range(firstStart, find("2_qua_deadline")?.start);
  if (!firstStart || !firstSemester) return null;

  const finalDeadline = studyYear === FINAL_STUDY_YEAR ? find("4_qua_deadline_4_grade") : undefined;
  const secondStart = find("2_sem_start")?.start;
  const secondSemester = secondStart && secondStart > firstStart
    ? range(secondStart, (finalDeadline ?? find("4_qua_deadline"))?.start)
    : null;

  const firstQuarter = range(firstStart, find("1_qua_deadline")?.start);
  const thirdQuarter = secondSemester && range(secondSemester.start, find("3_qua_deadline")?.start);
  const preset = (label: string, date: string | undefined): DatePreset[] => date ? [{ label, date }] : [];

  const internship = `internship_${studyYear - 9}_grade`;
  const summer = find("2_sem_end");
  return {
    firstSemester,
    secondSemester,
    startPresets: [
      ...preset("1st semester start", firstSemester.start),
      ...preset("2nd semester start", secondSemester?.start),
    ],
    endPresets: [
      ...preset("1st quarter end", firstQuarter?.end),
      ...preset("1st semester end", firstSemester.end),
      ...preset("3rd quarter end", thirdQuarter?.end),
      ...preset("2nd semester end", secondSemester?.end),
    ],
    yearEnd: summer && summer.start > firstStart ? addDays(summer.start, -1) : getSchoolYear(firstStart).end,
    daysOff: events.flatMap(({ name, start, end }) =>
      name.startsWith("holiday_") || name === "2_sem_end" ? [{ start, end, note: "Holiday" }]
        : name === internship ? [{ start, end, note: "Internship" }] : []),
  };
}

export const getDayOff = (calendar: SchoolCalendar, date: string) =>
  calendar.daysOff.find(({ start, end }) => start <= date && date <= end);

export function getSemesterStart({ firstSemester, secondSemester }: SchoolCalendar, today: string) {
  return secondSemester && secondSemester.start <= today ? secondSemester.start : firstSemester.start;
}

// Once the first semester is graded, there is nothing left in it to plan.
export const getProjectionRange = ({ firstSemester, secondSemester }: SchoolCalendar, today: string): DateRange =>
  secondSemester && firstSemester.end < today ? secondSemester : firstSemester;

export function getNextSchoolDay(calendar: SchoolCalendar, today: string) {
  let date = today;
  while (date < calendar.yearEnd && (getDayOff(calendar, date) || [0, 6].includes(new Date(date).getUTCDay()))) date = addDays(date, 1);
  return date;
}
