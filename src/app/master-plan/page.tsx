"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, X, Pencil, Check, ChevronDown, ChevronUp } from "lucide-react";
import { differenceInDays, parseISO, format } from "date-fns";

// ── Types ──────────────────────────────────────────────────────────────────────
type Overview    = { mission?: string; income_note?: string };
type Priority    = { id: number; text: string; sort_order: number };
type TLEntry     = { id: number; label: string; subtitle: string | null; content: string | null; sort_order: number };
type Pot         = { id: number; name: string; rule: string | null; target_amount: string | null; saved_amount: string; sort_order: number };
type Trip        = { id: number; destination: string; period: string | null; budget_total: string | null; notes: string | null; sort_order: number };
type Rule        = { id: number; category: string; rule_text: string; sort_order: number };
type Project     = { id: number; title: string | null; start_date: string | null; end_date: string | null };
type ProjectItem = { id: number; text: string; completed: boolean; sort_order: number };
type OpenItem    = { id: number; text: string; completed: boolean; sort_order: number };
type Idea        = { id: number; text: string; created_at: string };

// ── Constants ──────────────────────────────────────────────────────────────────
const TABS = [
  { key: "overview",  label: "Overview",      emoji: "✦"  },
  { key: "timeline",  label: "10-Year Plan",  emoji: "🗺️" },
  { key: "pots",      label: "Savings Pots",  emoji: "💰" },
  { key: "trips",     label: "Trips",         emoji: "✈️" },
  { key: "rules",     label: "Rules",         emoji: "📋" },
  { key: "project",   label: "90-Day",        emoji: "⏱️" },
  { key: "open",      label: "Open Items",    emoji: "📌" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

// ── Helpers ────────────────────────────────────────────────────────────────────
function mp(body: Record<string, unknown>) {
  return fetch("/api/master-plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(r => r.json());
}

function fmtGBP(val: string | null | undefined) {
  if (!val) return null;
  const n = parseFloat(val);
  if (isNaN(n)) return null;
  return n >= 1000 ? `£${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : `£${n.toLocaleString()}`;
}

function CountdownBadge({ date, label, past = false }: { date: string | null; label: string; past?: boolean }) {
  if (!date) return null;
  try {
    const days = differenceInDays(parseISO(date), new Date());
    const color = past
      ? "var(--text-soft)"
      : days < 0 ? "var(--rose)" : days < 60 ? "var(--gold)" : "var(--sage)";
    const text = days < 0
      ? `${Math.abs(days)}d past ${label}`
      : days === 0 ? `${label} is today!`
      : `${days}d to ${label}`;
    return (
      <span className="text-xs px-2.5 py-1 rounded-full font-medium" style={{ background: color + "22", color }}>
        {text}
      </span>
    );
  } catch { return null; }
}

function safeDate(d: string | null) {
  if (!d) return "";
  try { return format(parseISO(String(d).slice(0, 10)), "d MMM yyyy"); }
  catch { return String(d).slice(0, 10); }
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function MasterPlanPage() {
  const [tab, setTab]           = useState<TabKey>("overview");
  const [loading, setLoading]   = useState(true);

  const [overview,      setOverview]      = useState<Overview>({});
  const [priorities,    setPriorities]    = useState<Priority[]>([]);
  const [timeline,      setTimeline]      = useState<TLEntry[]>([]);
  const [pots,          setPots]          = useState<Pot[]>([]);
  const [trips,         setTrips]         = useState<Trip[]>([]);
  const [rules,         setRules]         = useState<Rule[]>([]);
  const [project,       setProject]       = useState<Project | null>(null);
  const [projectItems,  setProjectItems]  = useState<ProjectItem[]>([]);
  const [openItems,     setOpenItems]     = useState<OpenItem[]>([]);
  const [ideas,         setIdeas]         = useState<Idea[]>([]);

  // ── editing state ──
  const [editMission,   setEditMission]   = useState(false);
  const [missionDraft,  setMissionDraft]  = useState("");
  const [editNote,      setEditNote]      = useState(false);
  const [noteDraft,     setNoteDraft]     = useState("");
  const [newPri,        setNewPri]        = useState("");
  const [editingPriId,  setEditingPriId]  = useState<number | null>(null);
  const [priDraft,      setPriDraft]      = useState("");

  const [expanded,      setExpanded]      = useState<Set<number>>(new Set());
  const [editingTLId,   setEditingTLId]   = useState<number | null>(null);
  const [tlDraft,       setTlDraft]       = useState({ label: "", subtitle: "", content: "" });
  const [addingTL,      setAddingTL]      = useState(false);
  const [newTL,         setNewTL]         = useState({ label: "", subtitle: "", content: "" });

  const [editingPotId,  setEditingPotId]  = useState<number | null>(null);
  const [potDraft,      setPotDraft]      = useState({ name: "", rule: "", target_amount: "", saved_amount: "" });
  const [addingPot,     setAddingPot]     = useState(false);
  const [newPot,        setNewPot]        = useState({ name: "", rule: "", target_amount: "" });
  const [editSavedId,   setEditSavedId]   = useState<number | null>(null);
  const [savedDraft,    setSavedDraft]    = useState("");

  const [editingTripId, setEditingTripId] = useState<number | null>(null);
  const [tripDraft,     setTripDraft]     = useState({ destination: "", period: "", budget_total: "", notes: "" });
  const [addingTrip,    setAddingTrip]    = useState(false);
  const [newTrip,       setNewTrip]       = useState({ destination: "", period: "", budget_total: "", notes: "" });

  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleDraft,     setRuleDraft]     = useState("");
  const [addingRuleCat, setAddingRuleCat] = useState<string | null>(null);
  const [newRuleText,   setNewRuleText]   = useState("");
  const [addingCat,     setAddingCat]     = useState(false);
  const [newCatName,    setNewCatName]    = useState("");
  const [newCatRule,    setNewCatRule]    = useState("");

  const [editingProj,   setEditingProj]   = useState(false);
  const [projDraft,     setProjDraft]     = useState({ title: "", start_date: "", end_date: "" });
  const [newPI,         setNewPI]         = useState("");

  const [newOpen,       setNewOpen]       = useState("");
  const [editingOIId,   setEditingOIId]   = useState<number | null>(null);
  const [oiDraft,       setOiDraft]       = useState("");
  const [newIdea,       setNewIdea]       = useState("");

  // ── data fetch ──────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    try {
      const res  = await fetch("/api/master-plan", { cache: "no-store" });
      const data = await res.json();
      setOverview(data.overview  || {});
      setPriorities(data.priorities || []);
      setTimeline(data.timeline  || []);
      setPots(data.pots          || []);
      setTrips(data.trips        || []);
      setRules(data.rules        || []);
      setProject(data.project    || null);
      setProjectItems(data.projectItems || []);
      setOpenItems(data.openItems || []);
      setIdeas(data.ideas        || []);
    } catch { /* silent */ }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── OVERVIEW actions ────────────────────────────────────────────────────────
  const saveMission = async () => {
    setOverview(o => ({ ...o, mission: missionDraft }));
    setEditMission(false);
    await mp({ action: "set_overview", key: "mission", value: missionDraft });
  };
  const saveNote = async () => {
    setOverview(o => ({ ...o, income_note: noteDraft }));
    setEditNote(false);
    await mp({ action: "set_overview", key: "income_note", value: noteDraft });
  };
  const addPriority = async () => {
    if (!newPri.trim()) return;
    const data = await mp({ action: "add_priority", text: newPri.trim(), sortOrder: priorities.length + 1 });
    if (data.priority) setPriorities(p => [...p, data.priority]);
    setNewPri("");
  };
  const savePriority = async (id: number) => {
    if (!priDraft.trim()) return;
    const data = await mp({ action: "update_priority", id, text: priDraft.trim() });
    if (data.priority) setPriorities(p => p.map(x => x.id === id ? data.priority : x));
    setEditingPriId(null);
  };
  const deletePriority = async (id: number) => {
    setPriorities(p => p.filter(x => x.id !== id));
    await mp({ action: "delete_priority", id });
  };

  // ── TIMELINE actions ────────────────────────────────────────────────────────
  const toggleExpanded = (id: number) =>
    setExpanded(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const saveTL = async (id: number) => {
    const data = await mp({ action: "update_timeline", id, ...tlDraft });
    if (data.entry) setTimeline(t => t.map(x => x.id === id ? data.entry : x));
    setEditingTLId(null);
  };
  const addTL = async () => {
    if (!newTL.label.trim()) return;
    const data = await mp({ action: "add_timeline", ...newTL, sortOrder: timeline.length + 1 });
    if (data.entry) setTimeline(t => [...t, data.entry]);
    setNewTL({ label: "", subtitle: "", content: "" });
    setAddingTL(false);
  };
  const deleteTL = async (id: number) => {
    setTimeline(t => t.filter(x => x.id !== id));
    await mp({ action: "delete_timeline", id });
  };

  // ── POTS actions ────────────────────────────────────────────────────────────
  const savePot = async (id: number) => {
    const data = await mp({ action: "update_pot", id, name: potDraft.name, rule: potDraft.rule, targetAmount: parseFloat(potDraft.target_amount) || null, savedAmount: parseFloat(potDraft.saved_amount) || 0 });
    if (data.pot) setPots(p => p.map(x => x.id === id ? data.pot : x));
    setEditingPotId(null);
  };
  const addPot = async () => {
    if (!newPot.name.trim()) return;
    const data = await mp({ action: "add_pot", name: newPot.name, rule: newPot.rule, targetAmount: parseFloat(newPot.target_amount) || null });
    if (data.pot) setPots(p => [...p, data.pot]);
    setNewPot({ name: "", rule: "", target_amount: "" });
    setAddingPot(false);
  };
  const saveSaved = async (id: number) => {
    const val = parseFloat(savedDraft) || 0;
    const data = await mp({ action: "update_saved", id, savedAmount: val });
    if (data.pot) setPots(p => p.map(x => x.id === id ? data.pot : x));
    setEditSavedId(null);
  };
  const deletePot = async (id: number) => {
    setPots(p => p.filter(x => x.id !== id));
    await mp({ action: "delete_pot", id });
  };

  // ── TRIPS actions ───────────────────────────────────────────────────────────
  const saveTrip = async (id: number) => {
    const data = await mp({ action: "update_trip", id, destination: tripDraft.destination, period: tripDraft.period, budgetTotal: parseFloat(tripDraft.budget_total ?? "") || null, notes: tripDraft.notes });
    if (data.trip) setTrips(t => t.map(x => x.id === id ? data.trip : x));
    setEditingTripId(null);
  };
  const addTrip = async () => {
    if (!newTrip.destination.trim()) return;
    const data = await mp({ action: "add_trip", destination: newTrip.destination, period: newTrip.period, budgetTotal: parseFloat(newTrip.budget_total) || null, notes: newTrip.notes });
    if (data.trip) setTrips(t => [...t, data.trip]);
    setNewTrip({ destination: "", period: "", budget_total: "", notes: "" });
    setAddingTrip(false);
  };
  const deleteTrip = async (id: number) => {
    setTrips(t => t.filter(x => x.id !== id));
    await mp({ action: "delete_trip", id });
  };

  // ── RULES actions ───────────────────────────────────────────────────────────
  const saveRule = async (id: number, category: string) => {
    const data = await mp({ action: "update_rule", id, ruleText: ruleDraft, category });
    if (data.rule) setRules(r => r.map(x => x.id === id ? data.rule : x));
    setEditingRuleId(null);
  };
  const addRule = async (category: string) => {
    if (!newRuleText.trim()) return;
    const data = await mp({ action: "add_rule", category, ruleText: newRuleText.trim() });
    if (data.rule) setRules(r => [...r, data.rule]);
    setNewRuleText("");
    setAddingRuleCat(null);
  };
  const addCategoryWithRule = async () => {
    if (!newCatName.trim() || !newCatRule.trim()) return;
    const data = await mp({ action: "add_rule", category: newCatName.trim(), ruleText: newCatRule.trim() });
    if (data.rule) setRules(r => [...r, data.rule]);
    setNewCatName(""); setNewCatRule(""); setAddingCat(false);
  };
  const deleteRule = async (id: number) => {
    setRules(r => r.filter(x => x.id !== id));
    await mp({ action: "delete_rule", id });
  };

  // ── PROJECT actions ─────────────────────────────────────────────────────────
  const saveProject = async () => {
    if (!project) return;
    const data = await mp({ action: "update_project", id: project.id, title: projDraft.title, startDate: projDraft.start_date || null, endDate: projDraft.end_date || null });
    if (data.project) setProject(data.project);
    setEditingProj(false);
  };
  const addPI = async () => {
    if (!newPI.trim()) return;
    const data = await mp({ action: "add_project_item", text: newPI.trim() });
    if (data.item) setProjectItems(p => [...p, data.item]);
    setNewPI("");
  };
  const togglePI = async (id: number, completed: boolean) => {
    setProjectItems(p => p.map(x => x.id === id ? { ...x, completed: !completed } : x));
    await mp({ action: "toggle_project_item", id, completed: !completed });
  };
  const deletePI = async (id: number) => {
    setProjectItems(p => p.filter(x => x.id !== id));
    await mp({ action: "delete_project_item", id });
  };

  // ── OPEN ITEMS actions ──────────────────────────────────────────────────────
  const addOpenItem = async () => {
    if (!newOpen.trim()) return;
    const data = await mp({ action: "add_open_item", text: newOpen.trim() });
    if (data.item) setOpenItems(o => [...o, data.item]);
    setNewOpen("");
  };
  const toggleOI = async (id: number, completed: boolean) => {
    setOpenItems(o => o.map(x => x.id === id ? { ...x, completed: !completed } : x));
    await mp({ action: "toggle_open_item", id, completed: !completed });
  };
  const saveOI = async (id: number) => {
    if (!oiDraft.trim()) return;
    const data = await mp({ action: "update_open_item", id, text: oiDraft.trim() });
    if (data.item) setOpenItems(o => o.map(x => x.id === id ? data.item : x));
    setEditingOIId(null);
  };
  const deleteOI = async (id: number) => {
    setOpenItems(o => o.filter(x => x.id !== id));
    await mp({ action: "delete_open_item", id });
  };
  const addIdea = async () => {
    if (!newIdea.trim()) return;
    const data = await mp({ action: "add_idea", text: newIdea.trim() });
    if (data.idea) setIdeas(i => [data.idea, ...i]);
    setNewIdea("");
  };
  const deleteIdea = async (id: number) => {
    setIdeas(i => i.filter(x => x.id !== id));
    await mp({ action: "delete_idea", id });
  };

  // ── Derived ─────────────────────────────────────────────────────────────────
  const ruleCategories = [...new Set(rules.map(r => r.category))];
  const doneItems = projectItems.filter(i => i.completed).length;

  if (loading) return (
    <div className="card px-5 py-10 text-center">
      <p style={{ color: "var(--text-soft)" }}>Loading master plan…</p>
    </div>
  );

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 py-2">
      {/* Header */}
      <div className="card px-6 py-5" style={{
        background: "linear-gradient(135deg, rgba(222,238,232,0.9) 0%, rgba(237,232,245,0.8) 50%, rgba(245,213,216,0.7) 100%)",
      }}>
        <h1 className="font-display font-black italic text-3xl md:text-4xl mb-1" style={{ color: "var(--text-dark)" }}>
          Master Plan 🗺️
        </h1>
        <p className="text-sm" style={{ color: "var(--text-soft)" }}>
          The 10-year vision, pots, trips and rules
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-all shrink-0"
            style={{
              background: tab === t.key ? "var(--sage)" : "rgba(255,255,255,0.7)",
              color: tab === t.key ? "white" : "var(--text-mid)",
              border: tab === t.key ? "1px solid transparent" : "1px solid rgba(200,184,224,0.3)",
            }}
          >
            <span>{t.emoji}</span>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ──────────────────────────────────────────────────────────── */}
      {tab === "overview" && (
        <div className="space-y-4">
          {/* Mission */}
          <div className="card px-5 py-4">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg">🌟</span>
              <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>Mission</h2>
              {!editMission && (
                <button
                  onClick={() => { setEditMission(true); setMissionDraft(overview.mission || ""); }}
                  className="ml-auto w-7 h-7 flex items-center justify-center rounded-full transition-opacity hover:opacity-70"
                  style={{ background: "var(--sage-pale)", color: "var(--sage)" }}
                >
                  <Pencil size={13} />
                </button>
              )}
            </div>
            {editMission ? (
              <div className="space-y-2">
                <textarea
                  autoFocus
                  className="input-fairy w-full text-sm resize-none"
                  rows={4}
                  value={missionDraft}
                  onChange={e => setMissionDraft(e.target.value)}
                  style={{ background: "rgba(255,255,255,0.7)" }}
                />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setEditMission(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                  <button onClick={saveMission} className="btn-primary text-xs px-4 py-1.5">Save</button>
                </div>
              </div>
            ) : (
              <p className="font-display font-bold italic text-lg leading-snug" style={{ color: "var(--text-mid)" }}>
                &ldquo;{overview.mission || "No mission set yet."}&rdquo;
              </p>
            )}
          </div>

          {/* Priorities */}
          <div className="card px-5 py-4">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">🎯</span>
              <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>
                Next 2 Years — Priority Order
              </h2>
            </div>
            <ol className="space-y-2">
              {priorities.map((p, i) => (
                <li key={p.id} className="flex items-start gap-3 group">
                  <span className="font-display font-bold italic text-xl mt-0.5 select-none w-6 shrink-0" style={{ color: "var(--rose)" }}>{i + 1}.</span>
                  {editingPriId === p.id ? (
                    <div className="flex-1 flex gap-2">
                      <input
                        autoFocus
                        className="input-fairy flex-1 text-sm"
                        value={priDraft}
                        onChange={e => setPriDraft(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") savePriority(p.id); if (e.key === "Escape") setEditingPriId(null); }}
                      />
                      <button onClick={() => savePriority(p.id)} className="w-7 h-7 flex items-center justify-center rounded-full" style={{ background: "var(--sage)", color: "white" }}><Check size={13} /></button>
                    </div>
                  ) : (
                    <span
                      className="flex-1 text-sm leading-snug pt-0.5 cursor-pointer hover:opacity-70 transition-opacity"
                      style={{ color: "var(--text-dark)" }}
                      onClick={() => { setEditingPriId(p.id); setPriDraft(p.text); }}
                    >
                      {p.text}
                    </span>
                  )}
                  <button
                    onClick={() => deletePriority(p.id)}
                    className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity mt-0.5 shrink-0"
                  >
                    <X size={13} style={{ color: "var(--text-soft)" }} />
                  </button>
                </li>
              ))}
            </ol>
            <div className="flex gap-2 mt-4">
              <input
                className="input-fairy flex-1 text-sm"
                placeholder="Add a priority…"
                value={newPri}
                onChange={e => setNewPri(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addPriority(); }}
                style={{ background: "rgba(255,255,255,0.7)" }}
              />
              <button onClick={addPriority} className="btn-primary text-xs px-4">Add</button>
            </div>
          </div>

          {/* Income note */}
          <div className="card px-5 py-4" style={{ background: "rgba(253,248,236,0.85)", border: "1px solid rgba(212,168,83,0.3)" }}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">💡</span>
              <h3 className="font-medium text-sm" style={{ color: "var(--text-dark)" }}>Note on income</h3>
              {!editNote && (
                <button
                  onClick={() => { setEditNote(true); setNoteDraft(overview.income_note || ""); }}
                  className="ml-auto w-6 h-6 flex items-center justify-center rounded-full hover:opacity-70"
                  style={{ background: "rgba(212,168,83,0.15)", color: "var(--gold)" }}
                >
                  <Pencil size={11} />
                </button>
              )}
            </div>
            {editNote ? (
              <div className="space-y-2">
                <textarea
                  autoFocus
                  className="input-fairy w-full text-sm resize-none"
                  rows={3}
                  value={noteDraft}
                  onChange={e => setNoteDraft(e.target.value)}
                  style={{ background: "rgba(255,255,255,0.7)" }}
                />
                <div className="flex gap-2 justify-end">
                  <button onClick={() => setEditNote(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                  <button onClick={saveNote} className="btn-primary text-xs px-4 py-1.5">Save</button>
                </div>
              </div>
            ) : (
              <p className="text-sm" style={{ color: "var(--text-mid)" }}>{overview.income_note}</p>
            )}
          </div>
        </div>
      )}

      {/* ── 10-YEAR PLAN ──────────────────────────────────────────────────────── */}
      {tab === "timeline" && (
        <div className="space-y-3">
          {timeline.map((entry, idx) => {
            const isOpen = expanded.has(entry.id);
            const isEditing = editingTLId === entry.id;
            const colors = ["var(--sage)", "var(--lavender)", "var(--rose)", "var(--gold)", "var(--sage)"];
            const color = colors[idx % colors.length];
            return (
              <div
                key={entry.id}
                className="card overflow-hidden"
                style={{ border: `1.5px solid ${color}30` }}
              >
                <div className="px-5 py-4">
                  <div className="flex items-start gap-3">
                    <div className="w-1 rounded-full flex-shrink-0 mt-1" style={{ background: color, height: "40px" }} />
                    <div className="flex-1 min-w-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            autoFocus
                            className="input-fairy w-full text-sm font-semibold"
                            placeholder="Year label (e.g. Year 1 (2027))"
                            value={tlDraft.label}
                            onChange={e => setTlDraft(d => ({ ...d, label: e.target.value }))}
                          />
                          <input
                            className="input-fairy w-full text-sm"
                            placeholder="Subtitle (e.g. Foundation)"
                            value={tlDraft.subtitle}
                            onChange={e => setTlDraft(d => ({ ...d, subtitle: e.target.value }))}
                          />
                          <textarea
                            className="input-fairy w-full text-sm resize-none"
                            rows={4}
                            placeholder="Detail…"
                            value={tlDraft.content}
                            onChange={e => setTlDraft(d => ({ ...d, content: e.target.value }))}
                          />
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => setEditingTLId(null)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                            <button onClick={() => saveTL(entry.id)} className="btn-primary text-xs px-4 py-1.5">Save</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-bold italic text-lg" style={{ color: "var(--text-dark)" }}>{entry.label}</span>
                            {entry.subtitle && (
                              <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: color + "20", color }}>
                                {entry.subtitle}
                              </span>
                            )}
                          </div>
                          {isOpen && entry.content && (
                            <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--text-mid)" }}>{entry.content}</p>
                          )}
                        </>
                      )}
                    </div>
                    {!isEditing && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => { setEditingTLId(entry.id); setTlDraft({ label: entry.label, subtitle: entry.subtitle || "", content: entry.content || "" }); }}
                          className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity"
                          style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          onClick={() => deleteTL(entry.id)}
                          className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity"
                          style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}
                        >
                          <X size={12} />
                        </button>
                        <button
                          onClick={() => toggleExpanded(entry.id)}
                          className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity"
                          style={{ background: color + "20", color }}
                        >
                          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {addingTL ? (
            <div className="card px-5 py-4 space-y-2">
              <input autoFocus className="input-fairy w-full text-sm" placeholder="Year label…" value={newTL.label} onChange={e => setNewTL(d => ({ ...d, label: e.target.value }))} />
              <input className="input-fairy w-full text-sm" placeholder="Subtitle…" value={newTL.subtitle} onChange={e => setNewTL(d => ({ ...d, subtitle: e.target.value }))} />
              <textarea className="input-fairy w-full text-sm resize-none" rows={3} placeholder="Detail…" value={newTL.content} onChange={e => setNewTL(d => ({ ...d, content: e.target.value }))} />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setAddingTL(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                <button onClick={addTL} className="btn-primary text-xs px-4 py-1.5">Add</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingTL(true)}
              className="w-full card px-4 py-3 flex items-center justify-center gap-2 text-sm transition-opacity hover:opacity-70"
              style={{ color: "var(--text-soft)", border: "1.5px dashed rgba(200,184,224,0.4)" }}
            >
              <Plus size={15} /> Add timeline entry
            </button>
          )}
        </div>
      )}

      {/* ── SAVINGS POTS ──────────────────────────────────────────────────────── */}
      {tab === "pots" && (
        <div className="space-y-3">
          <p className="text-xs px-1" style={{ color: "var(--text-soft)" }}>
            Order: Tax first, then Emergency Fund, Brooklyn, then the rest in small fixed amounts.
          </p>
          {pots.map(pot => {
            const target = pot.target_amount ? parseFloat(pot.target_amount) : null;
            const saved  = parseFloat(pot.saved_amount) || 0;
            const pct    = target && target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : null;
            const done   = pct !== null && pct >= 100;
            const isEditing = editingPotId === pot.id;
            const isSavedEdit = editSavedId === pot.id;
            return (
              <div key={pot.id} className="card px-5 py-4" style={{ border: done ? "1.5px solid rgba(143,173,160,0.5)" : "1px solid rgba(255,255,255,0.9)" }}>
                {isEditing ? (
                  <div className="space-y-2">
                    <input autoFocus className="input-fairy w-full text-sm font-semibold" placeholder="Pot name" value={potDraft.name} onChange={e => setPotDraft(d => ({ ...d, name: e.target.value }))} />
                    <textarea className="input-fairy w-full text-sm resize-none" rows={3} placeholder="Rule…" value={potDraft.rule} onChange={e => setPotDraft(d => ({ ...d, rule: e.target.value }))} />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="text-xs mb-1 block" style={{ color: "var(--text-soft)" }}>Target (£)</label>
                        <input className="input-fairy w-full text-sm" type="number" placeholder="Leave blank if no target" value={potDraft.target_amount} onChange={e => setPotDraft(d => ({ ...d, target_amount: e.target.value }))} />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs mb-1 block" style={{ color: "var(--text-soft)" }}>Saved (£)</label>
                        <input className="input-fairy w-full text-sm" type="number" placeholder="0" value={potDraft.saved_amount} onChange={e => setPotDraft(d => ({ ...d, saved_amount: e.target.value }))} />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-between">
                      <button onClick={() => deletePot(pot.id)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--rose-pale)", color: "var(--rose)" }}>Delete</button>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingPotId(null)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                        <button onClick={() => savePot(pot.id)} className="btn-primary text-xs px-4 py-1.5">Save</button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm" style={{ color: "var(--text-dark)" }}>{pot.name}</span>
                          {done && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--sage-pale)", color: "var(--sage)" }}>✓ Done</span>}
                        </div>
                        {pot.rule && <p className="text-xs mt-1 leading-snug" style={{ color: "var(--text-soft)" }}>{pot.rule}</p>}
                      </div>
                      <button
                        onClick={() => { setEditingPotId(pot.id); setPotDraft({ name: pot.name, rule: pot.rule || "", target_amount: pot.target_amount || "", saved_amount: pot.saved_amount || "0" }); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity shrink-0"
                        style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}
                      >
                        <Pencil size={12} />
                      </button>
                    </div>
                    <div className="flex items-center gap-3 mt-3">
                      {isSavedEdit ? (
                        <div className="flex gap-2 flex-1">
                          <input
                            autoFocus
                            type="number"
                            className="input-fairy flex-1 text-sm"
                            value={savedDraft}
                            onChange={e => setSavedDraft(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") saveSaved(pot.id); if (e.key === "Escape") setEditSavedId(null); }}
                            style={{ background: "rgba(255,255,255,0.8)" }}
                          />
                          <button onClick={() => saveSaved(pot.id)} className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "var(--sage)", color: "white" }}><Check size={14} /></button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditSavedId(pot.id); setSavedDraft(pot.saved_amount || "0"); }}
                          className="text-sm font-semibold hover:opacity-70 transition-opacity"
                          style={{ color: done ? "var(--sage)" : "var(--text-dark)" }}
                          title="Tap to update"
                        >
                          {fmtGBP(pot.saved_amount) ?? "£0"}
                        </button>
                      )}
                      {target && (
                        <span className="text-xs" style={{ color: "var(--text-soft)" }}>of {fmtGBP(pot.target_amount)}</span>
                      )}
                      {pct !== null && (
                        <span className="text-xs font-medium ml-auto" style={{ color: done ? "var(--sage)" : "var(--text-mid)" }}>{pct}%</span>
                      )}
                    </div>
                    {pct !== null && (
                      <div className="progress-track mt-2" style={{ height: "6px" }}>
                        <div
                          className="progress-fill transition-all duration-300"
                          style={{ width: `${pct}%`, background: done ? "var(--sage)" : "var(--gold)" }}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}

          {addingPot ? (
            <div className="card px-5 py-4 space-y-2">
              <input autoFocus className="input-fairy w-full text-sm" placeholder="Pot name" value={newPot.name} onChange={e => setNewPot(d => ({ ...d, name: e.target.value }))} />
              <input className="input-fairy w-full text-sm" placeholder="Rule…" value={newPot.rule} onChange={e => setNewPot(d => ({ ...d, rule: e.target.value }))} />
              <input className="input-fairy w-full text-sm" type="number" placeholder="Target (£) — leave blank if none" value={newPot.target_amount} onChange={e => setNewPot(d => ({ ...d, target_amount: e.target.value }))} />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setAddingPot(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                <button onClick={addPot} className="btn-primary text-xs px-4 py-1.5">Add Pot</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingPot(true)}
              className="w-full card px-4 py-3 flex items-center justify-center gap-2 text-sm transition-opacity hover:opacity-70"
              style={{ color: "var(--text-soft)", border: "1.5px dashed rgba(200,184,224,0.4)" }}
            >
              <Plus size={15} /> Add savings pot
            </button>
          )}
        </div>
      )}

      {/* ── TRIPS ─────────────────────────────────────────────────────────────── */}
      {tab === "trips" && (
        <div className="space-y-4">
          {trips.map(trip => {
            const isEditing = editingTripId === trip.id;
            const budget = trip.budget_total ? parseFloat(trip.budget_total) : null;
            return (
              <div key={trip.id} className="card px-5 py-4">
                {isEditing ? (
                  <div className="space-y-2">
                    <input autoFocus className="input-fairy w-full text-sm" placeholder="Destination" value={tripDraft.destination} onChange={e => setTripDraft(d => ({ ...d, destination: e.target.value }))} />
                    <div className="flex gap-2">
                      <input className="input-fairy flex-1 text-sm" placeholder="When (e.g. April 2027)" value={tripDraft.period} onChange={e => setTripDraft(d => ({ ...d, period: e.target.value }))} />
                      <input className="input-fairy flex-1 text-sm" type="number" placeholder="Budget (£)" value={tripDraft.budget_total ?? ""} onChange={e => setTripDraft(d => ({ ...d, budget_total: e.target.value }))} />
                    </div>
                    <textarea className="input-fairy w-full text-sm resize-none" rows={4} placeholder="Notes…" value={tripDraft.notes || ""} onChange={e => setTripDraft(d => ({ ...d, notes: e.target.value }))} />
                    <div className="flex gap-2 justify-between">
                      <button onClick={() => deleteTrip(trip.id)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--rose-pale)", color: "var(--rose)" }}>Delete</button>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingTripId(null)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                        <button onClick={() => saveTrip(trip.id)} className="btn-primary text-xs px-4 py-1.5">Save</button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <span className="text-2xl mt-0.5">✈️</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold italic text-lg" style={{ color: "var(--text-dark)" }}>{trip.destination}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {trip.period && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "var(--lavender-pale)", color: "var(--lavender)" }}>{trip.period}</span>}
                          {budget && <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: "rgba(212,168,83,0.15)", color: "var(--gold)" }}>Budget ~{fmtGBP(trip.budget_total)}</span>}
                        </div>
                        {trip.notes && <p className="text-sm mt-2 leading-relaxed" style={{ color: "var(--text-mid)" }}>{trip.notes}</p>}
                      </div>
                      <button
                        onClick={() => { setEditingTripId(trip.id); setTripDraft({ destination: trip.destination, period: trip.period || "", budget_total: trip.budget_total || "", notes: trip.notes || "" }); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity shrink-0"
                        style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}
                      >
                        <Pencil size={12} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {addingTrip ? (
            <div className="card px-5 py-4 space-y-2">
              <input autoFocus className="input-fairy w-full text-sm" placeholder="Destination" value={newTrip.destination} onChange={e => setNewTrip(d => ({ ...d, destination: e.target.value }))} />
              <div className="flex gap-2">
                <input className="input-fairy flex-1 text-sm" placeholder="When" value={newTrip.period} onChange={e => setNewTrip(d => ({ ...d, period: e.target.value }))} />
                <input className="input-fairy flex-1 text-sm" type="number" placeholder="Budget (£)" value={newTrip.budget_total} onChange={e => setNewTrip(d => ({ ...d, budget_total: e.target.value }))} />
              </div>
              <textarea className="input-fairy w-full text-sm resize-none" rows={3} placeholder="Notes…" value={newTrip.notes} onChange={e => setNewTrip(d => ({ ...d, notes: e.target.value }))} />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setAddingTrip(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                <button onClick={addTrip} className="btn-primary text-xs px-4 py-1.5">Add Trip</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingTrip(true)}
              className="w-full card px-4 py-3 flex items-center justify-center gap-2 text-sm transition-opacity hover:opacity-70"
              style={{ color: "var(--text-soft)", border: "1.5px dashed rgba(200,184,224,0.4)" }}
            >
              <Plus size={15} /> Add trip
            </button>
          )}
        </div>
      )}

      {/* ── RULES ─────────────────────────────────────────────────────────────── */}
      {tab === "rules" && (
        <div className="space-y-5">
          {ruleCategories.map(cat => {
            const catRules = rules.filter(r => r.category === cat);
            return (
              <div key={cat} className="card px-5 py-4">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="font-display font-bold italic text-lg" style={{ color: "var(--text-dark)" }}>{cat}</h3>
                  <button
                    onClick={() => { setAddingRuleCat(cat); setNewRuleText(""); }}
                    className="ml-auto w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity"
                    style={{ background: "var(--sage-pale)", color: "var(--sage)" }}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <ul className="space-y-2">
                  {catRules.map(rule => (
                    <li key={rule.id} className="group flex items-start gap-2.5">
                      <span className="shrink-0 mt-1" style={{ color: "var(--rose)" }}>✦</span>
                      {editingRuleId === rule.id ? (
                        <div className="flex-1 flex gap-2">
                          <textarea
                            autoFocus
                            className="input-fairy flex-1 text-sm resize-none"
                            rows={3}
                            value={ruleDraft}
                            onChange={e => setRuleDraft(e.target.value)}
                          />
                          <div className="flex flex-col gap-1">
                            <button onClick={() => saveRule(rule.id, cat)} className="w-7 h-7 flex items-center justify-center rounded-xl" style={{ background: "var(--sage)", color: "white" }}><Check size={12} /></button>
                            <button onClick={() => setEditingRuleId(null)} className="w-7 h-7 flex items-center justify-center rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}><X size={12} /></button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span
                            className="flex-1 text-sm leading-relaxed cursor-pointer hover:opacity-70 transition-opacity"
                            style={{ color: "var(--text-mid)" }}
                            onClick={() => { setEditingRuleId(rule.id); setRuleDraft(rule.rule_text); }}
                          >
                            {rule.rule_text}
                          </span>
                          <button
                            onClick={() => deleteRule(rule.id)}
                            className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity mt-0.5 shrink-0"
                          >
                            <X size={12} style={{ color: "var(--text-soft)" }} />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {addingRuleCat === cat && (
                  <div className="mt-3 flex gap-2">
                    <textarea
                      autoFocus
                      className="input-fairy flex-1 text-sm resize-none"
                      rows={2}
                      placeholder="New rule…"
                      value={newRuleText}
                      onChange={e => setNewRuleText(e.target.value)}
                      onKeyDown={e => { if (e.key === "Escape") setAddingRuleCat(null); }}
                    />
                    <div className="flex flex-col gap-1">
                      <button onClick={() => addRule(cat)} className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "var(--sage)", color: "white" }}><Check size={13} /></button>
                      <button onClick={() => setAddingRuleCat(null)} className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}><X size={13} /></button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add new category */}
          {addingCat ? (
            <div className="card px-5 py-4 space-y-2">
              <input autoFocus className="input-fairy w-full text-sm" placeholder="Category name…" value={newCatName} onChange={e => setNewCatName(e.target.value)} />
              <textarea className="input-fairy w-full text-sm resize-none" rows={2} placeholder="First rule in this category…" value={newCatRule} onChange={e => setNewCatRule(e.target.value)} />
              <div className="flex gap-2 justify-end">
                <button onClick={() => setAddingCat(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                <button onClick={addCategoryWithRule} className="btn-primary text-xs px-4 py-1.5">Add Category</button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setAddingCat(true)}
              className="w-full card px-4 py-3 flex items-center justify-center gap-2 text-sm transition-opacity hover:opacity-70"
              style={{ color: "var(--text-soft)", border: "1.5px dashed rgba(200,184,224,0.4)" }}
            >
              <Plus size={15} /> Add new category
            </button>
          )}
        </div>
      )}

      {/* ── 90-DAY PROJECT ────────────────────────────────────────────────────── */}
      {tab === "project" && (
        <div className="space-y-4">
          {project && (
            <>
              {/* Project header card */}
              <div className="card px-5 py-5" style={{ background: "linear-gradient(135deg, rgba(222,238,232,0.9) 0%, rgba(237,232,245,0.7) 100%)" }}>
                {editingProj ? (
                  <div className="space-y-2">
                    <input autoFocus className="input-fairy w-full font-semibold" placeholder="Project title" value={projDraft.title} onChange={e => setProjDraft(d => ({ ...d, title: e.target.value }))} />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="text-xs mb-1 block" style={{ color: "var(--text-soft)" }}>Start</label>
                        <input className="input-fairy w-full text-sm" type="date" value={projDraft.start_date} onChange={e => setProjDraft(d => ({ ...d, start_date: e.target.value }))} />
                      </div>
                      <div className="flex-1">
                        <label className="text-xs mb-1 block" style={{ color: "var(--text-soft)" }}>End</label>
                        <input className="input-fairy w-full text-sm" type="date" value={projDraft.end_date} onChange={e => setProjDraft(d => ({ ...d, end_date: e.target.value }))} />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => setEditingProj(false)} className="text-xs px-3 py-1.5 rounded-xl" style={{ background: "var(--cream-dark)", color: "var(--text-soft)" }}>Cancel</button>
                      <button onClick={saveProject} className="btn-primary text-xs px-4 py-1.5">Save</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <p className="text-xs uppercase tracking-widest font-semibold mb-1" style={{ color: "var(--text-soft)" }}>90-Day Project</p>
                        <h2 className="font-display font-bold italic text-2xl" style={{ color: "var(--text-dark)" }}>
                          {project.title || "Untitled project"}
                        </h2>
                        {(project.start_date || project.end_date) && (
                          <p className="text-xs mt-1" style={{ color: "var(--text-soft)" }}>
                            {safeDate(project.start_date)} {project.start_date && project.end_date ? "→" : ""} {safeDate(project.end_date)}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => { setEditingProj(true); setProjDraft({ title: project.title || "", start_date: project.start_date || "", end_date: project.end_date || "" }); }}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:opacity-70 transition-opacity"
                        style={{ background: "rgba(255,255,255,0.6)", color: "var(--text-soft)" }}
                      >
                        <Pencil size={12} />
                      </button>
                    </div>
                    <div className="flex gap-2 mt-3 flex-wrap">
                      <CountdownBadge date={project.start_date} label="start" />
                      <CountdownBadge date={project.end_date} label="end" />
                    </div>
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs" style={{ color: "var(--text-soft)" }}>Checklist progress</span>
                        <span className="text-xs font-semibold" style={{ color: "var(--sage)" }}>{doneItems}/{projectItems.length}</span>
                      </div>
                      <div className="progress-track" style={{ height: "6px" }}>
                        <div
                          className="progress-fill transition-all duration-300"
                          style={{ width: projectItems.length ? `${(doneItems / projectItems.length) * 100}%` : "0%", background: "var(--sage)" }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Checklist */}
              <div className="card px-5 py-4">
                <h3 className="font-display font-bold italic text-lg mb-3" style={{ color: "var(--text-dark)" }}>Checklist</h3>
                <div className="space-y-2">
                  {projectItems.map(item => (
                    <div key={item.id} className="flex items-center gap-3 group px-2 py-2 rounded-xl" style={{ background: item.completed ? "var(--sage-pale)" : "transparent" }}>
                      <input
                        type="checkbox"
                        className="checkbox-fairy shrink-0"
                        checked={item.completed}
                        onChange={() => togglePI(item.id, item.completed)}
                      />
                      <span
                        className="flex-1 text-sm"
                        style={{
                          color: item.completed ? "var(--text-soft)" : "var(--text-dark)",
                          textDecoration: item.completed ? "line-through" : "none",
                        }}
                      >
                        {item.text}
                      </span>
                      <button
                        onClick={() => deletePI(item.id)}
                        className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity"
                      >
                        <X size={13} style={{ color: "var(--text-soft)" }} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 mt-3">
                  <input
                    className="input-fairy flex-1 text-sm"
                    placeholder="Add checklist item…"
                    value={newPI}
                    onChange={e => setNewPI(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") addPI(); }}
                    style={{ background: "rgba(255,255,255,0.7)" }}
                  />
                  <button onClick={addPI} className="btn-primary text-xs px-4">Add</button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── OPEN ITEMS ────────────────────────────────────────────────────────── */}
      {tab === "open" && (
        <div className="space-y-4">
          {/* Open items */}
          <div className="card px-5 py-4">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">📌</span>
              <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>Open Items</h2>
            </div>
            <div className="space-y-2">
              {openItems.map(item => (
                <div key={item.id} className="flex items-start gap-3 group px-2 py-2 rounded-xl" style={{ background: item.completed ? "var(--sage-pale)" : "transparent" }}>
                  <input
                    type="checkbox"
                    className="checkbox-fairy shrink-0 mt-0.5"
                    checked={item.completed}
                    onChange={() => toggleOI(item.id, item.completed)}
                  />
                  {editingOIId === item.id ? (
                    <div className="flex-1 flex gap-2">
                      <input
                        autoFocus
                        className="input-fairy flex-1 text-sm"
                        value={oiDraft}
                        onChange={e => setOiDraft(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") saveOI(item.id); if (e.key === "Escape") setEditingOIId(null); }}
                      />
                      <button onClick={() => saveOI(item.id)} className="w-7 h-7 flex items-center justify-center rounded-xl" style={{ background: "var(--sage)", color: "white" }}><Check size={12} /></button>
                    </div>
                  ) : (
                    <span
                      className="flex-1 text-sm leading-snug cursor-pointer hover:opacity-70 transition-opacity mt-0.5"
                      style={{
                        color: item.completed ? "var(--text-soft)" : "var(--text-dark)",
                        textDecoration: item.completed ? "line-through" : "none",
                      }}
                      onClick={() => { setEditingOIId(item.id); setOiDraft(item.text); }}
                    >
                      {item.text}
                    </span>
                  )}
                  <button
                    onClick={() => deleteOI(item.id)}
                    className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity mt-0.5 shrink-0"
                  >
                    <X size={13} style={{ color: "var(--text-soft)" }} />
                  </button>
                </div>
              ))}
              {openItems.length === 0 && (
                <p className="text-sm text-center py-3" style={{ color: "var(--text-soft)" }}>No open items yet ✦</p>
              )}
            </div>
            <div className="flex gap-2 mt-4">
              <input
                className="input-fairy flex-1 text-sm"
                placeholder="Add an open question or decision…"
                value={newOpen}
                onChange={e => setNewOpen(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addOpenItem(); }}
                style={{ background: "rgba(255,255,255,0.7)" }}
              />
              <button onClick={addOpenItem} className="btn-primary text-xs px-4">Add</button>
            </div>
          </div>

          {/* Idea Vault */}
          <div className="card px-5 py-4" style={{ background: "rgba(237,232,245,0.6)", border: "1px solid rgba(200,184,224,0.4)" }}>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">💡</span>
              <h2 className="font-display font-bold italic text-xl" style={{ color: "var(--text-dark)" }}>Idea Vault</h2>
              <span className="text-xs ml-auto" style={{ color: "var(--text-soft)" }}>park ideas here, revisit in 90 days</span>
            </div>
            <div className="space-y-2">
              {ideas.map(idea => (
                <div key={idea.id} className="flex items-start gap-3 group px-3 py-2.5 rounded-xl" style={{ background: "rgba(255,255,255,0.6)", border: "1px solid rgba(200,184,224,0.2)" }}>
                  <span className="text-sm shrink-0 mt-0.5" style={{ color: "var(--lavender)" }}>✦</span>
                  <span className="flex-1 text-sm leading-snug" style={{ color: "var(--text-dark)" }}>{idea.text}</span>
                  <button
                    onClick={() => deleteIdea(idea.id)}
                    className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity mt-0.5 shrink-0"
                  >
                    <X size={13} style={{ color: "var(--text-soft)" }} />
                  </button>
                </div>
              ))}
              {ideas.length === 0 && (
                <p className="text-sm text-center py-3" style={{ color: "var(--text-soft)" }}>No ideas yet — drop them here ✦</p>
              )}
            </div>
            <div className="flex gap-2 mt-4">
              <input
                className="input-fairy flex-1 text-sm"
                placeholder="New idea…"
                value={newIdea}
                onChange={e => setNewIdea(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addIdea(); }}
                style={{ background: "rgba(255,255,255,0.7)" }}
              />
              <button onClick={addIdea} className="btn-primary text-xs px-4">Add</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
