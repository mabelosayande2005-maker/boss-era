import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const norm = (d: unknown) =>
  d == null ? null : d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);

async function ensureTables() {
  const sql = getDb();
  await sql`CREATE TABLE IF NOT EXISTS mp_overview (
    id    SERIAL PRIMARY KEY,
    key   TEXT UNIQUE NOT NULL,
    value TEXT
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_priorities (
    id         SERIAL PRIMARY KEY,
    text       TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_timeline (
    id         SERIAL PRIMARY KEY,
    label      TEXT NOT NULL,
    subtitle   TEXT,
    content    TEXT,
    sort_order INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_pots (
    id            SERIAL PRIMARY KEY,
    name          TEXT NOT NULL,
    rule          TEXT,
    target_amount NUMERIC(12,2),
    saved_amount  NUMERIC(12,2) DEFAULT 0,
    sort_order    INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_trips (
    id           SERIAL PRIMARY KEY,
    destination  TEXT NOT NULL,
    period       TEXT,
    budget_total NUMERIC(10,2),
    notes        TEXT,
    sort_order   INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_rules (
    id         SERIAL PRIMARY KEY,
    category   TEXT NOT NULL,
    rule_text  TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_project (
    id         SERIAL PRIMARY KEY,
    title      TEXT,
    start_date DATE,
    end_date   DATE
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_project_items (
    id         SERIAL PRIMARY KEY,
    text       TEXT NOT NULL,
    completed  BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_open_items (
    id         SERIAL PRIMARY KEY,
    text       TEXT NOT NULL,
    completed  BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_ideas (
    id         SERIAL PRIMARY KEY,
    text       TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
  )`;
  await sql`ALTER TABLE mp_pots ADD COLUMN IF NOT EXISTS monthly_target NUMERIC(10,2)`;
  await sql`ALTER TABLE mp_pots ADD COLUMN IF NOT EXISTS deadline DATE`;
  await sql`CREATE TABLE IF NOT EXISTS mp_pot_deposits (
    id           SERIAL PRIMARY KEY,
    pot_id       INTEGER REFERENCES mp_pots(id) ON DELETE CASCADE,
    amount       NUMERIC(10,2) NOT NULL,
    deposit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    note         TEXT,
    created_at   TIMESTAMP DEFAULT NOW()
  )`;
  await sql`ALTER TABLE mp_project_items ADD COLUMN IF NOT EXISTS due_date DATE`;
  await sql`ALTER TABLE mp_open_items ADD COLUMN IF NOT EXISTS due_date DATE`;
  await sql`CREATE TABLE IF NOT EXISTS mp_monthly_milestones (
    id         SERIAL PRIMARY KEY,
    month      INTEGER NOT NULL,
    year       INTEGER NOT NULL DEFAULT 2027,
    title      TEXT,
    notes      TEXT,
    sort_order INTEGER DEFAULT 0,
    UNIQUE(month, year)
  )`;
  await sql`CREATE TABLE IF NOT EXISTS mp_milestone_tasks (
    id           SERIAL PRIMARY KEY,
    milestone_id INTEGER REFERENCES mp_monthly_milestones(id) ON DELETE CASCADE,
    text         TEXT NOT NULL,
    done_when    TEXT,
    completed    BOOLEAN DEFAULT FALSE,
    sort_order   INTEGER DEFAULT 0
  )`;
}

async function seedData() {
  const sql = getDb();

  for (const [key, value] of [
    ["mission", "Build real income-generating assets so my money works for me, then use them to build schools and a foundation."],
    ["income_note", "Current income is about £1,000 a month at most, so all pot targets start small and grow as income grows."],
  ] as [string, string][]) {
    await sql`INSERT INTO mp_overview (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO NOTHING`;
  }

  const priCount = await sql`SELECT COUNT(*) FROM mp_priorities`;
  if (Number(priCount[0].count) === 0) {
    for (const [text, sort_order] of [
      ["Increase income (tutoring first, then content and extra shifts)", 1],
      ["Japan, China, South Korea and Thailand trip (summer 2028)", 2],
      ["US move (within 3 years)", 3],
      ["Holiday home waits", 4],
    ] as [string, number][]) {
      await sql`INSERT INTO mp_priorities (text, sort_order) VALUES (${text}, ${sort_order})`;
    }
  }

  const tlCount = await sql`SELECT COUNT(*) FROM mp_timeline`;
  if (Number(tlCount[0].count) === 0) {
    const entries: [string, string, string, number][] = [
      ["Year 1 (2027)", "Foundation", "Tutoring is the main engine. Studyglowbiz grows locally. Money pots open. Daily reading. No property purchase. Brooklyn trip in April.", 1],
      ["Years 2–3 (2028–2029)", "Stabilise, invest and move", "Stable tutoring income. Group classes and revision resources. Consistent brand income. Regular investing. Asia trip summer 2028. US move funded and done.", 2],
      ["Year 5 (2031)", "First property", "Decide between a US apartment and a holiday home. Work out full costs first: deposit, purchase costs, furnishing, tax, empty periods, trusted property manager.", 3],
      ["Years 6–9", "Scale", "More properties. A team helping run income streams. School planning starts: land, funding, regulation, staff, curriculum, legal requirements per country.", 4],
      ["Year 10 (2036)", "End state", "Multiple properties. Investment income supporting me monthly. Schools being built.", 5],
    ];
    for (const [label, subtitle, content, sort_order] of entries) {
      await sql`INSERT INTO mp_timeline (label, subtitle, content, sort_order) VALUES (${label}, ${subtitle}, ${content}, ${sort_order})`;
    }
  }

  const potCount = await sql`SELECT COUNT(*) FROM mp_pots`;
  if (Number(potCount[0].count) === 0) {
    const pots: [string, string, number | null, number][] = [
      ["Tax", "Fixed percentage from every self-employed payment, first. Confirm the rate with HMRC or an accountant.", null, 1],
      ["Emergency Fund", "1 month of costs first, then 3–6 months.", null, 2],
      ["Brooklyn Trip", "Opens January 2027. Needs about £200/month to hit target by April.", 800, 3],
      ["Asia Trip", "Target for summer 2028 — 7 weeks, ~12 days per country.", 5000, 4],
      ["US Move", "Visa, first months' rent or deposit, cushion. Builds in years 2–3.", null, 5],
      ["Business", "Small fixed monthly amount.", null, 6],
      ["Property Education", "About £100/year — books, courses, research only.", 100, 7],
      ["Investing", "Small, regular, automated if possible.", null, 8],
      ["Holiday Home", "Waits until the pots above are running. ~£80,000–£90,000 total cash for a £200,000 property.", 85000, 9],
      ["Schools & Foundation", "Starts in year 6.", null, 10],
    ];
    for (const [name, rule, target_amount, sort_order] of pots) {
      await sql`INSERT INTO mp_pots (name, rule, target_amount, saved_amount, sort_order) VALUES (${name}, ${rule}, ${target_amount}, 0, ${sort_order})`;
    }
  }

  const tripCount = await sql`SELECT COUNT(*) FROM mp_trips`;
  if (Number(tripCount[0].count) === 0) {
    await sql`INSERT INTO mp_trips (destination, period, budget_total, notes, sort_order) VALUES (
      'Brooklyn, New York', 'April 2027', 800,
      'Staying with Dad. ~£600 flight + £200 spending money. Dates not set. Needs ~£200/month to hit £800 by April. Check live flight prices before booking.',
      1
    )`;
    await sql`INSERT INTO mp_trips (destination, period, budget_total, notes, sort_order) VALUES (
      'Asia (Japan, China, South Korea, Thailand)', 'Summer 2028', 5000,
      '7 weeks (49 days), ~12 days per country. Summer 2027 is a bonus only if no placement clashes. Cost estimates need checking before locking anything in.',
      2
    )`;
  }

  const ruleCount = await sql`SELECT COUNT(*) FROM mp_rules`;
  if (Number(ruleCount[0].count) === 0) {
    const rules: [string, string, number][] = [
      ["Income growth", "Tutoring is the best lever — fill the calendar, raise rates gradually, add group classes and revision resources later.", 1],
      ["Income growth", "Content: 3 + 2 + 2 posts a week (Studyglowbiz, Boss Era, thatgirl Mabel), batch filmed on Saturdays.", 2],
      ["Income growth", "Amazon Flex: short capped run (2–3 blocks a week, 6–8 paid hours max). Reviewed 10 Jan 2027. Cut to 1 block or stop if tutoring is filling.", 3],
      ["Income growth", "Ex-shopaholic rule: extra shifts go into pots, not shopping.", 4],
      ["Habits & rules", "Sunday is a full rest day — 45-minute review at 18:00 only.", 5],
      ["Habits & rules", "Work stops at 20:00 Monday–Saturday.", 6],
      ["Habits & rules", "Maximum 20 paid hours a week in term time.", 7],
      ["Habits & rules", "Alarm 06:30. Lights out 23:30 (move bedtime earlier gradually from ~1am).", 8],
      ["Habits & rules", "Read 10–15 minutes daily and write one key note.", 9],
      ["Habits & rules", "One main project at a time, reviewed every 90 days. New ideas go in the Idea Vault.", 10],
      ["Habits & rules", "Do not rush into big assets. Do not upgrade lifestyle as income rises.", 11],
      ["Habits & rules", "Minimum viable week when overloaded: tutoring, uni deadlines, reading and 2 posts only.", 12],
    ];
    for (const [category, rule_text, sort_order] of rules) {
      await sql`INSERT INTO mp_rules (category, rule_text, sort_order) VALUES (${category}, ${rule_text}, ${sort_order})`;
    }
  }

  const projCount = await sql`SELECT COUNT(*) FROM mp_project`;
  if (Number(projCount[0].count) === 0) {
    await sql`INSERT INTO mp_project (title, start_date, end_date) VALUES ('Fill the tutoring calendar', '2027-01-04', '2027-04-04')`;
  }

  const piCount = await sql`SELECT COUNT(*) FROM mp_project_items`;
  if (Number(piCount[0].count) === 0) {
    for (const [text, sort_order] of [
      ["Google Business Profile live", 1],
      ["5 testimonials collected", 2],
      ["Referral reward set up", 3],
      ["Waiting list created", 4],
      ["Tutoring hours rising from 4 to 7.5 a week", 5],
    ] as [string, number][]) {
      await sql`INSERT INTO mp_project_items (text, sort_order) VALUES (${text}, ${sort_order})`;
    }
  }

  await sql`UPDATE mp_pots SET monthly_target = 200, deadline = '2027-04-01' WHERE name = 'Brooklyn Trip' AND monthly_target IS NULL`;
  const sumBuf = await sql`SELECT id FROM mp_pots WHERE name = 'Summer Buffer'`;
  if (sumBuf.length === 0) {
    await sql`INSERT INTO mp_pots (name, rule, target_amount, saved_amount, monthly_target, sort_order)
      VALUES ('Summer Buffer', 'Buffer for summer when tutoring income dips. Build during term time.', 500, 0, 50, 11)`;
  }
  const mag = await sql`SELECT id FROM mp_pots WHERE name = 'Magazine'`;
  if (mag.length === 0) {
    await sql`INSERT INTO mp_pots (name, rule, target_amount, saved_amount, monthly_target, sort_order)
      VALUES ('Magazine', 'Funds for creating and printing The 21 Issue annually.', 200, 0, 20, 12)`;
  }

  const openCount = await sql`SELECT COUNT(*) FROM mp_open_items`;
  if (Number(openCount[0].count) === 0) {
    for (const [text, sort_order] of [
      ["Placement or no placement (affects summer 2027)", 1],
      ["Brooklyn trip dates", 2],
      ["First property: US apartment or holiday home?", 3],
      ["Final pot amounts once income grows (yearly savings figures are placeholders for now)", 4],
    ] as [string, number][]) {
      await sql`INSERT INTO mp_open_items (text, sort_order) VALUES (${text}, ${sort_order})`;
    }
  }

  // Set due dates on specific project checklist items
  await sql`UPDATE mp_project_items SET due_date = '2027-01-17' WHERE text = 'Google Business Profile live' AND due_date IS NULL`;
  const flexRow = await sql`SELECT id FROM mp_project_items WHERE text ILIKE '%Amazon Flex%review%'`;
  if (flexRow.length === 0) {
    await sql`INSERT INTO mp_project_items (text, due_date, sort_order) VALUES ('Amazon Flex: 2-week review', '2027-01-10', 0)`;
  } else {
    await sql`UPDATE mp_project_items SET due_date = '2027-01-10' WHERE text ILIKE '%Amazon Flex%review%' AND due_date IS NULL`;
  }
  // Set due date on open item for Brooklyn flight
  await sql`UPDATE mp_open_items SET due_date = '2027-02-28' WHERE text ILIKE '%Brooklyn%' AND text ILIKE '%date%' AND due_date IS NULL`;
  const brooklynFlight = await sql`SELECT id FROM mp_open_items WHERE text ILIKE '%Brooklyn%flight%'`;
  if (brooklynFlight.length === 0) {
    await sql`INSERT INTO mp_open_items (text, due_date, sort_order) VALUES ('Book Brooklyn flight', '2027-02-28', 1)`;
  }

  const msCount = await sql`SELECT COUNT(*) FROM mp_monthly_milestones`;
  if (Number(msCount[0].count) === 0) {
    type MT = { text: string; done_when: string };
    const months: Array<{ month: number; title: string; notes: string; tasks: MT[] }> = [
      {
        month: 1, title: "January 2027",
        notes: "Launch month — systems on, GBP live, first deposits made",
        tasks: [
          { text: "Amazon Flex: 2-week review (10 Jan)", done_when: "Decided: continue at same pace, cut to 1 block, or stop" },
          { text: "Google Business Profile live (17 Jan)", done_when: "Profile live with photos, services listed, first review requested" },
          { text: "4+ active tutoring students confirmed", done_when: "4 students on a regular weekly schedule" },
          { text: "All savings pots opened with first deposits", done_when: "Brooklyn £200, Summer Buffer £50, Magazine £20 saved" },
        ],
      },
      {
        month: 2, title: "February 2027",
        notes: "Lock in Brooklyn, grow the tutoring calendar",
        tasks: [
          { text: "Brooklyn flight booked (by end of Feb)", done_when: "Return flight confirmed, paid and dates in the calendar" },
          { text: "5+ tutoring hours confirmed per week", done_when: "5 or more hours booked for at least 3 weeks" },
          { text: "Content: 2 posts per brand per week", done_when: "6+ TikToks posted across all 3 accounts" },
        ],
      },
      {
        month: 3, title: "March 2027",
        notes: "Build the tutoring reputation before exam season",
        tasks: [
          { text: "5 testimonials collected from students", done_when: "5 testimonials live on GBP or saved in drive" },
          { text: "Referral reward communicated to all students", done_when: "Message sent to every active student" },
          { text: "Waiting list or enquiry form live", done_when: "Link or form live and shared on GBP" },
          { text: "Brooklyn pot at £600", done_when: "£600 or more saved in Brooklyn pot" },
        ],
      },
      {
        month: 4, title: "April 2027",
        notes: "90-day review, Brooklyn trip ✈️",
        tasks: [
          { text: "90-day review (4 Apr)", done_when: "Written review: income, pots hit, lessons, next 90-day goal set" },
          { text: "Brooklyn trip completed", done_when: "Trip done and enjoyed" },
          { text: "Review the Idea Vault", done_when: "Each idea decided: pursue now, park for later, or delete" },
          { text: "Post-trip plan written", done_when: "Income, pots and next project updated for Q2" },
        ],
      },
      {
        month: 5, title: "May 2027",
        notes: "Peak exam season — maximum tutoring hours",
        tasks: [
          { text: "8+ tutoring hours in at least 2 weeks", done_when: "8 or more paid hours confirmed for 2+ weeks" },
          { text: "Raise rate for new student enquiries", done_when: "New rate applied to all new bookings" },
          { text: "Content schedule 3 weeks ahead", done_when: "Batch filmed, 3+ weeks of posts scheduled" },
        ],
      },
      {
        month: 6, title: "June 2027",
        notes: "End of tutoring year — plan the autumn intake",
        tasks: [
          { text: "2027/28 tutoring plan written", done_when: "Autumn dates set, returning students texted, new slots advertised" },
          { text: "Half-year finance review done", done_when: "All pots reviewed and updated vs targets" },
          { text: "Asia trip pot at £600+", done_when: "£600 or more saved toward Asia" },
        ],
      },
      {
        month: 7, title: "July 2027",
        notes: "Summer — batch content, protect the pots",
        tasks: [
          { text: "4 weeks of content filmed (batch)", done_when: "16+ videos filmed and edited across brands" },
          { text: "Summer Buffer covers any income gaps", done_when: "Main pots not dipped into during summer" },
          { text: "Asia flights and visa researched", done_when: "Options shortlisted with rough prices noted" },
        ],
      },
      {
        month: 8, title: "August 2027",
        notes: "Asia planning, September relaunch prep",
        tasks: [
          { text: "Asia rough itinerary written", done_when: "Approximate route, durations and visa types noted" },
          { text: "September tutoring relaunch ready", done_when: "GBP updated, texts to returning students sent, new slots advertised" },
          { text: "The 21 Issue vol 2 concept written", done_when: "Theme, articles list and rough layout saved" },
        ],
      },
      {
        month: 9, title: "September 2027",
        notes: "Back to term — refill the tutoring calendar",
        tasks: [
          { text: "5+ students confirmed for autumn term", done_when: "5 students confirmed for September start" },
          { text: "Content schedule resumed (3+2+2)", done_when: "Regular posting across all 3 brands resumed" },
          { text: "Magazine pot at £180", done_when: "£180 or more in the Magazine pot" },
        ],
      },
      {
        month: 10, title: "October 2027",
        notes: "Full calendar, finish Magazine pot, start investing",
        tasks: [
          { text: "Tutoring calendar full (8-10 hrs/week)", done_when: "8+ hours for at least 3 consecutive weeks" },
          { text: "Magazine pot completed (£200)", done_when: "£200 or more in the Magazine pot" },
          { text: "Investing account opened", done_when: "Platform chosen and first contribution made" },
        ],
      },
      {
        month: 11, title: "November 2027",
        notes: "90-day review #3, pre-exam prep",
        tasks: [
          { text: "90-day review #3", done_when: "Review done and Q4 goals set" },
          { text: "Revision resources ready for GCSE/A-Level students", done_when: "Notes, guides or revision materials prepared" },
          { text: "Asia pot at £1,500+", done_when: "£1,500 or more saved toward Asia trip" },
        ],
      },
      {
        month: 12, title: "December 2027",
        notes: "Year 1 complete — review everything and set 2028",
        tasks: [
          { text: "Year 1 review written", done_when: "Income, pots hit, goals reached and lessons learned — all written up" },
          { text: "2028 priorities set in Master Plan", done_when: "Top priorities for 2028 saved in the Overview tab" },
          { text: "Asia trip pot at £2,000+", done_when: "£2,000 or more saved toward Asia trip" },
          { text: "The 21 Issue vol 2 in progress", done_when: "Articles being written for the second issue" },
        ],
      },
    ];
    for (const m of months) {
      const [ms] = await sql`INSERT INTO mp_monthly_milestones (month, year, title, notes, sort_order) VALUES (${m.month}, 2027, ${m.title}, ${m.notes}, ${m.month}) RETURNING id`;
      for (let i = 0; i < m.tasks.length; i++) {
        const t = m.tasks[i];
        await sql`INSERT INTO mp_milestone_tasks (milestone_id, text, done_when, sort_order) VALUES (${ms.id as number}, ${t.text}, ${t.done_when}, ${i + 1})`;
      }
    }
  }
}

export async function GET() {
  try {
    const sql = getDb();
    await ensureTables();
    await seedData();

    const [ovRows, priorities, timeline, pots, trips, rules, projRows, projectItems, openItems, ideas, deposits, milestones, milestoneTasks] =
      await Promise.all([
        sql`SELECT * FROM mp_overview`,
        sql`SELECT * FROM mp_priorities ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_timeline ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_pots ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_trips ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_rules ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_project ORDER BY id ASC LIMIT 1`,
        sql`SELECT * FROM mp_project_items ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_open_items ORDER BY sort_order ASC, id ASC`,
        sql`SELECT * FROM mp_ideas ORDER BY created_at DESC`,
        sql`SELECT * FROM mp_pot_deposits ORDER BY deposit_date DESC, created_at DESC`,
        sql`SELECT * FROM mp_monthly_milestones WHERE year = 2027 ORDER BY month ASC`,
        sql`SELECT * FROM mp_milestone_tasks ORDER BY milestone_id ASC, sort_order ASC`,
      ]);

    const overview = Object.fromEntries(ovRows.map(r => [r.key, r.value]));
    const project = projRows.length > 0
      ? { ...projRows[0], start_date: norm(projRows[0].start_date), end_date: norm(projRows[0].end_date) }
      : null;
    const potsNorm = pots.map(p => ({ ...p, deadline: norm(p.deadline) }));
    const depositsNorm = deposits.map(d => ({ ...d, deposit_date: norm(d.deposit_date) }));

    const projectItemsNorm = projectItems.map(p => ({ ...p, due_date: norm(p.due_date) }));
    const openItemsNorm    = openItems.map(o => ({ ...o, due_date: norm(o.due_date) }));

    return NextResponse.json({ overview, priorities, timeline, pots: potsNorm, trips, rules, project, projectItems: projectItemsNorm, openItems: openItemsNorm, ideas, deposits: depositsNorm, milestones, milestoneTasks });
  } catch (e) {
    console.error("[master-plan GET]", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sql = getDb();
    await ensureTables();
    const body = await req.json() as Record<string, unknown>;
    const { action } = body;

    if (action === "set_overview") {
      await sql`INSERT INTO mp_overview (key, value) VALUES (${body.key as string}, ${body.value as string}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_priority") {
      const [row] = await sql`INSERT INTO mp_priorities (text, sort_order) VALUES (${body.text as string}, ${(body.sortOrder as number) ?? 99}) RETURNING *`;
      return NextResponse.json({ priority: row });
    }
    if (action === "update_priority") {
      const [row] = await sql`UPDATE mp_priorities SET text = ${body.text as string} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ priority: row });
    }
    if (action === "delete_priority") {
      await sql`DELETE FROM mp_priorities WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_timeline") {
      const [row] = await sql`INSERT INTO mp_timeline (label, subtitle, content, sort_order) VALUES (${body.label as string}, ${(body.subtitle as string) || null}, ${(body.content as string) || null}, ${(body.sortOrder as number) ?? 99}) RETURNING *`;
      return NextResponse.json({ entry: row });
    }
    if (action === "update_timeline") {
      const [row] = await sql`UPDATE mp_timeline SET label = ${body.label as string}, subtitle = ${(body.subtitle as string) || null}, content = ${(body.content as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ entry: row });
    }
    if (action === "delete_timeline") {
      await sql`DELETE FROM mp_timeline WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_pot") {
      const [row] = await sql`INSERT INTO mp_pots (name, rule, target_amount, saved_amount, monthly_target, sort_order) VALUES (${body.name as string}, ${(body.rule as string) || null}, ${(body.targetAmount as number) || null}, 0, ${(body.monthlyTarget as number) || null}, 99) RETURNING *`;
      return NextResponse.json({ pot: { ...row, deadline: norm(row.deadline) } });
    }
    if (action === "update_pot") {
      const [row] = await sql`UPDATE mp_pots SET
        name = ${body.name as string},
        rule = ${(body.rule as string) || null},
        target_amount = ${(body.targetAmount as number | null) ?? null},
        saved_amount = ${(body.savedAmount as number) ?? 0},
        monthly_target = ${(body.monthlyTarget as number | null) ?? null},
        deadline = ${(body.deadline as string) || null}
        WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ pot: { ...row, deadline: norm(row.deadline) } });
    }
    if (action === "log_deposit") {
      const [dep] = await sql`
        INSERT INTO mp_pot_deposits (pot_id, amount, deposit_date, note)
        VALUES (${body.potId as number}, ${body.amount as number}, ${(body.depositDate as string) || new Date().toISOString().slice(0, 10)}, ${(body.note as string) || null})
        RETURNING *
      `;
      const [pot] = await sql`UPDATE mp_pots SET saved_amount = saved_amount + ${body.amount as number} WHERE id = ${body.potId as number} RETURNING *`;
      return NextResponse.json({ deposit: { ...dep, deposit_date: norm(dep.deposit_date) }, pot: { ...pot, deadline: norm(pot.deadline) } });
    }
    if (action === "delete_deposit") {
      const rows = await sql`SELECT * FROM mp_pot_deposits WHERE id = ${body.id as number}`;
      if (rows.length === 0) return NextResponse.json({ ok: true });
      const dep = rows[0];
      await sql`DELETE FROM mp_pot_deposits WHERE id = ${body.id as number}`;
      const [pot] = await sql`UPDATE mp_pots SET saved_amount = GREATEST(0, saved_amount - ${dep.amount as number}) WHERE id = ${dep.pot_id as number} RETURNING *`;
      return NextResponse.json({ ok: true, pot: { ...pot, deadline: norm(pot.deadline) } });
    }
    if (action === "update_saved") {
      const [row] = await sql`UPDATE mp_pots SET saved_amount = ${body.savedAmount as number} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ pot: row });
    }
    if (action === "delete_pot") {
      await sql`DELETE FROM mp_pots WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_trip") {
      const [row] = await sql`INSERT INTO mp_trips (destination, period, budget_total, notes, sort_order) VALUES (${body.destination as string}, ${(body.period as string) || null}, ${(body.budgetTotal as number) || null}, ${(body.notes as string) || null}, 99) RETURNING *`;
      return NextResponse.json({ trip: row });
    }
    if (action === "update_trip") {
      const [row] = await sql`UPDATE mp_trips SET destination = ${body.destination as string}, period = ${(body.period as string) || null}, budget_total = ${(body.budgetTotal as number) || null}, notes = ${(body.notes as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ trip: row });
    }
    if (action === "delete_trip") {
      await sql`DELETE FROM mp_trips WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_rule") {
      const [row] = await sql`INSERT INTO mp_rules (category, rule_text, sort_order) VALUES (${body.category as string}, ${body.ruleText as string}, 99) RETURNING *`;
      return NextResponse.json({ rule: row });
    }
    if (action === "update_rule") {
      const [row] = await sql`UPDATE mp_rules SET rule_text = ${body.ruleText as string}, category = ${body.category as string} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ rule: row });
    }
    if (action === "delete_rule") {
      await sql`DELETE FROM mp_rules WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "update_project") {
      const [row] = await sql`UPDATE mp_project SET title = ${body.title as string}, start_date = ${(body.startDate as string) || null}, end_date = ${(body.endDate as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ project: { ...row, start_date: norm(row.start_date), end_date: norm(row.end_date) } });
    }
    if (action === "add_project_item") {
      const [row] = await sql`INSERT INTO mp_project_items (text, sort_order) VALUES (${body.text as string}, 99) RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "toggle_project_item") {
      const [row] = await sql`UPDATE mp_project_items SET completed = ${body.completed as boolean} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "delete_project_item") {
      await sql`DELETE FROM mp_project_items WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_open_item") {
      const [row] = await sql`INSERT INTO mp_open_items (text, sort_order) VALUES (${body.text as string}, 99) RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "toggle_open_item") {
      const [row] = await sql`UPDATE mp_open_items SET completed = ${body.completed as boolean} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "update_open_item") {
      const [row] = await sql`UPDATE mp_open_items SET text = ${body.text as string} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "delete_open_item") {
      await sql`DELETE FROM mp_open_items WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "add_idea") {
      const [row] = await sql`INSERT INTO mp_ideas (text) VALUES (${body.text as string}) RETURNING *`;
      return NextResponse.json({ idea: row });
    }
    if (action === "delete_idea") {
      await sql`DELETE FROM mp_ideas WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }

    if (action === "toggle_milestone_task") {
      const [row] = await sql`UPDATE mp_milestone_tasks SET completed = ${body.completed as boolean} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "update_milestone_task") {
      const [row] = await sql`UPDATE mp_milestone_tasks SET text = ${body.text as string}, done_when = ${(body.doneWhen as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "add_milestone_task") {
      const [row] = await sql`INSERT INTO mp_milestone_tasks (milestone_id, text, done_when, sort_order) VALUES (${body.milestoneId as number}, ${body.text as string}, ${(body.doneWhen as string) || null}, 99) RETURNING *`;
      return NextResponse.json({ item: row });
    }
    if (action === "delete_milestone_task") {
      await sql`DELETE FROM mp_milestone_tasks WHERE id = ${body.id as number}`;
      return NextResponse.json({ ok: true });
    }
    if (action === "update_milestone") {
      const [row] = await sql`UPDATE mp_monthly_milestones SET title = ${(body.title as string) || null}, notes = ${(body.notes as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ milestone: row });
    }
    if (action === "update_milestone_notes") {
      const [row] = await sql`UPDATE mp_monthly_milestones SET notes = ${(body.notes as string) || null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ milestone: row });
    }
    if (action === "update_pot_monthly_target") {
      const [row] = await sql`UPDATE mp_pots SET monthly_target = ${(body.monthlyTarget as number) ?? null} WHERE id = ${body.id as number} RETURNING *`;
      return NextResponse.json({ pot: { ...row, deadline: norm(row.deadline) } });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    console.error("[master-plan POST]", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
