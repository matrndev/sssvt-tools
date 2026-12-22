import type { AbsenceType, LessonAbsence } from "@/lib/timetable";
import { bakalariGet, getToken, getUser } from "../../client";

export type StudentTimetableResponse = {
  Days: {
    Date: string;
    Absences: {
      AbsentType: AbsenceType | "NoAbsent";
      AbsentKindId: string | null;
      Minutes: number;
      Notice: string | null;
      HourIndex: number;
    }[];
  }[];
  AbsentTypeOptions: { AbsentType: string; AbsentKinds: { Id: string; Name: string }[] }[];
};

// Keyed by getAbsenceKey
export type Absences = Map<string, LessonAbsence>;

const LABELS: Record<AbsenceType, string> = {
  Absent: "Absent, not excused yet",
  AbsentOk: "Excused absence",
  AbsentMiss: "Unexcused absence",
  AbsentLate: "Late arrival",
  AbsentSchool: "School event",
  AbsentSoon: "Left early",
  DistanceTeaching: "Distance teaching",
};

export const getAbsenceKey = (date: string, hourId: number) => `${date}:${hourId}`;

export function parseAbsences(data: StudentTimetableResponse): Absences {
  const absences: Absences = new Map();
  for (const day of data.Days) {
    for (const { AbsentType: type, AbsentKindId, Minutes, Notice, HourIndex } of day.Absences) {
      if (type === "NoAbsent" || !(type in LABELS)) continue;
      const kinds = data.AbsentTypeOptions.find((option) => option.AbsentType === type)?.AbsentKinds;
      const reason = kinds?.find((kind) => kind.Id === AbsentKindId)?.Name;
      // 0 minutes means that the teacher didn't write down how late it was
      const label = type === "AbsentLate" && Minutes > 0 ? `${LABELS[type]} (${Minutes} min)` : LABELS[type];
      // Despite its name, HourIndex is the ID of the hour and not the lesson number.
      absences.set(getAbsenceKey(day.Date.slice(0, 10), HourIndex), {
        type,
        description: [label, reason, Notice?.trim()].filter(Boolean).join(" · "),
      });
    }
  }
  return absences;
}

let student: { token: string | null; id: Promise<string> } | null = null;

// Every week needs the student ID, so only ask for it once per login.
function getStudentId() {
  const token = getToken();
  if (student?.token !== token) {
    const id = getUser().then((user) => user.UserUID.slice(-5));
    student = { token, id };
    id.catch(() => { student = null; });
  }
  return student!.id;
}

export async function getAbsences(from: string, to: string): Promise<Absences> {
  const id = encodeURIComponent(await getStudentId());
  return parseAbsences(await bakalariGet<StudentTimetableResponse>(`/api/3/timetable/student/${id}?fromDate=${from}&toDate=${to}`));
}
