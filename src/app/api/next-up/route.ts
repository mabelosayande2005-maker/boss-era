import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const norm = (d: unknown) =>
  d == null ? null : d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);

export async function GET() {
  try {
    const sql = getDb();

    const [pots, projectRows, projectItems, openItems, clients] = await Promise.all([
      sql`SELECT name, deadline FROM mp_pots WHERE deadline IS NOT NULL ORDER BY deadline ASC`.catch(() => []),
      sql`SELECT end_date FROM mp_project ORDER BY id ASC LIMIT 1`.catch(() => []),
      sql`SELECT text, due_date FROM mp_project_items WHERE due_date IS NOT NULL AND completed = FALSE ORDER BY due_date ASC`.catch(() => []),
      sql`SELECT text, due_date FROM mp_open_items WHERE due_date IS NOT NULL AND completed = FALSE ORDER BY due_date ASC`.catch(() => []),
      sql`SELECT name, subject, session_day, session_time, is_active FROM tutoring_clients WHERE is_active = TRUE AND session_day IS NOT NULL ORDER BY name ASC`.catch(() => []),
    ]);

    type UpcomingItem = { label: string; date: string; type: string };
    const upcoming: UpcomingItem[] = [];

    for (const p of pots) {
      const d = norm(p.deadline);
      if (d) upcoming.push({ label: `${p.name} pot deadline`, date: d, type: "pot" });
    }
    if (projectRows.length > 0) {
      const d = norm(projectRows[0].end_date);
      if (d) upcoming.push({ label: "90-day review", date: d, type: "review" });
    }
    for (const pi of projectItems) {
      const d = norm(pi.due_date);
      if (d) upcoming.push({ label: pi.text, date: d, type: "checklist" });
    }
    for (const oi of openItems) {
      const d = norm(oi.due_date);
      if (d) upcoming.push({ label: oi.text, date: d, type: "open" });
    }

    upcoming.sort((a, b) => a.date.localeCompare(b.date));

    const tutorClients = clients.map(c => ({
      name: c.name,
      subject: c.subject,
      session_day: c.session_day,
      session_time: c.session_time,
    }));

    return NextResponse.json({ upcoming: upcoming.slice(0, 4), tutorClients });
  } catch (e) {
    console.error("[next-up GET]", e);
    return NextResponse.json({ upcoming: [], tutorClients: [] });
  }
}
