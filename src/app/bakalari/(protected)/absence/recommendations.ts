import { getLimitLevel, getSubjectStats, type Lesson, type SubjectStats } from "./lessons";

const MAX_RECOMMENDATIONS = 3;
const SCHOOL_WEEK = 5;

export type Recommendation = {
  dates: string[];
  lessons: Lesson[];
  // The affected subjects, with the days already counted as missed
  subjects: (SubjectStats & { shareBefore: number })[];
};

// Finds the school days in a row whose subjects have the least absence. Days that would push
// a subject over a limit come last.
export function recommendDays(lessons: Lesson[], isPlanned: (lesson: Lesson) => boolean, today: string, length: number): Recommendation[] {
  const before = new Map(getSubjectStats(lessons, isPlanned).map((subject) => [subject.id, subject.share]));
  const days = new Map<string, Lesson[]>();
  for (const lesson of lessons) {
    if (lesson.date <= today) continue;
    days.set(lesson.date, [...days.get(lesson.date) ?? [], lesson]);
  }
  const dates = [...days.keys()].sort();

  const candidates = dates.slice(0, Math.max(0, dates.length - length + 1)).flatMap((_, index) => {
    const chosen = dates.slice(index, index + length);
    const missed = chosen.flatMap((date) => days.get(date)!);
    if (missed.some(isPlanned)) return [];
    const missedLessons = new Set(missed);
    const affected = new Set(missed.map((lesson) => lesson.subject?.id));
    const subjects = getSubjectStats(lessons, (lesson) => missedLessons.has(lesson) || isPlanned(lesson))
      .filter((subject) => affected.has(subject.id))
      .map((subject) => ({ ...subject, shareBefore: before.get(subject.id) ?? 0 }));
    return [{
      dates: chosen,
      lessons: missed,
      subjects,
      overLimit: subjects.filter((subject) => getLimitLevel(subject.share) > getLimitLevel(subject.shareBefore)).length,
      // Rounded, because the same lessons added in a different order can differ by a tiny bit
      average: Math.round(missed.reduce((sum, lesson) => sum + (before.get(lesson.subject?.id ?? "") ?? 0), 0) / missed.length * 1e9),
    }];
  }).sort((a, b) => a.overLimit - b.overLimit || a.average - b.average || a.dates[0].localeCompare(b.dates[0]));

  // The best days are often almost the same: one weekday over and over, or for longer absences,
  // which contain every weekday anyway, the same days shifted by one.
  const isSimilar = (a: string[], b: string[]) => length < SCHOOL_WEEK
    ? new Date(a[0]).getUTCDay() === new Date(b[0]).getUTCDay()
    : a.filter((date) => b.includes(date)).length > length / 2;
  const chosen: typeof candidates = [];
  for (const candidate of candidates) {
    if (chosen.length === MAX_RECOMMENDATIONS) break;
    if (!chosen.some(({ dates }) => isSimilar(dates, candidate.dates))) chosen.push(candidate);
  }
  return chosen;
}
