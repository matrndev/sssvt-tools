import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faExclamation, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { getLimitLevel, type SubjectStats } from "./lessons";

const percent = new Intl.NumberFormat("en-GB", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

// By getLimitLevel
const LEVELS = [
  { className: "text-slate-200", icon: null, label: "" },
  { className: "text-yellow-300", icon: faExclamation, label: "Over 20%" },
  { className: "text-red-400", icon: faTriangleExclamation, label: "Over 30%" },
];

export function AbsenceShare({ share }: { share: number }) {
  const { className, icon, label } = LEVELS[getLimitLevel(share)];
  return (
    <span title={label || undefined} className={`flex items-center justify-end gap-1.5 whitespace-nowrap tabular-nums ${className}`}>
      {icon && <><FontAwesomeIcon icon={icon} aria-hidden="true" className="size-3" /><span className="sr-only">{label}: </span></>}
      {percent.format(share)}
    </span>
  );
}

const HELP_ID = "can-miss-help";

// `missable` adds a column with the counts from getMissableCounts. `until` is the last day they include.
export default function SubjectTable({ subjects, missable }: { subjects: SubjectStats[]; missable?: { counts: Map<string, number>; until: string } }) {
  if (subjects.length === 0) return <p className="px-4 py-12 text-center text-sm text-slate-400">No lessons yet</p>;

  return (
    <>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-slate-400">
          <tr>
            <th scope="col" className="py-2 pr-1.5 pl-3 font-normal sm:pr-2 sm:pl-4">Subject</th>
            <th scope="col" className="px-1.5 py-2 text-right font-normal sm:px-2">Missed</th>
            <th scope="col" className="px-1.5 py-2 text-right font-normal last:pr-3 sm:px-2 sm:last:pr-4">Absence</th>
            {missable && (
              <th scope="col" className="py-2 pr-3 pl-1.5 text-right sm:pr-4 sm:pl-2 font-normal">
                <button type="button" popoverTarget={HELP_ID}
                  className="cursor-help whitespace-nowrap rounded underline decoration-dotted underline-offset-4 transition-colors hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400">
                  Can miss
                </button>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {subjects.map(({ id, name, missed, planned, total, share }) => (
            <tr key={id} className="border-t border-slate-800">
              {/* Bakaláři's names are Czech. Long words may break, so that the numbers always fit on a phone. */}
              <th scope="row" lang="cs" className="py-2.5 pr-1.5 pl-3 font-normal wrap-anywhere hyphens-auto text-slate-200 sm:pr-2 sm:pl-4">{name}</th>
              <td className="px-1.5 py-2.5 text-right whitespace-nowrap sm:px-2 text-slate-400 tabular-nums">
                {missed}{planned > 0 && <span title="Planned"> + {planned}</span>} / {total}
              </td>
              <td className="px-1.5 py-2.5 text-right last:pr-3 sm:px-2 sm:last:pr-4"><AbsenceShare share={share} /></td>
              {missable && <td className="py-2.5 pr-3 pl-1.5 text-right sm:pr-4 sm:pl-2 text-slate-200 tabular-nums">{missable.counts.get(id)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {missable && (
        <div id={HELP_ID} popover="auto" role="dialog" aria-label="Can miss"
          className="fixed inset-0 m-auto h-fit w-80 max-w-[90vw] rounded-lg border border-slate-700 bg-slate-900 p-4 text-sm text-slate-300 shadow-xl backdrop:bg-black/50">
          <p>How many more lessons you can miss until <span className="text-slate-100">{missable.until}</span> without going over <span className="text-slate-100">20%</span>. Selected Prefire Sequences already count as missed.</p>
          <p className="mt-2">A negative number is how many lessons you are over.</p>
          <button type="button" popoverTarget={HELP_ID} popoverTargetAction="hide"
            className="mt-4 min-h-9 cursor-pointer rounded-lg border border-slate-600 px-3 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400">Close</button>
        </div>
      )}
    </>
  );
}
