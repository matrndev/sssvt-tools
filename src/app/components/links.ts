import { faCalendarDays, faClockRotateLeft, faHouse, faListOl, faPercent } from "@fortawesome/free-solid-svg-icons";

export const LINKS = [
  { href: "/", label: "Dashboard", icon: faHouse },
  { href: "/timetable", label: "Timetable", icon: faCalendarDays },
  { href: "/bakalari/absence", label: "Absence", icon: faPercent },
  { href: "/bakalari/timetable", label: "Historical Timetable", icon: faClockRotateLeft },
  { href: "/bakalari/grades", label: "Grades", icon: faListOl },
];

export function findLink(path: string) {
  const pathname = path.split("?")[0];
  return LINKS.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`));
}
