import "server-only";

import { getPool } from "./db";

// Dates are YYYY-MM-DD strings, and `end` is the last day of the event.
export type SchoolEvent = { name: string; start: string; end: string };

// Only named events have a meaning that doesn't change from year to year.
export async function getSchoolEvents(): Promise<SchoolEvent[]> {
  const { rows } = await getPool().query<SchoolEvent>(`
    SELECT name, to_char(event_start, 'YYYY-MM-DD') AS start, to_char(event_end, 'YYYY-MM-DD') AS "end"
    FROM public.events
    WHERE name IS NOT NULL
    ORDER BY event_start, id
  `);
  return rows;
}
