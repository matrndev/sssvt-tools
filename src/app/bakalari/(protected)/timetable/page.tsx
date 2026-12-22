import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { RoomInfo } from "@/lib/timetable";
import { getRoomInfo } from "@/lib/timetable-data";
import HistoricalTimetable from "./historical-timetable";

export const metadata: Metadata = { title: "Historical Timetable | SSSVT Tools" };

export default async function BakalariTimetablePage() {
  await connection();
  // Our database only adds the room colors. The timetable itself works without it.
  const roomInfo = await getRoomInfo().catch((): RoomInfo => {
    console.error("Could not load room info for the historical timetable.");
    return { homeClassrooms: {}, computerRooms: [] };
  });

  return (
    <main className="mx-auto w-full max-w-300 flex-1 px-4 py-8 sm:px-8">
      <h1 className="text-lg font-medium text-slate-200">Historical Timetable</h1>
      <Suspense><HistoricalTimetable roomInfo={roomInfo} /></Suspense>
    </main>
  );
}
