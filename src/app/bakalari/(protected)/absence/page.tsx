import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { RoomInfo } from "@/lib/timetable";
import { getSchoolEvents } from "@/lib/school-events";
import { getRoomInfo } from "@/lib/timetable-data";
import AbsenceOverview from "./absence-overview";

export const metadata: Metadata = { title: "Absence | SSSVT Tools" };

export default async function AbsencePage() {
  await connection();
  const [events, roomInfo] = await Promise.all([
    getSchoolEvents().catch(() => {
      console.error("Could not load school events for the absence page.");
      return [];
    }),
    // Only adds the room colors
    getRoomInfo().catch((): RoomInfo => {
      console.error("Could not load room info for the absence page.");
      return { homeClassrooms: {}, computerRooms: [] };
    }),
  ]);

  return (
    <main className="mx-auto w-full max-w-300 flex-1 px-4 pt-8 pb-20 sm:px-8">
      <Suspense><AbsenceOverview events={events} roomInfo={roomInfo} /></Suspense>
    </main>
  );
}
