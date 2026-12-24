"use client";

import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import type { TimetableFilterMode } from "@/lib/timetable-filters";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCheck, faChevronDown, faD, faMinus, faN, faO, faP, faRightLeft, faSlash, faSliders, faUtensils, faUserXmark, faXmark, type IconDefinition } from "@fortawesome/free-solid-svg-icons"
import {
  buildTimetableGrid,
  PERIODS,
  WEEKDAYS,
  getGroupColor,
  getLunchDescription,
  getSubjectLabel,
  getTeacherConflictDescription,
  type AbsenceType,
  type TimetableDay,
  type TimetableLesson,
  type TimetableView,
} from "@/lib/timetable";

type TimetableProps = {
  title: string;
  lessons: TimetableLesson[];
  view?: TimetableView;
  filterMode?: TimetableFilterMode;
  showToolbar?: boolean;
  showSubstitutions?: boolean;
  onToggleSubstitutions?: () => void;
  substitutionsPending?: boolean;
  classTeacher?: string | null;
  homeClassroom?: string | null;
  // Monday to Friday of a specific week. Without it, the timetable has no dates.
  days?: (TimetableDay | null)[];
  // Whether rooms, teachers and classes link to the timetable filtered by them
  linkFilters?: boolean;
  currentTime?: boolean;
  // Leaves out the outer border and margin, for use inside another box
  embedded?: boolean;
  // Shorter rows
  compact?: boolean;
  // Offers coloring lessons by absence. Only useful when the lessons have absences.
  absenceSwitch?: boolean;
  selection?: LessonSelection;
};

export type LessonSelection = {
  // undefined for lessons that can't be selected
  isSelected: (lesson: TimetableLesson) => boolean | undefined;
  onChange: (lessons: TimetableLesson[], isSelected: boolean) => void;
};

// Selects lessons with a click, or several by dragging a mouse over them. The first lesson decides
// whether the drag selects or deselects. Touch only taps, because dragging scrolls the timetable.
function useLessonSelection(selection: LessonSelection | undefined) {
  const dragSelects = useRef<boolean | null>(null);
  const isMouse = useRef(false);
  if (!selection) return null;
  const { isSelected, onChange } = selection;

  return {
    isSelected,
    getLessonHandlers: (lesson: TimetableLesson) => ({
      onPointerDown: (event: PointerEvent) => {
        isMouse.current = event.pointerType === "mouse";
        if (!isMouse.current || event.button !== 0) return;
        dragSelects.current = !isSelected(lesson);
        onChange([lesson], dragSelects.current);
      },
      onPointerEnter: (event: PointerEvent) => {
        // The button can be released anywhere, also outside of the window
        if (event.buttons !== 1) dragSelects.current = null;
        if (dragSelects.current !== null && isSelected(lesson) !== dragSelects.current) onChange([lesson], dragSelects.current);
      },
      onClick: (event: { detail: number }) => {
        // Mouse clicks were already handled when the button was pressed. Keyboard clicks have no detail.
        if (event.detail === 0 || !isMouse.current) onChange([lesson], !isSelected(lesson));
      },
    }),
    getDay: (lessons: TimetableLesson[]) => {
      const selectable = lessons.filter((lesson) => isSelected(lesson) !== undefined);
      if (selectable.length === 0) return null;
      const isDaySelected = selectable.every(isSelected);
      return { isSelected: isDaySelected, onClick: () => onChange(selectable, !isDaySelected) };
    },
  };
}

const shortDate = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Prague",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function timeInMinutes(time: string) {
  const [hours, minutes, seconds = 0] = time.split(":").map(Number);
  return hours * 60 + minutes + seconds / 60;
}

function CurrentTimeIndicator() {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const updateTime = () => setTime(clock.format(new Date()));
    const initialUpdate = window.setTimeout(updateTime, 0);
    const interval = window.setInterval(updateTime, 1000);
    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, []);

  if (time === null) return null;
  const minutes = timeInMinutes(time);
  if (minutes < timeInMinutes(PERIODS[0][0]) || minutes > timeInMinutes(PERIODS[PERIODS.length - 1][1])) return null;

  // keep the marker at the next lesson edge for breaks
  const periodIndex = PERIODS.findIndex(([, end]) => minutes <= timeInMinutes(end));
  const [start, end] = PERIODS[periodIndex];
  const progress = Math.max(0, (minutes - timeInMinutes(start)) / (timeInMinutes(end) - timeInMinutes(start)));
  const position = (periodIndex + progress) / PERIODS.length * 100;

  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 left-12 z-30 overflow-hidden sm:left-14">
      <div
        role="img"
        aria-label={`Current time: ${time.slice(0, 5)}`}
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-red-500/60"
        style={{ left: `${position}%` }}
      />
    </div>
  );
}

// The same symbols and similar colors as in Bakaláři
export const ABSENCE_CHIPS: Record<AbsenceType, { icon: IconDefinition; className: string }> = {
  Absent: { icon: faSlash, className: "bg-sky-600" },
  AbsentOk: { icon: faXmark, className: "bg-green-600" },
  AbsentMiss: { icon: faN, className: "bg-red-600" },
  AbsentLate: { icon: faP, className: "bg-orange-700" },
  AbsentSchool: { icon: faMinus, className: "bg-lime-600" },
  AbsentSoon: { icon: faO, className: "bg-amber-500" },
  DistanceTeaching: { icon: faD, className: "bg-teal-500" },
};

// Unlike the chips, whole lessons need colors that can't be mixed up. Bakaláři's green, lime and teal,
// or red and orange, are too close to each other, also for color blind people.
const ABSENCE_BACKGROUNDS: Record<AbsenceType, string> = {
  Absent: "bg-blue-600 text-white",
  AbsentOk: "bg-green-700 text-white",
  AbsentMiss: "bg-red-600 text-white",
  AbsentLate: "bg-orange-400 text-slate-950",
  AbsentSchool: "bg-yellow-300 text-slate-950",
  AbsentSoon: "bg-pink-400 text-slate-950",
  DistanceTeaching: "bg-cyan-300 text-slate-950",
};

// The normal chip colors are see-through, so they would be unreadable on the vibrant backgrounds.
const NEUTRAL_CHIP = "bg-slate-950/75 text-white";

function getLessonBackground(lesson: TimetableLesson, highlightConflict: boolean, colorAbsences: boolean) {
  if (highlightConflict) return "bg-red-900 text-white";
  if (colorAbsences && lesson.absence) return ABSENCE_BACKGROUNDS[lesson.absence.type];
  // While coloring absences, substitutions have a chip instead
  if (lesson.isSubstitution && !colorAbsences) return "bg-yellow-500/30";
  if (lesson.isVoluntary) return "bg-cyan-800/50";
  return lesson.subject === "oběd" || (lesson.subject === "" && !lesson.isSubstitution) ? "bg-slate-900" : "bg-slate-800";
}

function FilterLink({ href, title, className, children }: {
  href: string | null;
  title?: string;
  className: string;
  children: ReactNode;
}) {
  if (href === null) return <span title={title} className={className}>{children}</span>;
  return <Link href={href} prefetch={false} title={title} className={`hover:underline ${className}`}>{children}</Link>;
}

function getLessonTitle(lesson: TimetableLesson) {
  if (lesson.isCancelled) return lesson.substitutionNote || "Cancelled lesson";
  if (lesson.isSubstitution) return lesson.substitutionNote || "Changed lesson";
  if (lesson.isVoluntary) return `${lesson.subjectName || lesson.subject} (voluntary)`;
  return lesson.subjectName || undefined;
}

export default function Timetable({
  title,
  lessons,
  view = "class",
  filterMode = "easy",
  showToolbar = false,
  showSubstitutions = true,
  onToggleSubstitutions,
  substitutionsPending = false,
  days,
  linkFilters = true,
  currentTime = true,
  embedded = false,
  compact = false,
  absenceSwitch = false,
  selection,
}: TimetableProps) {
  const [highlightSubjects, setHighlightSubjects] = useState(true);
  const [highlightConflicts, setHighlightConflicts] = useState(false);
  const [showCurrentTime, setShowCurrentTime] = useState(true);
  const [colorAbsences, setColorAbsences] = useState(false);
  const [toolbarExpanded, setToolbarExpanded] = useState(false);
  const [hoveredSubject, setHoveredSubject] = useState<string | null>(null);
  const toolbarOptionsId = useId();
  // While selecting lessons, an outline on others would look like they are selected too
  const shouldHighlightSubjects = highlightSubjects && !selection;
  const shouldHighlightConflicts = filterMode === "advanced" && highlightConflicts;
  const grid = buildTimetableGrid(lessons);
  const lessonSelection = useLessonSelection(selection);
  const filterHref = (key: "teacher" | "room" | "class", value: string) => {
    if (!linkFilters) return null;
    const params = new URLSearchParams({ [key]: value });
    if (filterMode === "advanced") params.set("mode", "advanced");
    if (!showSubstitutions) params.set("substitutions", "false");
    return `?${params}`;
  };

  return (
    <div className={`min-w-0 w-full max-w-full overflow-hidden ${embedded ? "" : "mt-4 rounded-lg border border-slate-500 sm:mt-8"}`}>
      {showToolbar && (
        <div className="border-b border-slate-500 bg-slate-500/30">
          <button type="button" aria-expanded={toolbarExpanded} aria-controls={toolbarOptionsId}
            onClick={() => setToolbarExpanded((expanded) => !expanded)}
            className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 text-left text-sm text-slate-200 transition-colors hover:bg-slate-500/20 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400 sm:hidden">
            <span className="inline-flex items-center gap-2">
              <FontAwesomeIcon icon={faSliders} aria-hidden="true" className="size-3.5 text-slate-400" />
              Timetable options
            </span>
            
            <FontAwesomeIcon icon={faChevronDown} aria-hidden="true"
              className={`size-3 text-slate-400 transition-transform motion-reduce:transition-none ${toolbarExpanded ? "rotate-180" : ""}`} />
          </button>
          <div id={toolbarOptionsId}
            className={`${toolbarExpanded ? "flex" : "hidden"} flex-col gap-1 border-t border-slate-500 px-3 py-1 sm:flex sm:min-h-9 sm:flex-row sm:flex-wrap sm:justify-end sm:gap-x-3 sm:border-t-0 sm:px-4 sm:py-0`}>
          {onToggleSubstitutions && <button type="button" role="switch" aria-checked={showSubstitutions}
            disabled={substitutionsPending} onClick={onToggleSubstitutions}
            className="group/substitutions inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400 disabled:cursor-wait disabled:opacity-60 sm:mr-auto sm:min-h-9 sm:w-auto sm:justify-start sm:text-sm">
            <span>Show substitutions</span>
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${showSubstitutions ? "bg-yellow-400/60 group-hover/substitutions:bg-yellow-400/70" : "bg-slate-700 group-hover/substitutions:bg-slate-600"}`}>
              <span className={`size-4 rounded-full bg-slate-200 transition-transform motion-reduce:transition-none ${showSubstitutions ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>}
          {filterMode === "advanced" && <button title="Highlights a lesson if its teacher is in more than one room at the same time" type="button" role="switch" aria-checked={shouldHighlightConflicts}
            onClick={() => setHighlightConflicts((enabled) => !enabled)}
            className="group/conflicts inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400 sm:min-h-9 sm:w-auto sm:justify-start sm:text-sm">
            <span>Highlight teacher conflicts</span>
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${shouldHighlightConflicts ? "bg-red-400/60 group-hover/conflicts:bg-red-400/70" : "bg-slate-700 group-hover/conflicts:bg-slate-600"}`}>
              <span className={`size-4 rounded-full bg-slate-200 transition-transform motion-reduce:transition-none ${shouldHighlightConflicts ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>}
          {currentTime && <button title="Display a red bar indicating the current time" type="button" role="switch" aria-checked={showCurrentTime}
            onClick={() => setShowCurrentTime((enabled) => !enabled)}
            className="group/time inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400 sm:min-h-9 sm:w-auto sm:justify-start sm:text-sm">
            <span>Show current time</span>
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${showCurrentTime ? "bg-blue-400/60 group-hover/time:bg-blue-400/70" : "bg-slate-700 group-hover/time:bg-slate-600"}`}>
              <span className={`size-4 rounded-full bg-slate-200 transition-transform motion-reduce:transition-none ${showCurrentTime ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>}
          {absenceSwitch && <button title="Color lessons by your absence instead of by substitutions" type="button" role="switch" aria-checked={colorAbsences}
            onClick={() => setColorAbsences((enabled) => !enabled)}
            className="group/absences inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400 sm:min-h-9 sm:w-auto sm:justify-start sm:text-sm">
            <span>Color by absence</span>
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${colorAbsences ? "bg-blue-400/60 group-hover/absences:bg-blue-400/70" : "bg-slate-700 group-hover/absences:bg-slate-600"}`}>
              <span className={`size-4 rounded-full bg-slate-200 transition-transform motion-reduce:transition-none ${colorAbsences ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>}
          <button type="button" role="switch" aria-checked={highlightSubjects}
            onClick={() => setHighlightSubjects((enabled) => !enabled)}
            className="group/highlight inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400 sm:min-h-9 sm:w-auto sm:justify-start sm:text-sm">
            <span>Highlight on hover</span>
            <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${highlightSubjects ? "bg-blue-400/60 group-hover/highlight:bg-blue-400/70" : "bg-slate-700 group-hover/highlight:bg-slate-600"}`}>
              <span className={`size-4 rounded-full bg-slate-200 transition-transform motion-reduce:transition-none ${highlightSubjects ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>
          </div>
        </div>
      )}
      <div className="min-w-0 w-full max-w-full overflow-x-auto overscroll-x-contain text-center" role="region" aria-label={title} tabIndex={0}>
        <div className="relative isolate min-w-212 sm:min-w-232">
        {currentTime && showCurrentTime && <CurrentTimeIndicator />}
        <table className={`bg-slate-900 w-full table-fixed border-separate border-spacing-0 text-center text-sm sm:text-base ${selection ? "select-none" : ""}`}>
          <thead className={"bg-slate-700"}>
            <tr>
                <th scope="col" className="sticky left-0 z-40 w-12 border-slate-500 border-r bg-slate-700 sm:w-14">
                  <span className="sr-only">Day</span>
                </th>
                {PERIODS.map(([start, end], index) => (
                    <th scope="col" key={start} className="border-r border-slate-500 px-1 py-1 text-center last:border-r-0 sm:px-2 sm:py-2">
                        <span className={"block"}>{index + 1}.</span>
                        <span className="block whitespace-nowrap text-[10px] font-light tabular-nums sm:text-xs"><time>{start}</time> – <time>{end}</time></span>
                    </th>
                ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((day, dayIndex) => {
              const daySelection = lessonSelection?.getDay(day.flat());
              return <tr key={WEEKDAYS[dayIndex]}>
                <th scope="row" className="sticky left-0 z-40 border-r border-slate-500 border-t bg-slate-700 text-xs sm:text-sm">
                  {WEEKDAYS[dayIndex]}
                  {days?.[dayIndex] && <time dateTime={days[dayIndex].date} className="block whitespace-nowrap text-[10px] font-light sm:text-xs">{shortDate.format(new Date(days[dayIndex].date))}</time>}
                  {daySelection && (
                    <button type="button" aria-pressed={daySelection.isSelected} aria-label={`${WEEKDAYS[dayIndex]}, whole day`} title={daySelection.isSelected ? "Deselect the whole day" : "Select the whole day"}
                      onClick={daySelection.onClick}
                      className="absolute inset-0 cursor-pointer transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-300" />
                  )}
                </th>
                {days?.[dayIndex]?.note && day.every((cell) => cell.length === 0) ? (
                  <td colSpan={PERIODS.length} className={`border-t border-slate-500 text-sm text-slate-400 ${compact ? "h-20 sm:h-22" : "h-24 sm:h-28"}`}>{days[dayIndex].note}</td>
                ) : day.map((cell, periodIndex) => (
                  <td key={periodIndex} className={"border-r border-t border-slate-500 p-0 align-top last:border-r-0"}>
                      <div
                        className={`grid auto-rows-fr divide-slate-600 divide-y divide-dashed ${compact ? "[--lesson-height:2.5rem] sm:[--lesson-height:2.75rem]" : "[--lesson-height:3rem] sm:[--lesson-height:3.5rem]"}`}
                        style={{ height: `calc(${Math.max(2, ...day.map((lessons) => lessons.length))} * var(--lesson-height))` }}
                        aria-label={cell.length === 0 ? "No lesson" : undefined}
                      >
                        {cell.map((lesson) => {
                          const isSelected = lessonSelection?.isSelected(lesson);
                          const isVibrant = isSelected || (colorAbsences && lesson.absence !== undefined);
                          return <div key={lesson.id}
                            title={getLessonTitle(lesson)}
                            onPointerEnter={(event) => {
                              if (event.pointerType !== "touch") {
                                setHoveredSubject(shouldHighlightSubjects && lesson.subject.trim() && lesson.subject !== "oběd" ? lesson.subject : null);
                              }
                            }}
                            onPointerLeave={() => setHoveredSubject(null)}
                            onPointerCancel={() => setHoveredSubject(null)}
                            className={`relative flex min-h-0 flex-col items-center justify-center px-1 pt-3 pb-1 text-sm sm:px-2 ${lesson.subject === "oběd" ? "sm:pt-3" : "sm:pt-1"} ${isSelected ? "bg-blue-600 text-white" : getLessonBackground(lesson, shouldHighlightConflicts && lesson.teacherConflicts.length > 0, colorAbsences)} ${selection && isSelected === undefined ? "opacity-50" : ""}`}>
                            {lessonSelection && isSelected !== undefined && (
                              <button type="button" aria-pressed={isSelected}
                                aria-label={`${lesson.subjectName || getSubjectLabel(lesson)}, ${WEEKDAYS[dayIndex]}, lesson ${lesson.period}`}
                                {...lessonSelection.getLessonHandlers(lesson)}
                                className="absolute inset-0 z-20 cursor-pointer transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-300" />
                            )}
                            {isSelected && (
                              <FontAwesomeIcon icon={faCheck} aria-hidden="true" className="absolute bottom-1.5 left-1.5 size-2.5 sm:size-3" />
                            )}
                            {lesson.isSubstitution && <span className="sr-only">{lesson.isCancelled ? "Cancelled lesson" : "Substitution"}{lesson.substitutionNote ? `: ${lesson.substitutionNote} ` : ""}. </span>}
                            {lesson.isVoluntary && <span className="sr-only">Voluntary lesson. </span>}
                            {shouldHighlightConflicts && lesson.teacherConflicts.length > 0 && <>
                              <button type="button" popoverTarget={`conflict-${lesson.id}`}
                                title={getTeacherConflictDescription(lesson.teacherConflicts)}
                                aria-label={getTeacherConflictDescription(lesson.teacherConflicts)}
                                className="absolute right-1 bottom-1 z-20 inline-flex cursor-pointer items-center rounded bg-red-600/40 p-0.5 text-[9px] leading-3 transition-colors hover:bg-red-600/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 sm:text-[11px]">
                                <FontAwesomeIcon icon={faUserXmark} aria-hidden="true" />
                              </button>
                              <div id={`conflict-${lesson.id}`} popover="auto"
                                className="fixed inset-0 m-auto h-fit max-h-[80vh] w-80 max-w-[90vw] overflow-auto rounded-lg border border-red-300 bg-slate-950 p-4 text-left text-sm text-white shadow-xl backdrop:bg-black/30">
                                <p className="font-semibold">Teacher conflict: {lesson.teacherName || lesson.teacher}</p>
                                <p className="mt-2">{getTeacherConflictDescription(lesson.teacherConflicts)}</p>
                                {lesson.isSubstitution && <p className="mt-2 text-yellow-200">Substitution: {lesson.substitutionNote || "Changed lesson"}</p>}
                                <button type="button" popoverTarget={`conflict-${lesson.id}`} popoverTargetAction="hide"
                                  className="mt-3 cursor-pointer rounded border border-slate-500 px-3 py-1 focus-visible:outline-2 focus-visible:outline-blue-400">Close</button>
                              </div>
                            </>}
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-0 z-10 ${shouldHighlightSubjects && hoveredSubject === lesson.subject ? `border-2 ${isVibrant ? "border-current" : "border-blue-400"}` : ""}`}
                            />
                            {lesson.group !== null && (
                              <span title={`Group ${lesson.group}`} className={`absolute top-1 left-1 text-[9px] leading-3 sm:text-[11px] rounded p-0.5 ${isVibrant ? NEUTRAL_CHIP : getGroupColor(lesson.group)}`}>
                                {lesson.group}.
                              </span>
                            )}
                            {lesson.room && (
                                <FilterLink
                                    href={filterHref("room", lesson.room)}
                                    title={lesson.isComputerRoom ? `Computer Room ${lesson.room}` : `Room ${lesson.room}`}
                                    className={`absolute inline-flex items-center gap-1 text-[9px] leading-3 top-1 right-1 sm:text-[11px] rounded p-0.5 ${lesson.requiresRoomTransfer ? "font-bold" : ""} ${isVibrant ? NEUTRAL_CHIP : lesson.room === lesson.homeClassroom ? "bg-purple-600/60 border-purple-600" : lesson.isComputerRoom ? "bg-teal-600/60 border-teal-600" : "bg-gray-600/60 border-gray-600"}`}
                                >
                                    <span>{lesson.room}</span>
                                </FilterLink>
                            )}
                            <p className="leading-4 sm:leading-5">
                              {lesson.subject === "oběd" ? (
                                <>
                                  <FontAwesomeIcon icon={faUtensils} className="text-lg sm:text-xl" /><br/>
                                  <span title={getLunchDescription(lesson.otherLunchClasses)} aria-label={getLunchDescription(lesson.otherLunchClasses)} className="text-[11px] leading-3 sm:text-xs text-slate-300">+{lesson.otherLunchClasses.length}</span>
                                </>
                              ) : (
                                <span className="font-semibold text-base sm:text-lg">{getSubjectLabel(lesson)}</span>
                              )}
                            </p>
                            {lesson.teacher && (
                              <FilterLink
                                className={`text-[11px] leading-3 sm:text-xs sm:leading-4 ${isVibrant ? "" : "text-slate-300"}`}
                                href={filterHref("teacher", lesson.teacher)}
                                title={lesson.teacherName ?? undefined}
                              >
                                {lesson.teacher}
                              </FilterLink>
                            )}
                            {view !== "class" && (
                              <FilterLink
                                    href={filterHref("class", lesson.classCode)}
                                    title={`Class ${lesson.classCode}`}
                                    className="absolute bottom-1 left-1 rounded bg-gray-600/60 p-0.5 text-[9px] leading-3 sm:text-[11px]"
                                >
                                    <span>{lesson.classCode}</span>
                                </FilterLink>
                            )}
                            {colorAbsences && lesson.isSubstitution && (
                              <span title={getLessonTitle(lesson)} aria-hidden="true"
                                className="absolute bottom-1 left-1 inline-flex size-4 items-center justify-center rounded bg-slate-950/75 text-[9px] text-yellow-300 sm:size-4.5 sm:text-[11px]">
                                <FontAwesomeIcon icon={faRightLeft} />
                              </span>
                            )}
                            {lesson.absence && (
                              <span title={lesson.absence.description}
                                className={`absolute right-1 bottom-1 inline-flex size-4 items-center justify-center rounded text-[10px] text-white sm:size-4.5 sm:text-xs ${colorAbsences ? NEUTRAL_CHIP : ABSENCE_CHIPS[lesson.absence.type].className}`}>
                                {/* Bakaláři's slash leans the other way */}
                                <FontAwesomeIcon icon={ABSENCE_CHIPS[lesson.absence.type].icon} flip={lesson.absence.type === "Absent" ? "horizontal" : undefined} aria-hidden="true" />
                                <span className="sr-only">{lesson.absence.description}</span>
                              </span>
                            )}
                            {/* {lesson.isComputerRoom && (
                              <span title="Computer room" className="absolute bottom-1 right-1 inline-flex h-4 items-center rounded bg-yellow-600/40 p-0.5 text-[9px] leading-3 sm:text-[11px]">
                                <FontAwesomeIcon icon={faTriangleExclamation} aria-hidden="true" />
                                <span className="sr-only">Computer room</span>
                              </span>
                            )} */}
                          </div>;
                        })}
                      </div>
                  </td>
                ))}
              </tr>;
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
