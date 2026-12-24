import { formatDay } from "../timetable/week";
import { getLateLimit, type Absence } from "./lessons";

function LateGauge({ count }: { count: number }) {
  const limit = getLateLimit(count);
  const exceeded = Array.from({ length: (limit - 4) / 5 }, (_, index) => 4 + 5 * index);
  const color = exceeded.length > 0 ? "stroke-red-500" : count === limit ? "stroke-yellow-400" : "stroke-blue-500";
  // A half circle from left to right
  const arc = "M 14 100 A 86 86 0 0 1 186 100";

  return (
    <div className="flex flex-col items-center">
      <svg role="img" aria-label={`Late arrivals: ${count} of ${limit}`} viewBox="0 0 200 108" className="w-52">
        <path d={arc} fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-slate-800" />
        {count > 0 && <path d={arc} fill="none" strokeWidth="14" strokeLinecap="round" pathLength={limit} strokeDasharray={`${count} ${limit}`} className={color} />}
        <text x="100" y="78" textAnchor="middle" className="fill-slate-100 text-4xl font-medium">{count}<tspan className="fill-slate-400 text-xl"> / {limit}</tspan></text>
        <text x="100" y="100" textAnchor="middle" className="fill-slate-400 text-xs">Late arrivals</text>
      </svg>
      {exceeded.length > 0 && <p className="mt-2 text-xs text-red-400">Exceeded {exceeded.join(", ")}</p>}
    </div>
  );
}

export default function LateArrivals({ absences }: { absences: Absence[] }) {
  const late = absences.filter(({ type }) => type === "AbsentLate")
    .sort((a, b) => b.date.localeCompare(a.date) || b.period - a.period);
  const hasNotes = late.some(({ note }) => note);

  return (
    <div className="mt-4 flex flex-col items-center gap-x-8 gap-y-4 rounded-lg border border-slate-800 bg-slate-900/30 p-4 sm:flex-row sm:items-start">
      <LateGauge count={late.length} />
      {late.length > 0 && (
        <div className="w-full min-w-0 flex-1 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr>
                {["Date", "Lesson", "Late by", "Reason", ...hasNotes ? ["Note"] : []].map((label) => (
                  <th key={label} scope="col" className="px-2 py-2 font-normal whitespace-nowrap">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {late.map(({ date, period, subject, minutes, reason, note }) => (
                <tr key={`${date}:${period}`} className="border-t border-slate-800 text-slate-200">
                  <td className="px-2 py-2.5 whitespace-nowrap"><time dateTime={date}>{formatDay(date)}</time></td>
                  <td className="px-2 py-2.5 whitespace-nowrap">{period}. {subject}</td>
                  <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">{minutes > 0 ? `${minutes} min` : <span className="text-slate-500">Not recorded</span>}</td>
                  <td className="px-2 py-2.5">{reason ?? <span className="text-slate-500">Not given</span>}</td>
                  {hasNotes && <td className="px-2 py-2.5 wrap-anywhere">{note}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
