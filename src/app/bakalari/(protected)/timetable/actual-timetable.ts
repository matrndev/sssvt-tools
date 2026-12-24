import { getRoomTransfers, PERIODS, WEEKDAYS, type RoomInfo, type TimetableDay, type TimetableLesson } from "@/lib/timetable";
import { bakalariGet } from "../../client";
import { getAbsenceKey, type Absences } from "./lesson-absences";

type Named = { Id: string; Abbrev: string; Name: string };

type Atom = {
  HourId: number;
  GroupIds: string[] | null;
  SubjectId: string | null;
  TeacherId: string | null;
  RoomId: string | null;
  Change: { ChangeType: string; Description: string | null } | null;
};

export type ActualTimetableResponse = {
  Hours: { Id: number; Caption: string }[];
  Days: { Atoms: Atom[]; DayOfWeek: number; Date: string; DayDescription: string; DayType: string }[];
  Classes: Named[];
  Groups: (Named & { ClassId: string })[];
  Subjects: Named[];
  Teachers: Named[];
  Rooms: Named[];
};

export type WeekTimetable = {
  lessons: TimetableLesson[];
  days: (TimetableDay | null)[];
};

// Days without lessons, by DayType
export const DAY_OFF_LABELS: Record<string, string> = {
  Holiday: "Holiday",
  Celebration: "Public holiday",
  DirectorDay: "Director's day off",
};

export const byId = <T extends { Id: string | number }>(items: T[]) => new Map(items.map((item) => [item.Id, item]));

const getWords = (text: string) => text.split(/[\s,]+/).filter(Boolean);

// In changed lessons, TeacherId is still the original teacher. The one who really taught is only named
// in the description, like "Suplování: SVR, John Pork, 67" for "PhD. John Pork".
// stupid bakalari workaround
// who knows if the desc stays the same always
function findTeacherInDescription(description: string, teachers: Named[]) {
  for (const part of description.split(/[:,()]/)) {
    const words = getWords(part);
    // One word is a subject, a room or an abbreviation
    if (words.length < 2) continue;
    // The order differs and only one of them has titles, so just look for all the words
    const teacher = teachers.find(({ Name }) => {
      const name = getWords(Name);
      return words.every((word) => name.includes(word));
    });
    if (teacher) return teacher;
  }
}

export const isCancelledAtom = ({ Change }: Atom) => Change?.ChangeType === "Canceled" || Change?.ChangeType === "Removed";

export function parseActualTimetable(data: ActualTimetableResponse, roomInfo: RoomInfo, absences: Absences): WeekTimetable {
  const hours = byId(data.Hours);
  const classes = byId(data.Classes);
  const groups = byId(data.Groups);
  const subjects = byId(data.Subjects);
  const teachers = byId(data.Teachers);
  const rooms = byId(data.Rooms);
  const days: WeekTimetable["days"] = WEEKDAYS.map(() => null);
  const lessons: TimetableLesson[] = [];

  for (const day of data.Days) {
    // Weekends are only returned when the school year starts on one.
    if (day.DayOfWeek < 1 || day.DayOfWeek > WEEKDAYS.length) continue;
    const date = day.Date.slice(0, 10);
    days[day.DayOfWeek - 1] = { date, note: day.DayDescription || DAY_OFF_LABELS[day.DayType] || null };

    day.Atoms.forEach((atom, index) => {
      const period = Number(hours.get(atom.HourId)?.Caption);
      if (!(period >= 1 && period <= PERIODS.length)) return;

      const group = groups.get(atom.GroupIds?.[0] ?? "");
      const classCode = classes.get(group?.ClassId ?? "")?.Abbrev ?? "";
      const subject = subjects.get(atom.SubjectId ?? "");
      const isCancelled = isCancelledAtom(atom);
      // Changes that keep the teacher, like a different room, don't name anyone.
      // Cancelled lessons name the teacher who would have taught, so they show none.
      const teacher = isCancelled ? undefined : findTeacherInDescription(atom.Change?.Description ?? "", data.Teachers) ?? teachers.get(atom.TeacherId ?? "");
      const room = isCancelled ? null : rooms.get(atom.RoomId ?? "")?.Abbrev || null;
      // The group number is only in the name, like "T3.C 2.sk". The whole class is just "T3.C".
      const groupNumber = group?.Abbrev.match(/(\d+)\.\s*sk/)?.[1];

      lessons.push({
        id: `${date}:${index}`,
        classCode,
        homeClassroom: roomInfo.homeClassrooms[classCode] ?? null,
        weekday: day.DayOfWeek,
        period,
        subject: subject?.Abbrev ?? "",
        subjectName: subject?.Name || null,
        teacher: teacher?.Abbrev || null,
        teacherName: teacher?.Name || null,
        room,
        isComputerRoom: room !== null && roomInfo.computerRooms.includes(room),
        requiresRoomTransfer: false,
        group: groupNumber ? Number(groupNumber) : null,
        otherLunchClasses: [],
        isSubstitution: atom.Change !== null,
        substitutionNote: atom.Change?.Description || null,
        isCancelled,
        isVoluntary: false,
        teacherConflicts: [],
        absence: absences.get(getAbsenceKey(date, atom.HourId)),
      });
    });
  }

  // Like in the main timetable, a cancelled lesson is hidden once another one replaces it.
  const visible = lessons.filter((lesson) => !lesson.isCancelled || !lessons.some((other) =>
    !other.isCancelled && other.weekday === lesson.weekday && other.period === lesson.period));
  // These are all one student's lessons, so moving between groups still means changing rooms.
  const transfers = getRoomTransfers(visible.map((lesson) => ({ ...lesson, group: null })));
  return {
    lessons: visible.map((lesson) => ({ ...lesson, requiresRoomTransfer: transfers.has(lesson.id) })),
    days,
  };
}

// Returns the whole week containing `date` (YYYY-MM-DD).
export const getActualTimetable = (date: string) =>
  bakalariGet<ActualTimetableResponse>(`/api/3/timetable/actual?date=${date}`);
