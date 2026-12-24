import type { AbsenceType, LessonAbsence } from "@/lib/timetable";
import { bakalariGet, getToken, getUser, type BakalariUser } from "../../client";

export type StudentTimetableResponse = {
  Days: {
    Date: string;
    Absences: {
      AbsentType: AbsenceType | "NoAbsent";
      AbsentKindId: string | null;
      Minutes: number;
      Notice: string | null;
      // Despite its name, this is the ID of the hour and not the lesson number.
      HourIndex: number;
      Subject: { Id: string; Abbrev: string; Name: string } | null;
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

export const isAbsence = (type: string): type is AbsenceType => type in LABELS;

export function getAbsenceReason(data: StudentTimetableResponse, type: AbsenceType, kindId: string | null) {
  const kinds = data.AbsentTypeOptions.find((option) => option.AbsentType === type)?.AbsentKinds;
  return kinds?.find((kind) => kind.Id === kindId)?.Name;
}

export function parseAbsences(data: StudentTimetableResponse): Absences {
  const absences: Absences = new Map();
  for (const day of data.Days) {
    for (const { AbsentType: type, AbsentKindId, Minutes, Notice, HourIndex } of day.Absences) {
      if (!isAbsence(type)) continue;
      const reason = getAbsenceReason(data, type, AbsentKindId);
      // 0 minutes means that the teacher didn't write down how late it was
      const label = type === "AbsentLate" && Minutes > 0 ? `${LABELS[type]} (${Minutes} min)` : LABELS[type];
      absences.set(getAbsenceKey(day.Date.slice(0, 10), HourIndex), {
        type,
        description: [label, reason, Notice?.trim()].filter(Boolean).join(" · "),
      });
    }
  }
  return absences;
}

let student: { token: string | null; user: Promise<BakalariUser> } | null = null;

// Every week needs the student ID, so only ask for it once per login.
export function getStudent() {
  const token = getToken();
  if (student?.token !== token) {
    const user = getUser();
    student = { token, user };
    user.catch(() => { student = null; });
  }
  return student!.user;
}

export async function getStudentTimetable(from: string, to: string) {
  const id = encodeURIComponent((await getStudent()).UserUID.slice(-5));
  return bakalariGet<StudentTimetableResponse>(`/api/3/timetable/student/${id}?fromDate=${from}&toDate=${to}`);
}

export const getAbsences = async (from: string, to: string): Promise<Absences> => parseAbsences(await getStudentTimetable(from, to));
