import type { Metadata } from "next";

export const metadata: Metadata = { title: "Historical Timetable | SSSVT Tools" };

export default function BakalariTimetablePage() {
  return (
    <main className="mx-auto w-full max-w-300 flex-1 px-4 py-8 sm:px-8">
      <h1 className="text-lg font-medium text-slate-200">Historical Timetable</h1>
    </main>
  );
}
