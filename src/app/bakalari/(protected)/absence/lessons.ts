import type { AbsenceType } from "@/lib/timetable";
import { byId, DAY_OFF_LABELS, getActualTimetable, isCancelledAtom, type ActualTimetableResponse } from "../timetable/actual-timetable";
import { getAbsenceKey, getAbsenceReason, getStudentTimetable, isAbsence, type StudentTimetableResponse } from "../timetable/lesson-absences";
import { addDays, getMonday, getSchoolYear, getToday } from "../timetable/week";
import { getDayOff, type DateRange, type SchoolCalendar } from "./calendar";

type Subject = { id: string; abbrev: string; name: string };

export type Lesson = {
  date: string;
  period: number;
  // Added lessons sometimes have only a teacher
  subject: Subject | null;
  absence: AbsenceType | null;
};

export type Absence = {
  date: string;
  period: number;
  subject: string | null;
  type: AbsenceType;
  // 0 when the teacher didn't write it down
  minutes: number;
  reason: string | null;
  note: string | null;
};

export type Week = {
  timetable: ActualTimetableResponse;
  // Future weeks have no absences to load
  student: StudentTimetableResponse | null;
  lessons: Lesson[];
  absences: Absence[];
};

export type LoadWeek = (monday: string) => Promise<Week>;

export const getLessonKey = ({ date, period }: { date: string; period: number }) => `${date}:${period}`;

function parseWeek(monday: string, timetable: ActualTimetableResponse, student: StudentTimetableResponse | null): Week {
  const hours = byId(timetable.Hours);
  const subjects = byId(timetable.Subjects);
  const getPeriod = (hourId: number) => Number(hours.get(hourId)?.Caption);
  // Bakaláři answers dates it doesn't have with another week, which would be counted twice
  const isInWeek = (date: string) => monday <= date && date <= addDays(monday, 6);

  const absences: Absence[] = [];
  const types = new Map<string, AbsenceType>();
  for (const day of student?.Days ?? []) {
    const date = day.Date.slice(0, 10);
    if (!isInWeek(date)) continue;
    for (const { AbsentType: type, AbsentKindId, Minutes, Notice, HourIndex, Subject } of day.Absences) {
      if (!isAbsence(type)) continue;
      types.set(getAbsenceKey(date, HourIndex), type);
      absences.push({
        date,
        period: getPeriod(HourIndex),
        subject: Subject?.Abbrev.trim() || null,
        type,
        minutes: Minutes,
        reason: getAbsenceReason(student!, type, AbsentKindId) ?? null,
        note: Notice?.trim() || null,
      });
    }
  }

  const lessons: Lesson[] = [];
  for (const day of timetable.Days) {
    const date = day.Date.slice(0, 10);
    if (!isInWeek(date) || day.DayType in DAY_OFF_LABELS) continue;
    // A student can only be at one lesson at a time. A changed one is there instead of the original.
    const atoms = new Map<number, ActualTimetableResponse["Days"][number]["Atoms"][number]>();
    for (const atom of day.Atoms) {
      if (!isCancelledAtom(atom) && (atom.Change || !atoms.has(atom.HourId))) atoms.set(atom.HourId, atom);
    }
    for (const [hourId, { SubjectId }] of atoms) {
      const subject = subjects.get(SubjectId ?? "");
      lessons.push({
        date,
        period: getPeriod(hourId),
        subject: subject?.Abbrev.trim() ? { id: subject.Id, abbrev: subject.Abbrev.trim(), name: subject.Name || subject.Abbrev } : null,
        absence: types.get(getAbsenceKey(date, hourId)) ?? null,
      });
    }
  }
  return { timetable, student, lessons, absences };
}

async function fetchWeek(monday: string, today: string): Promise<Week> {
  // The school year can start in the middle of a week, and Bakaláři doesn't know the days before it
  const { start } = getSchoolYear(today);
  const from = monday < start ? start : monday;
  const sunday = addDays(monday, 6);
  const [timetable, student] = await Promise.all([
    getActualTimetable(from),
    from <= today ? getStudentTimetable(from, sunday < today ? sunday : today) : null,
  ]);
  return parseWeek(monday, timetable, student);
}

// Remembers loaded weeks, so that changing the dates only loads the missing ones.
export function createWeekLoader(): LoadWeek {
  const weeks = new Map<string, Promise<Week>>();
  return (monday) => {
    const today = getToday();
    // This week's absences are only loaded up to today
    const key = `${monday}:${today}`;
    const loaded = weeks.get(key);
    if (loaded) return loaded;
    const week = fetchWeek(monday, today);
    weeks.set(key, week);
    week.catch(() => weeks.delete(key));
    return week;
  };
}

// A semester is about 20 weeks with 2 requests each, so don't send them all at once.
const PARALLEL_WEEKS = 4;

export type LoadedLessons = { lessons: Lesson[]; absences: Absence[] };

export async function loadLessons(loadWeek: LoadWeek, calendar: SchoolCalendar, { start, end }: DateRange): Promise<LoadedLessons> {
  const mondays: string[] = [];
  for (let monday = getMonday(start); monday <= end; monday = addDays(monday, 7)) mondays.push(monday);

  const weeks: Week[] = [];
  const queue = mondays.entries();
  await Promise.all(Array.from({ length: PARALLEL_WEEKS }, async () => {
    // All workers take weeks from the same iterator
    for (const [index, monday] of queue) weeks[index] = await loadWeek(monday);
  }));

  const isInRange = ({ date }: { date: string }) => start <= date && date <= end;
  return {
    lessons: weeks.flatMap((week) => week.lessons).filter((lesson) => isInRange(lesson) && !getDayOff(calendar, lesson.date)),
    absences: weeks.flatMap((week) => week.absences).filter(isInRange),
  };
}

const MISSED: ReadonlySet<AbsenceType> = new Set<AbsenceType>(["Absent", "AbsentOk", "AbsentMiss"]);

export type SubjectStats = Subject & {
  missed: number;
  planned: number;
  total: number;
  // From 0 to 1, including planned absences
  share: number;
};

export function getSubjectStats(lessons: Lesson[], isPlanned: (lesson: Lesson) => boolean = () => false): SubjectStats[] {
  const stats = new Map<string, SubjectStats>();
  for (const lesson of lessons) {
    // School events count as neither attended nor missed
    if (!lesson.subject || lesson.absence === "AbsentSchool") continue;
    const subject = stats.get(lesson.subject.id) ?? { ...lesson.subject, missed: 0, planned: 0, total: 0, share: 0 };
    subject.total++;
    if (lesson.absence && MISSED.has(lesson.absence)) subject.missed++;
    else if (isPlanned(lesson)) subject.planned++;
    subject.share = (subject.missed + subject.planned) / subject.total;
    stats.set(subject.id, subject);
  }
  return [...stats.values()].sort((a, b) => b.share - a.share || a.name.localeCompare(b.name, "cs"));
}

const WARNING_SHARE = 0.2;
const DANGER_SHARE = 0.3;

export const getLimitLevel = (share: number) => share > DANGER_SHARE ? 2 : share > WARNING_SHARE ? 1 : 0;

// How many more lessons of each subject can be missed without going over 20%, by subject ID.
// Negative when there are already more missed lessons than that. `isMissable` picks the lessons
// that can still be missed, because there may be fewer of them than the limit allows.
export function getMissableCounts(subjects: SubjectStats[], lessons: Lesson[], isMissable: (lesson: Lesson) => boolean) {
  return new Map(subjects.map(({ id, missed, planned, total }) => {
    let allowed = 0;
    while (allowed < total && getLimitLevel((allowed + 1) / total) === 0) allowed++;
    const upcoming = lessons.filter((lesson) => lesson.subject?.id === id && isMissable(lesson)).length;
    return [id, Math.min(allowed - missed - planned, upcoming)];
  }));
}

// 4 late arrivals are allowed, and then the next limit is always 5 further: 4, 9, 14, ...
export const getLateLimit = (count: number) => 4 + 5 * Math.max(0, Math.ceil((count - 4) / 5));
