"use client";

import { useState, useEffect, useCallback } from "react";
import { format, parseISO } from "date-fns";
import { Plus, X, BookOpen, CalendarDays, Calendar, Target, Settings, Check } from "lucide-react";
import { getGreeting, todayISO } from "@/lib/utils";
import RuleOfOne from "@/components/RuleOfOne";

type Habit = { id: number; name: string; emoji: string; target_per_week: number; color: string; days?: string | null };
type Task = { id: number; title: string; stream: string; completed: boolean; notes?: string };
type Mood = { score: number; note: string } | null;
type CalEvent = { id: string; title: string; start: string | null; end: string | null; allDay: boolean; htmlLink: string | null };
type WeeklyGoal = { id: number; text: string; category: string | null };
type GoalCategory = { id: number; name: string; color: string };
type HustleTarget = { id: number; hustle: string; target_text: string; target_count: number; current_count: number };
type TutorClient = { name: string; subject: string; session_day: string | null; session_time: string | null };
type UpcomingItem = { label: string; date: string; type: string };

const MOOD_EMOJIS = ["😢", "😕", "😐", "🙂", "✨"];
const MOOD_LABELS = ["Rough", "Meh", "Okay", "Good", "Amazing"];

const HUSTLE_OPTIONS = [
  { value: "Vinted",   label: "Vinted",   tagClass: "tag-gold" },
  { value: "Content",  label: "Content",  tagClass: "tag-rose" },
  { value: "UGC",      label: "UGC",      tagClass: "tag-lavender" },
  { value: "Tutoring", label: "Tutoring", tagClass: "tag-sage" },
] as const;

const STREAM_COLORS: Record<string, string> = {
  "Personal TikTok": "tag-rose",
  StudyGlow:         "tag-lavender",
  Vinted:            "tag-gold",
  Content:           "tag-rose",
  UGC:               "tag-lavender",
  Tutoring:          "tag-sage",
  Skills:            "tag-sage",
  Admin:             "tag-sage",
};

export default function HomePage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completedHabits, setCompletedHabits] = useState<number[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [mood, setMood] = useState<Mood>(null);
  const [moodNote, setMoodNote] = useState("");
  const [verse, setVerse] = useState<{ ref: string; text: string } | null>(null);
  const [weeklyGoals, setWeeklyGoals] = useState<WeeklyGoal[]>([]);
  const [newWeeklyGoal, setNewWeeklyGoal] = useState("");
  const [addingWeeklyGoal, setAddingWeeklyGoal] = useState(false);
  const [newGoalCategory, setNewGoalCategory] = useState<string | null>(null);
  const [goalCategories, setGoalCategories] = useState<GoalCategory[]>([]);
  const [changingCatForGoal, setChangingCatForGoal] = useState<number | null>(null);
  const [managingGoalCats, setManagingGoalCats] = useState(false);
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [addingCatName, setAddingCatName] = useState("");
  const [addingCatColor, setAddingCatColor] = useState("#8fada0");
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<number | null>(null);
  const [todayIncome, setTodayIncome] = useState(0);
  const [newTask, setNewTask] = useState("");
  const [taskHustle, setTaskHustle] = useState<string | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(false);
  const [tutorClients, setTutorClients] = useState<TutorClient[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingItem[]>([]);

  // Hustle targets
  const [hustleTargets, setHustleTargets] = useState<HustleTarget[]>([]);
  const [showAddTarget, setShowAddTarget] = useState(false);
  const [newTargetHustle, setNewTargetHustle] = useState<string>("Vinted");
  const [newTargetText, setNewTargetText] = useState("");
  const [newTargetCount, setNewTargetCount] = useState(1);

  // Calendar
  const [calEvents, setCalEvents] = useState<CalEvent[]>([]);
  const [calConnected, setCalConnected] = useState(false);
  const [calConfigured, setCalConfigured] = useState(false);
  const [calLoading, setCalLoading] = useState(false);
  const [syncingTask, setSyncingTask] = useState<number | null>(null);
  const [syncedTasks, setSyncedTasks] = useState<Set<number>>(new Set());
  const [checkedCalEvents, setCheckedCalEvents] = useState<Set<string>>(new Set());
  const [calBanner, setCalBanner] = useState<"connected" | "error" | null>(null);

  const today = todayISO();
  // Per-day localStorage keys — stale automatically tomorrow
  const syncedKey = `cal_synced_tasks_${today}`;
  const checkedEventsKey = `cal_checked_events_${today}`;

  const greeting = getGreeting();
  const dayName = format(new Date(), "EEEE");
  const dateDisplay = format(new Date(), "d MMMM yyyy");

  const fetchAll = useCallback(async () => {
    try {
      const [habitsRes, tasksRes, moodRes, incomeRes, verseRes, weeklyGoalsRes, hustleTargetsRes] = await Promise.all([
        fetch("/api/habits", { cache: "no-store" }),
        fetch("/api/tasks", { cache: "no-store" }),
        fetch("/api/mood", { cache: "no-store" }),
        fetch("/api/income", { cache: "no-store" }),
        fetch("/api/verse", { cache: "no-store" }),
        fetch("/api/weekly-goals", { cache: "no-store" }),
        fetch("/api/hustle-targets", { cache: "no-store" }),
      ]);
      const [habitsData, tasksData, moodData, incomeData, verseData, weeklyGoalsData, hustleTargetsData] = await Promise.all([
        habitsRes.json(),
        tasksRes.json(),
        moodRes.json(),
        incomeRes.json(),
        verseRes.json(),
        weeklyGoalsRes.json(),
        hustleTargetsRes.json(),
      ]);
      setHabits(habitsData.habits || []);
      setCompletedHabits(habitsData.completedToday || []);
      setTasks(tasksData.tasks || []);
      setMood(moodData.mood);
      if (moodData.mood?.note) setMoodNote(moodData.mood.note);
      setTodayIncome(parseFloat(incomeData.todayTotal?.today_net || "0"));
      if (verseData.verse) setVerse(verseData.verse);
      setWeeklyGoals(weeklyGoalsData.goals || []);
      setGoalCategories(weeklyGoalsData.categories || []);
      setHustleTargets(hustleTargetsData.targets || []);
      setDbReady(true);
    } catch {
      // db not connected yet
    }
    setLoading(false);
  }, []);

  const fetchCalendar = useCallback(async () => {
    setCalLoading(true);
    try {
      const [statusRes, eventsRes, checkedRes] = await Promise.all([
        fetch("/api/calendar/status", { cache: "no-store" }),
        fetch("/api/calendar/events", { cache: "no-store" }),
        fetch(`/api/calendar/checked-events?date=${today}`, { cache: "no-store" }),
      ]);
      const [statusData, eventsData, checkedData] = await Promise.all([statusRes.json(), eventsRes.json(), checkedRes.json()]);
      setCalConfigured(statusData.configured ?? false);
      setCalConnected(statusData.connected ?? false);
      setCalEvents(eventsData.events ?? []);
      if (Array.isArray(checkedData.checked)) {
        setCheckedCalEvents(new Set(checkedData.checked as string[]));
      }
    } catch { /* calendar is optional */ }
    setCalLoading(false);
  }, [today]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    fetch("/api/next-up", { cache: "no-store" })
      .then(r => r.json())
      .then(d => {
        setTutorClients(d.tutorClients ?? []);
        setUpcoming(d.upcoming ?? []);
      })
      .catch(() => {/* schedule is optional */});
  }, []);

  useEffect(() => {
    fetchCalendar();
    // Restore synced tasks from localStorage (intentionally per-device — prevents double-syncing to Google Calendar)
    try {
      const saved = localStorage.getItem(syncedKey);
      if (saved) setSyncedTasks(new Set(JSON.parse(saved) as number[]));
      // One-time migration: move any localStorage checked events to the DB
      const savedChecked = localStorage.getItem(checkedEventsKey);
      if (savedChecked) {
        const ids: string[] = JSON.parse(savedChecked);
        if (ids.length > 0) {
          fetch("/api/calendar/checked-events", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "set_bulk", event_ids: ids, check_date: today }),
          }).catch(() => { /* best effort */ });
        }
        localStorage.removeItem(checkedEventsKey);
      }
    } catch { /* localStorage unavailable */ }

    // Check for OAuth callback result in URL
    const params = new URLSearchParams(window.location.search);
    if (params.get("calendar_connected") === "1") {
      setCalBanner("connected");
      window.history.replaceState({}, "", "/");
    } else if (params.get("calendar_error")) {
      setCalBanner("error");
      window.history.replaceState({}, "", "/");
    }
  }, [fetchCalendar, syncedKey, checkedEventsKey, today]);

  const toggleHabit = async (habitId: number) => {
    const res = await fetch("/api/habits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", habitId, date: today }),
    });
    const data = await res.json();
    setCompletedHabits(prev =>
      data.completed ? [...prev, habitId] : prev.filter(id => id !== habitId)
    );
  };

  const toggleTask = async (taskId: number) => {
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle", taskId }),
    });
    setTasks(prev =>
      prev.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t)
    );
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", title: newTask, stream: taskHustle || "admin" }),
    });
    const data = await res.json();
    if (data.task) setTasks(prev => [...prev, data.task]);
    setNewTask("");
    setTaskHustle(null);
    setShowAddTask(false);
  };

  const postHustle = (body: Record<string, unknown>) =>
    fetch("/api/hustle-targets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const addHustleTarget = async () => {
    if (!newTargetText.trim()) return;
    const res = await postHustle({ action: "add", hustle: newTargetHustle, targetText: newTargetText.trim(), targetCount: newTargetCount });
    const data = await res.json();
    if (data.target) setHustleTargets(prev => [...prev, data.target as HustleTarget]);
    setNewTargetText("");
    setNewTargetCount(1);
    setShowAddTarget(false);
  };

  const incrementTarget = async (id: number) => {
    setHustleTargets(prev => prev.map(t => t.id === id ? { ...t, current_count: t.current_count + 1 } : t));
    await postHustle({ action: "increment", id });
  };

  const decrementTarget = async (id: number) => {
    setHustleTargets(prev => prev.map(t => t.id === id ? { ...t, current_count: Math.max(0, t.current_count - 1) } : t));
    await postHustle({ action: "decrement", id });
  };

  const deleteHustleTarget = async (id: number) => {
    await postHustle({ action: "delete", id });
    setHustleTargets(prev => prev.filter(t => t.id !== id));
  };

  const deleteTask = async (taskId: number) => {
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", taskId }),
    });
    setTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const toggleCalEvent = (eventId: string) => {
    setCheckedCalEvents(prev => {
      const next = new Set(prev);
      const nowChecked = !next.has(eventId);
      nowChecked ? next.add(eventId) : next.delete(eventId);
      fetch("/api/calendar/checked-events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set", event_id: eventId, check_date: today, checked: nowChecked }),
      }).catch(() => { /* best effort */ });
      return next;
    });
  };

  const addWeeklyGoal = async () => {
    if (!newWeeklyGoal.trim()) return;
    const res = await fetch("/api/weekly-goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", text: newWeeklyGoal, category: newGoalCategory }),
    });
    const data = await res.json();
    if (data.goal) setWeeklyGoals(prev => [...prev, data.goal]);
    setNewWeeklyGoal("");
    setNewGoalCategory(null);
    setAddingWeeklyGoal(false);
  };

  const postGoalCat = (body: Record<string, unknown>) =>
    fetch("/api/weekly-goals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  const setGoalCategory = async (goalId: number, category: string | null) => {
    setWeeklyGoals(prev => prev.map(g => g.id === goalId ? { ...g, category } : g));
    setChangingCatForGoal(null);
    await postGoalCat({ action: "set_category", id: goalId, category });
  };

  const addGoalCategory = async () => {
    if (!addingCatName.trim()) return;
    const res = await postGoalCat({ action: "add_category", name: addingCatName.trim(), color: addingCatColor });
    const data = await res.json();
    if (data.category) setGoalCategories(prev => [...prev, data.category as GoalCategory]);
    setAddingCatName("");
  };

  const renameGoalCategory = async (id: number) => {
    const newName = editingCatName.trim();
    if (!newName) { setEditingCatId(null); return; }
    const old = goalCategories.find(c => c.id === id);
    if (!old) return;
    setGoalCategories(prev => prev.map(c => c.id === id ? { ...c, name: newName } : c));
    setWeeklyGoals(prev => prev.map(g => g.category === old.name ? { ...g, category: newName } : g));
    setEditingCatId(null);
    await postGoalCat({ action: "rename_category", id, newName });
  };

  const deleteGoalCategory = async (id: number) => {
    const cat = goalCategories.find(c => c.id === id);
    setGoalCategories(prev => prev.filter(c => c.id !== id));
    if (cat) setWeeklyGoals(prev => prev.map(g => g.category === cat.name ? { ...g, category: null } : g));
    setConfirmDeleteCatId(null);
    await postGoalCat({ action: "delete_category", id });
  };

  const deleteWeeklyGoal = async (id: number) => {
    await fetch("/api/weekly-goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    setWeeklyGoals(prev => prev.filter(g => g.id !== id));
  };

  const saveMood = async (score: number) => {
    setMood({ score, note: moodNote });
    await fetch("/api/mood", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score, note: moodNote }),
    });
  };

  const syncTaskToCalendar = async (task: Task) => {
    if (syncingTask === task.id || syncedTasks.has(task.id)) return;
    setSyncingTask(task.id);
    try {
      const res = await fetch("/api/calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: task.title, date: today, description: `Task from Boss Era${task.stream && task.stream !== "admin" ? ` · ${task.stream}` : ""}` }),
      });
      if (res.ok) {
        setSyncedTasks(prev => {
          const next = new Set([...prev, task.id]);
          try { localStorage.setItem(syncedKey, JSON.stringify([...next])); } catch { /* ignore */ }
          return next;
        });
      }
    } catch { /* best-effort */ }
    setSyncingTask(null);
  };

  const disconnectCalendar = async () => {
    await fetch("/api/calendar/disconnect", { method: "POST" });
    setCalConnected(false);
    setCalEvents([]);
  };

  const fmtTime = (dt: string | null) => {
    if (!dt) return "";
    try { return format(parseISO(dt), "h:mm a"); } catch { return ""; }
  };

  const fmtSessionTime = (t: string | null) => {
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    if (isNaN(h)) return t;
    return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h >= 12 ? "pm" : "am"}`;
  };

  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const fmtUpcomingDate = (d: string) => {
    try { return format(parseISO(d), "d MMM yyyy"); } catch { return d; }
  };
  const daysUntil = (d: string) => {
    try {
      const diff = Math.ceil((parseISO(d).getTime() - new Date().setHours(0,0,0,0)) / 86400000);
      return diff;
    } catch { return null; }
  };

  const todayDayIdx = new Date().getDay(); // 0=Sun … 6=Sat
  const todaysHabits = habits.filter(h => {
    if (!h.days) return true;
    return h.days.split(",").map(Number).includes(todayDayIdx);
  });
  const habitsDone = todaysHabits.filter(h => completedHabits.includes(h.id));
  const pendingTasks = tasks.filter(t => !t.completed);
  const doneTasks = tasks.filter(t => t.completed);
  const pendingCalTasks = calEvents.filter(e => !checkedCalEvents.has(e.id));
  const doneCalTasks = calEvents.filter(e => checkedCalEvents.has(e.id));

  return (
    <div className="space-y-5 py-2">
      {/* Rule of One — daily focus card */}
      <RuleOfOne />

      {/* OAuth result banner */}
      {calBanner === "connected" && (
        <div className="card px-4 py-3 flex items-center gap-3" style={{ background: "rgba(184,212,200,0.35)", border: "1.5px solid rgba(143,173,160,0.5)" }}>
          <span>✅</span>
          <span className="text-sm font-medium" style={{ color: "var(--sage)" }}>Google Calendar connected!</span>
          <button className="ml-auto opacity-60 hover:opacity-100 transition-opacity" onClick={() => setCalBanner(null)}><X size={14} /></button>
        </div>
      )}
      {calBanner === "error" && (
        <div className="card px-4 py-3 flex items-center gap-3" style={{ background: "rgba(232,180,184,0.35)", border: "1.5px solid rgba(200,100,100,0.3)" }}>
          <span>⚠️</span>
          <span className="text-sm font-medium" style={{ color: "var(--rose)" }}>Calendar connection failed — check your Google credentials.</span>
          <button className="ml-auto opacity-60 hover:opacity-100 transition-opacity" onClick={() => setCalBanner(null)}><X size={14} /></button>
        </div>
      )}

      {/* Header hero card */}
      <div className="card px-6 py-5" style={{
        background: "linear-gradient(135deg, rgba(222,238,232,0.9) 0%, rgba(245,213,216,0.7) 50%, rgba(237,232,245,0.8) 100%)",
      }}>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--text-soft)" }}>
                {dayName}
              </span>
              <span style={{ color: "var(--rose)" }}>✦</span>
              <span className="text-xs" style={{ color: "var(--text-soft)" }}>{dateDisplay}</span>
            </div>
            <h1 className="font-display font-black italic text-3xl md:text-4xl mb-1" style={{ color: "var(--text-dark)" }}>
              {greeting}, Mabel ✨
            </h1>
            <p className="text-sm italic mt-2 max-w-sm" style={{ color: "var(--text-mid)" }}>
              &ldquo;{verse?.text || "The LORD is my strength and my shield; my heart trusts in him."}&rdquo;
            </p>
          </div>
          <div className="text-3xl md:text-4xl ml-4 float select-none">🦋</div>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3 mt-5">
          {[
            { label: "habits", value: `${habitsDone.length}/${todaysHabits.length}`, color: "var(--sage)" },
            { label: "tasks", value: `${doneTasks.length + doneCalTasks.length}/${tasks.length + calEvents.length}`, color: "var(--rose)" },
            { label: "today", value: `£${todayIncome.toFixed(0)}`, color: "var(--gold)" },
          ].map(stat => (
            <div key={stat.label} className="rounded-2xl px-3 py-2.5 text-center" style={{ background: "rgba(255,255,255,0.65)" }}>
              <div className="font-display font-bold italic text-2xl leading-none" style={{ color: stat.color }}>
                {stat.value}
              </div>
              <div className="text-xs mt-0.5" style={{ color: "var(--text-soft)" }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Two column grid */}
      <div className="grid md:grid-cols-2 gap-4">

        {/* Habits */}
        <div className="card px-5 py-4">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">🌿</span>
            <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
              Today&apos;s Habits
            </h2>
            <div className="ml-auto progress-track flex-1 max-w-[80px]">
              <div
                className="progress-fill"
                style={{ width: habits.length ? `${(habitsDone.length / habits.length) * 100}%` : "0%" }}
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1,2,3,4].map(i => (
                <div key={i} className="h-11 rounded-xl animate-pulse" style={{ background: "var(--cream-dark)" }} />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {todaysHabits.map(habit => {
                const done = completedHabits.includes(habit.id);
                return (
                  <button
                    key={habit.id}
                    onClick={() => toggleHabit(habit.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all"
                    style={{
                      background: done ? `${habit.color}20` : "rgba(250,246,240,0.8)",
                      border: `1.5px solid ${done ? habit.color + "60" : "rgba(200,184,224,0.2)"}`,
                    }}
                  >
                    <div
                      className="w-5 h-5 rounded-md flex items-center justify-center text-xs flex-shrink-0 font-bold"
                      style={{
                        background: done ? habit.color : "white",
                        border: `2px solid ${habit.color}`,
                        color: "white",
                        fontSize: "11px",
                      }}
                    >
                      {done ? "✓" : ""}
                    </div>
                    <span className="text-base">{habit.emoji}</span>
                    <span className="text-sm font-medium flex-1" style={{
                      color: done ? "var(--text-soft)" : "var(--text-dark)",
                      textDecoration: done ? "line-through" : "none",
                    }}>
                      {habit.name}
                    </span>
                    <span className="text-xs" style={{ color: "var(--text-soft)" }}>
                      {habit.target_per_week}×/wk
                    </span>
                  </button>
                );
              })}
              {todaysHabits.length === 0 && (
                <p className="text-sm text-center py-6" style={{ color: "var(--text-soft)" }}>
                  {habits.length === 0
                    ? <>Set up habits in the <a href="/habits" className="underline" style={{ color: "var(--sage)" }}>Habits</a> section</>
                    : "No habits scheduled for today ✦"}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Tasks */}
        <div className="card px-5 py-4">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">✅</span>
            <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
              Today&apos;s Tasks
            </h2>
            <button
              onClick={() => setShowAddTask(!showAddTask)}
              className="ml-auto w-7 h-7 rounded-full flex items-center justify-center transition-all hover:scale-110"
              style={{ background: "var(--sage-pale)", color: "var(--sage)", border: "1.5px solid rgba(143,173,160,0.3)" }}
            >
              <Plus size={14} />
            </button>
          </div>

          {showAddTask && (
            <div className="space-y-2 mb-3">
              <div className="flex gap-2">
                <input
                  autoFocus
                  className="input-fairy flex-1 text-sm"
                  placeholder="What needs doing today?"
                  value={newTask}
                  onChange={e => setNewTask(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") addTask(); if (e.key === "Escape") { setShowAddTask(false); setTaskHustle(null); } }}
                />
                <button className="btn-primary text-xs px-3" onClick={addTask}>Add</button>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {HUSTLE_OPTIONS.map(h => (
                  <button
                    key={h.value}
                    onClick={() => setTaskHustle(taskHustle === h.value ? null : h.value)}
                    className={`tag ${h.tagClass} text-xs cursor-pointer transition-all select-none`}
                    style={{ opacity: taskHustle === null || taskHustle === h.value ? 1 : 0.4, fontWeight: taskHustle === h.value ? 600 : 400 }}
                  >
                    {taskHustle === h.value ? `✓ ${h.label}` : h.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {pendingTasks.map(task => (
              <div
                key={task.id}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl group"
                style={{ background: "rgba(250,246,240,0.8)", border: "1.5px solid rgba(200,184,224,0.2)" }}
              >
                <input
                  type="checkbox"
                  className="checkbox-fairy"
                  checked={false}
                  onChange={() => toggleTask(task.id)}
                />
                <span className="text-sm flex-1" style={{ color: "var(--text-dark)" }}>{task.title}</span>
                {task.stream && task.stream !== "admin" && (
                  <span className={`tag ${STREAM_COLORS[task.stream] || "tag-sage"} text-xs`}>{task.stream}</span>
                )}
                {calConnected && (
                  <button
                    onClick={() => syncTaskToCalendar(task)}
                    disabled={syncingTask === task.id}
                    title="Add to Google Calendar"
                    className="w-5 h-5 rounded flex items-center justify-center opacity-40 hover:opacity-100 transition-opacity disabled:opacity-20"
                    style={{ color: syncedTasks.has(task.id) ? "var(--sage)" : "var(--text-soft)" }}
                  >
                    {syncingTask === task.id ? <span className="text-[9px]">…</span> : <Calendar size={11} />}
                  </button>
                )}
                <button
                  onClick={() => deleteTask(task.id)}
                  className="w-5 h-5 rounded flex items-center justify-center opacity-40 hover:opacity-100 transition-opacity"
                  style={{ color: "var(--text-soft)" }}
                >
                  <X size={11} />
                </button>
              </div>
            ))}

            {pendingCalTasks.map(ev => (
              <div
                key={ev.id}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl"
                style={{ background: "rgba(184,212,200,0.12)", border: "1.5px solid rgba(143,173,160,0.22)" }}
              >
                <input
                  type="checkbox"
                  className="checkbox-fairy"
                  checked={false}
                  onChange={() => toggleCalEvent(ev.id)}
                />
                <CalendarDays size={13} className="flex-shrink-0" style={{ color: "var(--sage)" }} />
                <span className="text-sm flex-1" style={{ color: "var(--text-dark)" }}>{ev.title}</span>
              </div>
            ))}

            {(doneTasks.length > 0 || doneCalTasks.length > 0) && (
              <>
                <div className="divider-fairy" />
                {doneTasks.map(task => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl opacity-50"
                    style={{ background: "rgba(250,246,240,0.4)" }}
                  >
                    <input
                      type="checkbox"
                      className="checkbox-fairy"
                      checked={true}
                      onChange={() => toggleTask(task.id)}
                    />
                    <span className="text-sm line-through flex-1" style={{ color: "var(--text-soft)" }}>{task.title}</span>
                  </div>
                ))}
                {doneCalTasks.map(ev => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl opacity-50"
                    style={{ background: "rgba(184,212,200,0.08)" }}
                  >
                    <input
                      type="checkbox"
                      className="checkbox-fairy"
                      checked={true}
                      onChange={() => toggleCalEvent(ev.id)}
                    />
                    <CalendarDays size={13} className="flex-shrink-0" style={{ color: "var(--sage)" }} />
                    <span className="text-sm line-through flex-1" style={{ color: "var(--text-soft)" }}>{ev.title}</span>
                  </div>
                ))}
              </>
            )}

            {tasks.length === 0 && calEvents.length === 0 && !loading && !showAddTask && (
              <p className="text-sm text-center py-6" style={{ color: "var(--text-soft)" }}>
                Clear slate ✦ tap + to add tasks
              </p>
            )}
          </div>
        </div>

        {/* Mood */}
        <div className="card card-rose px-5 py-4">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">🌸</span>
            <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
              Mood Check-In
            </h2>
            {mood && (
              <span className="ml-auto text-lg">{MOOD_EMOJIS[(mood.score || 1) - 1]}</span>
            )}
          </div>

          <div className="flex items-end gap-2 mb-4">
            {MOOD_EMOJIS.map((emoji, i) => (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <button
                  className={`mood-btn w-full ${mood?.score === i + 1 ? "selected" : ""}`}
                  style={{ width: "100%", maxWidth: "52px", margin: "0 auto" }}
                  onClick={() => saveMood(i + 1)}
                  title={MOOD_LABELS[i]}
                >
                  {emoji}
                </button>
                <span className="text-xs text-center" style={{ color: "var(--text-soft)", fontSize: "10px" }}>
                  {MOOD_LABELS[i]}
                </span>
              </div>
            ))}
          </div>

          <input
            className="input-fairy text-sm"
            placeholder="Any thoughts? (optional)"
            value={moodNote}
            onChange={e => setMoodNote(e.target.value)}
            onBlur={() => mood?.score && saveMood(mood.score)}
            style={{ background: "rgba(255,255,255,0.7)" }}
          />
        </div>

        {/* Bible Verse */}
        <div className="card card-lavender px-5 py-4 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <BookOpen size={18} style={{ color: "var(--lavender)" }} />
            <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
              Daily Bible Verse
            </h2>
          </div>

          <div className="flex-1 flex items-center">
            <p className="font-display font-bold italic text-xl leading-snug" style={{ color: "var(--text-mid)" }}>
              &ldquo;{verse?.text || "The LORD is my strength and my shield; my heart trusts in him."}&rdquo;
            </p>
          </div>

          <p className="text-xs mt-4" style={{ color: "var(--text-soft)" }}>
            ✦ {verse?.ref || "Psalm 28:7"} · rotates daily
          </p>
        </div>
      </div>

      {/* Weekly Goals */}
      <div className="card px-5 py-4" onClick={() => setChangingCatForGoal(null)}>
        <div className="flex items-center gap-2 mb-4">
          <Target size={18} style={{ color: "var(--rose)" }} />
          <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
            This Week&apos;s Goals
          </h2>
          <div className="ml-auto flex items-center gap-1">
            <button
              onClick={e => { e.stopPropagation(); setManagingGoalCats(v => !v); setChangingCatForGoal(null); }}
              className="w-7 h-7 flex items-center justify-center rounded-full transition-colors hover:opacity-70"
              style={{ background: managingGoalCats ? "var(--rose-pale)" : "transparent", color: managingGoalCats ? "var(--rose)" : "var(--text-soft)" }}
              aria-label="Manage categories"
              title="Manage categories"
            >
              <Settings size={13} />
            </button>
            <button
              onClick={e => { e.stopPropagation(); setAddingWeeklyGoal(v => !v); }}
              className="w-7 h-7 flex items-center justify-center rounded-full transition-colors hover:opacity-70"
              style={{ background: "var(--rose-pale)", color: "var(--rose)" }}
              aria-label="Add goal"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        {addingWeeklyGoal && (
          <div className="space-y-2 mb-3" onClick={e => e.stopPropagation()}>
            {goalCategories.length > 0 && (
              <div className="flex gap-1.5 flex-wrap">
                {goalCategories.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setNewGoalCategory(newGoalCategory === cat.name ? null : cat.name)}
                    className="text-[10px] px-2.5 py-1 rounded-full font-medium transition-all"
                    style={{
                      background: newGoalCategory === cat.name ? cat.color + "30" : "transparent",
                      color: newGoalCategory === cat.name ? cat.color : "var(--text-soft)",
                      border: `1px solid ${newGoalCategory === cat.name ? cat.color + "70" : "rgba(200,184,224,0.3)"}`,
                      fontWeight: newGoalCategory === cat.name ? 600 : 400,
                    }}
                  >
                    {newGoalCategory === cat.name ? `✓ ${cat.name}` : cat.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                autoFocus
                value={newWeeklyGoal}
                onChange={e => setNewWeeklyGoal(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addWeeklyGoal(); if (e.key === "Escape") { setAddingWeeklyGoal(false); setNewWeeklyGoal(""); setNewGoalCategory(null); } }}
                placeholder="e.g. Film content this week…"
                className="flex-1 px-3 py-2 rounded-xl text-sm border-0 outline-none"
                style={{ background: "var(--cream-dark)", color: "var(--text-dark)" }}
              />
              <button onClick={addWeeklyGoal} className="btn-primary text-sm px-3 py-2">Add</button>
            </div>
          </div>
        )}

        {weeklyGoals.length === 0 && !addingWeeklyGoal ? (
          <p className="text-sm text-center py-3" style={{ color: "var(--text-soft)" }}>
            No goals set for this week yet ✦
          </p>
        ) : (
          <ul className="space-y-2">
            {weeklyGoals.map(goal => {
              const cat = goalCategories.find(c => c.name === goal.category);
              const isChanging = changingCatForGoal === goal.id;
              return (
                <li
                  key={goal.id}
                  className="rounded-xl group overflow-hidden"
                  style={{ background: "rgba(245,213,216,0.2)", border: "1.5px solid rgba(200,150,160,0.2)" }}
                  onClick={e => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <span className="flex-shrink-0 select-none" style={{ color: "var(--rose)" }}>✦</span>
                    <span className="flex-1 text-sm leading-snug" style={{ color: "var(--text-dark)" }}>{goal.text}</span>
                    <button
                      onClick={() => setChangingCatForGoal(isChanging ? null : goal.id)}
                      className="text-[10px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 transition-all"
                      style={cat ? {
                        background: cat.color + "25",
                        color: cat.color,
                        border: `1px solid ${cat.color}55`,
                      } : {
                        background: "transparent",
                        color: "var(--text-soft)",
                        border: "1px dashed rgba(200,184,224,0.4)",
                        opacity: 0.7,
                      }}
                      title="Set category"
                    >
                      {goal.category ?? "+ tag"}
                    </button>
                    <button
                      onClick={() => deleteWeeklyGoal(goal.id)}
                      className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity flex-shrink-0"
                      aria-label="Delete goal"
                    >
                      <X size={14} style={{ color: "var(--text-soft)" }} />
                    </button>
                  </div>
                  {isChanging && (
                    <div className="px-3 pb-3 pt-0 flex flex-wrap gap-1.5">
                      {goalCategories.map(c => (
                        <button
                          key={c.id}
                          onClick={() => setGoalCategory(goal.id, c.name)}
                          className="text-[10px] px-2.5 py-1 rounded-full font-medium transition-all"
                          style={{
                            background: goal.category === c.name ? c.color + "30" : c.color + "15",
                            color: c.color,
                            border: `1px solid ${c.color}${goal.category === c.name ? "70" : "30"}`,
                            fontWeight: goal.category === c.name ? 600 : 400,
                          }}
                        >
                          {goal.category === c.name ? <><Check size={9} className="inline mr-0.5" />{c.name}</> : c.name}
                        </button>
                      ))}
                      {goal.category && (
                        <button
                          onClick={() => setGoalCategory(goal.id, null)}
                          className="text-[10px] px-2.5 py-1 rounded-full transition-all"
                          style={{ background: "var(--cream-dark)", color: "var(--text-soft)", border: "1px solid transparent" }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Category management panel */}
        {managingGoalCats && (
          <div className="mt-4 pt-3 space-y-1.5" style={{ borderTop: "1px solid rgba(232,180,184,0.25)" }} onClick={e => e.stopPropagation()}>
            <p className="text-[10px] font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--text-soft)" }}>
              Categories
            </p>
            {goalCategories.map(cat => (
              <div key={cat.id} className="flex items-center gap-2 py-1">
                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                {editingCatId === cat.id ? (
                  <input
                    autoFocus
                    value={editingCatName}
                    onChange={e => setEditingCatName(e.target.value)}
                    onBlur={() => renameGoalCategory(cat.id)}
                    onKeyDown={e => { if (e.key === "Enter") renameGoalCategory(cat.id); if (e.key === "Escape") setEditingCatId(null); }}
                    className="flex-1 px-2 py-0.5 rounded-lg text-xs border-0 outline-none"
                    style={{ background: "var(--cream-dark)", color: "var(--text-dark)" }}
                  />
                ) : (
                  <button
                    onClick={() => { setEditingCatId(cat.id); setEditingCatName(cat.name); }}
                    className="flex-1 text-left text-sm hover:opacity-70 transition-opacity"
                    style={{ color: "var(--text-dark)" }}
                    title="Tap to rename"
                  >
                    {cat.name}
                  </button>
                )}
                {confirmDeleteCatId === cat.id ? (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => deleteGoalCategory(cat.id)} className="text-[10px] px-2 py-0.5 rounded-full font-medium" style={{ background: "var(--rose)", color: "white" }}>Del</button>
                    <button onClick={() => setConfirmDeleteCatId(null)} className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>No</button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteCatId(cat.id)}
                    className="w-5 h-5 flex items-center justify-center rounded-full opacity-40 hover:opacity-80 flex-shrink-0 transition-opacity"
                    style={{ color: "var(--text-soft)" }}
                  >
                    <X size={11} />
                  </button>
                )}
              </div>
            ))}
            <div className="flex gap-2 pt-1 items-center">
              <input
                value={addingCatName}
                onChange={e => setAddingCatName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addGoalCategory(); }}
                placeholder="New category…"
                className="flex-1 px-2 py-1 rounded-lg text-xs border-0 outline-none"
                style={{ background: "var(--cream-dark)", color: "var(--text-dark)" }}
              />
              <div className="flex gap-1">
                {["#8fada0","#c8b8e0","#e8b4b8","#d4a853","#b06070","#7060a0","#4ab89a","#c4785a"].map(c => (
                  <button
                    key={c}
                    onClick={() => setAddingCatColor(c)}
                    className="w-4 h-4 rounded-full flex-shrink-0 transition-transform hover:scale-110"
                    style={{ background: c, border: addingCatColor === c ? "2px solid var(--text-dark)" : "2px solid transparent" }}
                  />
                ))}
              </div>
              <button
                onClick={addGoalCategory}
                disabled={!addingCatName.trim()}
                className="btn-primary text-xs px-2 py-1 disabled:opacity-40 flex-shrink-0"
              >
                Add
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Weekly Hustle Targets */}
      <div className="card px-5 py-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">💪</span>
          <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
            Weekly Hustle Targets
          </h2>
          <button
            onClick={() => setShowAddTarget(v => !v)}
            className="ml-auto w-7 h-7 flex items-center justify-center rounded-full transition-colors hover:opacity-70"
            style={{ background: "#fdf8ec", color: "var(--gold)", border: "1.5px solid rgba(212,168,83,0.3)" }}
            aria-label="Add target"
          >
            <Plus size={15} />
          </button>
        </div>

        {showAddTarget && (
          <div className="card px-4 py-3 mb-3 space-y-3" style={{ background: "#fdf8ec", border: "1.5px solid rgba(212,168,83,0.25)" }}>
            <div className="flex gap-1.5 flex-wrap">
              {HUSTLE_OPTIONS.map(h => (
                <button
                  key={h.value}
                  onClick={() => setNewTargetHustle(h.value)}
                  className={`tag ${h.tagClass} text-xs cursor-pointer transition-all select-none`}
                  style={{ fontWeight: newTargetHustle === h.value ? 600 : 400, opacity: newTargetHustle === h.value ? 1 : 0.5 }}
                >
                  {newTargetHustle === h.value ? `✓ ${h.label}` : h.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                autoFocus
                value={newTargetText}
                onChange={e => setNewTargetText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addHustleTarget(); if (e.key === "Escape") setShowAddTarget(false); }}
                placeholder="e.g. List 5 items, Post 3x…"
                className="input-fairy flex-1 text-sm"
              />
              <input
                type="number"
                min={1}
                max={99}
                value={newTargetCount}
                onChange={e => setNewTargetCount(Math.max(1, parseInt(e.target.value) || 1))}
                className="input-fairy text-sm text-center"
                style={{ width: "52px" }}
                title="Goal number"
              />
              <button onClick={addHustleTarget} className="btn-primary text-sm px-3">Add</button>
            </div>
          </div>
        )}

        {hustleTargets.length === 0 && !showAddTarget ? (
          <p className="text-sm text-center py-3" style={{ color: "var(--text-soft)" }}>
            No hustle targets set for this week ✦
          </p>
        ) : (
          <div className="space-y-2.5">
            {hustleTargets.map(t => {
              const pct = Math.min(100, t.target_count > 0 ? Math.round((t.current_count / t.target_count) * 100) : 0);
              const done = t.current_count >= t.target_count;
              const tagClass = STREAM_COLORS[t.hustle] || "tag-sage";
              return (
                <div
                  key={t.id}
                  className="px-3 py-2.5 rounded-xl group space-y-1.5"
                  style={{ background: done ? "rgba(143,173,160,0.1)" : "rgba(250,246,240,0.8)", border: `1.5px solid ${done ? "rgba(143,173,160,0.3)" : "rgba(212,168,83,0.18)"}` }}
                >
                  <div className="flex items-center gap-2">
                    <span className={`tag ${tagClass} text-xs`}>{t.hustle}</span>
                    <span className="text-sm flex-1 leading-snug" style={{ color: done ? "var(--text-soft)" : "var(--text-dark)", textDecoration: done ? "line-through" : "none" }}>
                      {t.target_text}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => decrementTarget(t.id)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-sm font-bold transition-colors hover:opacity-70 select-none"
                        style={{ background: "var(--cream-dark)", color: "var(--text-mid)" }}
                        disabled={t.current_count === 0}
                      >−</button>
                      <span className="text-xs font-semibold tabular-nums" style={{ color: done ? "var(--sage)" : "var(--gold)", minWidth: "32px", textAlign: "center" }}>
                        {t.current_count}/{t.target_count}
                      </span>
                      <button
                        onClick={() => incrementTarget(t.id)}
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-sm font-bold transition-colors hover:opacity-70 select-none"
                        style={{ background: done ? "rgba(143,173,160,0.2)" : "rgba(212,168,83,0.15)", color: done ? "var(--sage)" : "var(--gold)" }}
                      >+</button>
                    </div>
                    <button
                      onClick={() => deleteHustleTarget(t.id)}
                      className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity"
                    >
                      <X size={13} style={{ color: "var(--text-soft)" }} />
                    </button>
                  </div>
                  <div className="progress-track" style={{ height: "4px" }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, background: done ? "var(--sage)" : "var(--gold)", transition: "width 0.3s ease" }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Google Calendar — Today's Schedule */}
      <div className="card px-5 py-4">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays size={18} style={{ color: "var(--sage)" }} />
          <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
            Today&apos;s Schedule
          </h2>
          {calConnected && (
            <button
              onClick={disconnectCalendar}
              className="ml-auto text-xs px-2 py-1 rounded-lg transition-colors hover:opacity-70"
              style={{ color: "var(--text-soft)", background: "var(--cream-dark)" }}
            >
              Disconnect
            </button>
          )}
        </div>

        {calLoading ? (
          <div className="space-y-2">
            {[1, 2].map(i => (
              <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: "var(--cream-dark)" }} />
            ))}
          </div>
        ) : !calConfigured ? (
          <div className="text-center py-5 space-y-2">
            <p className="text-sm" style={{ color: "var(--text-soft)" }}>
              Add <code className="px-1 rounded text-xs" style={{ background: "var(--cream-dark)" }}>GOOGLE_CLIENT_ID</code> and{" "}
              <code className="px-1 rounded text-xs" style={{ background: "var(--cream-dark)" }}>GOOGLE_CLIENT_SECRET</code> to your env vars to enable calendar sync.
            </p>
          </div>
        ) : !calConnected ? (
          <div className="flex flex-col items-center gap-3 py-5">
            <p className="text-sm text-center" style={{ color: "var(--text-soft)" }}>
              See today&apos;s events and push tasks &amp; habits straight to Google Calendar.
            </p>
            <a
              href="/api/calendar/auth"
              className="btn-primary text-sm"
              style={{ textDecoration: "none" }}
            >
              Connect Google Calendar
            </a>
          </div>
        ) : calEvents.length === 0 ? (
          <p className="text-sm text-center py-5" style={{ color: "var(--text-soft)" }}>
            Nothing scheduled today ✦
          </p>
        ) : (
          <div className="space-y-2">
            {calEvents.map(ev => (
              <a
                key={ev.id}
                href={ev.htmlLink ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-opacity hover:opacity-75"
                style={{ background: "rgba(184,212,200,0.15)", border: "1.5px solid rgba(143,173,160,0.25)", textDecoration: "none" }}
              >
                <div className="w-1 h-8 rounded-full flex-shrink-0" style={{ background: "var(--sage)" }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate" style={{ color: "var(--text-dark)" }}>{ev.title}</div>
                  <div className="text-xs" style={{ color: "var(--text-soft)" }}>
                    {ev.allDay ? "All day" : `${fmtTime(ev.start)} – ${fmtTime(ev.end)}`}
                  </div>
                </div>
                <span className="text-xs flex-shrink-0" style={{ color: "var(--text-soft)" }}>↗</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* This Week */}
      <div className="card px-5 py-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-lg">📆</span>
          <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>This Week</h2>
        </div>
        <div className="space-y-1">
          {daysOfWeek.map((day, idx) => {
            const isSat = idx === 6;
            const isSun = idx === 0;
            const isToday = idx === todayDayIdx;
            const slots = tutorClients.filter(c => c.session_day === day);
            const hasFixed = isSat || isSun;
            if (slots.length === 0 && !hasFixed) return null;
            return (
              <div
                key={day}
                className="flex items-start gap-3 px-3 py-2.5 rounded-xl"
                style={{ background: isToday ? "rgba(184,212,200,0.18)" : "transparent", border: isToday ? "1.5px solid rgba(143,173,160,0.25)" : "1.5px solid transparent" }}
              >
                <span className="text-xs font-semibold w-9 shrink-0 mt-0.5" style={{ color: isToday ? "var(--sage)" : "var(--text-soft)" }}>
                  {day.slice(0, 3)}
                </span>
                <div className="flex-1 flex flex-wrap gap-1.5">
                  {slots.map(c => (
                    <span key={c.name} className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: "var(--sage-pale)", color: "var(--sage)" }}>
                      {c.name} · {c.subject}{c.session_time ? ` · ${fmtSessionTime(c.session_time)}` : ""}
                    </span>
                  ))}
                  {isSat && (
                    <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: "rgba(237,232,245,0.7)", color: "var(--lavender)" }}>
                      🎬 Batch film
                    </span>
                  )}
                  {isSun && (
                    <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: "rgba(245,213,216,0.5)", color: "var(--rose)" }}>
                      📋 Weekly review · 18:00
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {tutorClients.length === 0 && (
            <p className="text-sm py-1 px-3" style={{ color: "var(--text-soft)" }}>
              Add students in <a href="/tutoring" className="underline" style={{ color: "var(--sage)" }}>Tutoring</a> to see your session slots here.
            </p>
          )}
        </div>
      </div>

      {/* Next Up */}
      {upcoming.length > 0 && (
        <div className="card px-5 py-4">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">⏭️</span>
            <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>Next Up</h2>
          </div>
          <div className="space-y-2">
            {upcoming.map((item, i) => {
              const days = daysUntil(item.date);
              const isPast = days !== null && days < 0;
              const isClose = days !== null && days >= 0 && days <= 30;
              const color = isPast ? "var(--rose)" : isClose ? "var(--gold)" : "var(--sage)";
              const typeEmoji = item.type === "pot" ? "💰" : item.type === "review" ? "⏱️" : item.type === "checklist" ? "✅" : "📌";
              return (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{ background: "rgba(250,246,240,0.8)", border: "1.5px solid rgba(200,184,224,0.2)" }}>
                  <span className="text-base">{typeEmoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-dark)" }}>{item.label}</p>
                    <p className="text-xs" style={{ color: "var(--text-soft)" }}>{fmtUpcomingDate(item.date)}</p>
                  </div>
                  <span className="text-xs font-semibold shrink-0 px-2 py-0.5 rounded-full" style={{ background: color + "18", color }}>
                    {days === null ? "" : days < 0 ? `${Math.abs(days)}d ago` : days === 0 ? "today" : `${days}d`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Income strip */}
      <a href="/income" className="card px-5 py-4 flex items-center gap-4 hover:shadow-md transition-shadow block" style={{ textDecoration: "none" }}>
        <span className="text-2xl">💸</span>
        <div className="flex-1">
          <div className="font-display font-bold italic text-lg" style={{ color: "var(--text-dark)" }}>
            {todayIncome > 0 ? `£${todayIncome.toFixed(2)} today` : "Income Tracker"}
          </div>
          <div className="text-xs" style={{ color: "var(--text-soft)" }}>
            {todayIncome > 0 ? "tap to log more or view full tracker" : "Log earnings · £5k summer goal"}
          </div>
        </div>
        <span className="text-lg" style={{ color: "var(--text-soft)" }}>→</span>
      </a>

      {/* DB not ready notice */}
      {!loading && !dbReady && (
        <div className="card px-5 py-5 text-center">
          <div className="text-2xl mb-3">🦋</div>
          <p className="font-display font-bold italic text-lg mb-1" style={{ color: "var(--text-dark)" }}>
            Connect your database
          </p>
          <p className="text-sm mb-4" style={{ color: "var(--text-soft)" }}>
            Add <code className="px-1 rounded" style={{ background: "var(--cream-dark)" }}>DATABASE_URL</code> to your environment, then initialise below.
          </p>
          <button
            className="btn-primary"
            onClick={async () => {
              const res = await fetch("/api/init", { method: "POST" });
              if (res.ok) fetchAll();
            }}
          >
            Initialise Database ✦
          </button>
        </div>
      )}
    </div>
  );
}
