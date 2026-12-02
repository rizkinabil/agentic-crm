"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CirclePlus,
  Clock3,
  Inbox,
  LayoutDashboard,
  Mail,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Target,
  Users,
  X,
} from "lucide-react";

type Lead = {
  id: string;
  name: string;
  company: string;
  role: string;
  initials: string;
  stage: string;
  stageClass: string;
  source: string;
  value: string;
  nextAction: string;
  due: string;
  avatarClass: string;
};

type Task = {
  id?: string;
  title: string;
  meta: string;
  kind: "email" | "target" | "briefcase";
  completed?: boolean;
};

const defaultLeads: Lead[] = [
  { id: "maya-chen", name: "Maya Chen", company: "Northstar Studio", role: "Creative Director", initials: "MC", stage: "Proposal", stageClass: "stage-purple", source: "Referral", value: "$4,500", nextAction: "Follow up on proposal", due: "Today", avatarClass: "avatar-lilac" },
  { id: "rafael-ortiz", name: "Rafael Ortiz", company: "Vanta Labs", role: "Founder", initials: "RO", stage: "Qualified", stageClass: "stage-green", source: "LinkedIn", value: "$8,000", nextAction: "Research product launch", due: "Tomorrow", avatarClass: "avatar-blue" },
  { id: "sarah-kim", name: "Sarah Kim", company: "Brightside Co.", role: "Operations Lead", initials: "SK", stage: "Contacted", stageClass: "stage-orange", source: "Website", value: "$2,800", nextAction: "Send first follow-up", due: "In 3 days", avatarClass: "avatar-peach" },
];

const pipelineStages = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"] as const;

function mapDatabaseLead(row: Record<string, string>): Lead {
  return { id: row.id, name: row.name, company: row.company, role: row.role, initials: row.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(), stage: row.stage, stageClass: stageClassFor(row.stage), source: row.source, value: row.value, nextAction: row.next_action, due: row.due, avatarClass: row.avatar_class };
}

function mapDatabaseTask(row: Record<string, string | boolean>): Task {
  return { id: String(row.id), title: String(row.title), meta: String(row.meta), kind: row.kind as Task["kind"], completed: Boolean(row.completed) };
}

function stageClassFor(stage: string) {
  if (stage === "Won" || stage === "Qualified") return "stage-green";
  if (stage === "Contacted") return "stage-orange";
  if (stage === "Lost") return "stage-red";
  return "stage-purple";
}

const defaultTasks: Task[] = [
  { title: "Follow up with Maya at Northstar", meta: "Proposal · Due today", kind: "email" },
  { title: "Review Vanta Labs qualification", meta: "Lead · Due today", kind: "target" },
  { title: "Prepare Brightside case study", meta: "Outreach · Due tomorrow", kind: "briefcase" },
];



export default function Home() {
  const [activeNav, setActiveNav] = useState("Today");
  const [isComposerOpen, setComposerOpen] = useState(false);
  const [leadList, setLeadList] = useState<Lead[]>(defaultLeads);
  const [taskList, setTaskList] = useState<Task[]>(defaultTasks);
  const [completedTasks, setCompletedTasks] = useState<string[]>([]);
  const [showMenu, setShowMenu] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [databaseConfigured, setDatabaseConfigured] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    async function loadData() {
      const [leadsResponse, tasksResponse] = await Promise.all([fetch("/api/leads"), fetch("/api/tasks")]);
      const leadsData = await leadsResponse.json();
      const tasksData = await tasksResponse.json();
      if (leadsData.databaseConfigured && leadsData.leads) {
        setDatabaseConfigured(true);
        setLeadList(leadsData.leads.map(mapDatabaseLead));
        const loadedTasks = tasksData.tasks?.map(mapDatabaseTask) ?? [];
        setTaskList(loadedTasks);
        setCompletedTasks(loadedTasks.filter((task: Task) => task.completed).map((task: Task) => task.title));
      } else {
        const storedLeads = window.localStorage.getItem("orbit-leads");
        const storedCompletedTasks = window.localStorage.getItem("orbit-completed-tasks");
        const storedTasks = window.localStorage.getItem("orbit-tasks");
        if (storedLeads) setLeadList(JSON.parse(storedLeads) as Lead[]);
        if (storedCompletedTasks) setCompletedTasks(JSON.parse(storedCompletedTasks) as string[]);
        if (storedTasks) setTaskList(JSON.parse(storedTasks) as Task[]);
      }
      setDataLoaded(true);
    }
    void loadData();
  }, []);

  useEffect(() => {
    if (dataLoaded && !databaseConfigured) window.localStorage.setItem("orbit-leads", JSON.stringify(leadList));
  }, [dataLoaded, databaseConfigured, leadList]);

  useEffect(() => {
    if (dataLoaded && !databaseConfigured) window.localStorage.setItem("orbit-completed-tasks", JSON.stringify(completedTasks));
  }, [completedTasks, dataLoaded, databaseConfigured]);

  useEffect(() => {
    if (dataLoaded && !databaseConfigured) window.localStorage.setItem("orbit-tasks", JSON.stringify(taskList));
  }, [dataLoaded, databaseConfigured, taskList]);

  const openTasks = useMemo(() => taskList.filter((task) => !completedTasks.includes(task.title) && !task.completed), [completedTasks, taskList]);

  async function toggleTask(title: string) {
    const task = taskList.find((item) => item.title === title);
    const completed = !completedTasks.includes(title);
    setCompletedTasks((current) => completed ? [...current, title] : current.filter((item) => item !== title));
    setTaskList((current) => current.map((item) => item.title === title ? { ...item, completed } : item));
    if (databaseConfigured && task?.id) await fetch(`/api/tasks/${task.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed }) });
  }

  async function addLead(lead: Lead) {
    let savedLead = lead;
    if (databaseConfigured) {
      const response = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: lead.name, company: lead.company, role: lead.role, stage: lead.stage, source: lead.source, value: lead.value, next_action: lead.nextAction, due: lead.due, avatar_class: lead.avatarClass }) });
      const data = await response.json();
      if (data.lead) savedLead = mapDatabaseLead(data.lead);
    }
    setLeadList((current) => [savedLead, ...current]);
    const task = { title: `Research ${savedLead.company}`, meta: "New lead · Due today", kind: "target" as const };
    if (databaseConfigured) {
      const response = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(task) });
      const data = await response.json();
      setTaskList((current) => [data.task ? mapDatabaseTask(data.task) : task, ...current]);
    } else setTaskList((current) => [task, ...current]);
    setComposerOpen(false);
  }

  async function updateLead(id: string, changes: Partial<Lead>) {
    setLeadList((current) => current.map((lead) => lead.id === id ? { ...lead, ...changes, ...(changes.stage ? { stageClass: stageClassFor(changes.stage) } : {}) } : lead));
    if (databaseConfigured) {
      const databaseChanges = { ...(changes.stage ? { stage: changes.stage } : {}), ...(changes.nextAction ? { next_action: changes.nextAction } : {}), ...(changes.due ? { due: changes.due } : {}) };
      await fetch(`/api/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(databaseChanges) });
    }
  }

  const selectedLead = leadList.find((lead) => lead.id === selectedLeadId) ?? null;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Sparkles size={17} /></div><span>orbit</span></div>
        <div className="workspace-switcher"><div className="workspace-avatar">RN</div><div><strong>Rizki Nabil</strong><small>Personal workspace</small></div><ChevronDown size={15} /></div>
        <nav className="main-nav">
          <p className="nav-label">Workspace</p>
          {[{ label: "Today", icon: LayoutDashboard }, { label: "Leads", icon: Users, count: leadList.length.toString() }, { label: "Projects", icon: BriefcaseBusiness }, { label: "Tasks", icon: Check, count: openTasks.length.toString() }].map(({ label, icon: Icon, count }) => (
            <button key={label} className={`nav-item ${activeNav === label ? "active" : ""}`} onClick={() => setActiveNav(label)}><Icon size={18} /><span>{label}</span>{count && <b>{count}</b>}</button>
          ))}
          <p className="nav-label secondary-label">Manage</p>
          <button className="nav-item"><Inbox size={18} /><span>Templates</span></button>
          <button className="nav-item"><Target size={18} /><span>Settings</span></button>
        </nav>
        <div className="sidebar-bottom"><div className="upgrade-card"><Sparkles size={17} /><strong>Make your next move</strong><p>Get more done with AI-assisted workflows.</p><button>Explore Orbit AI <ArrowUpRight size={14} /></button></div><div className="profile-row"><div className="profile-avatar">RN</div><div><strong>Rizki Nabil Aufa</strong><small>Available for work</small></div><MoreHorizontal size={17} /></div></div>
      </aside>

      <section className="content-area">
        <header className="topbar"><div className="mobile-brand"><Menu size={20} /><span>orbit</span></div><div className="topbar-search"><Search size={17} /><span>Search anything</span><kbd>⌘ K</kbd></div><div className="topbar-actions"><button className="icon-button"><Clock3 size={18} /></button><button className="icon-button"><Mail size={18} /></button><button className="add-button" onClick={() => setComposerOpen(true)}><Plus size={18} /> Add new</button><div className="top-avatar">RN</div></div></header>
        <div className="page-content">
          <div className="page-heading"><div><p className="eyebrow">Sunday, November 8, 2026</p><h1>Good morning, Nabil <span>✦</span></h1><p className="heading-subtitle">Here&apos;s what&apos;s happening across your freelance pipeline.</p></div><div className="heading-actions"><button className="secondary-button"><Search size={16} /> Search</button><button className="primary-button" onClick={() => setComposerOpen(true)}><CirclePlus size={16} /> Add lead</button></div></div>
          <div className="metric-grid"><Metric label="Active pipeline" value="$18,400" note="+$4,500 this month" positive /><Metric label="Open leads" value="12" note="3 need attention" /><Metric label="Reply rate" value="28%" note="+8% vs last month" positive /><Metric label="Active projects" value="2" note="1 milestone this week" /></div>
          <div className="main-grid">
            <section className="panel attention-panel"><div className="panel-heading"><div><h2>Needs your attention</h2><p>Keep the momentum going.</p></div><button className="text-button">View all <ArrowUpRight size={14} /></button></div><div className="task-list">{taskList.map((task) => <div className={`task-row ${completedTasks.includes(task.title) || task.completed ? "completed" : ""}`} key={task.title}><button className="task-check" onClick={() => toggleTask(task.title)}>{completedTasks.includes(task.title) && <Check size={13} />}</button><div className="task-icon"><TaskIcon kind={task.kind} /></div><div className="task-copy"><strong>{task.title}</strong><span>{task.meta}</span></div><button className="row-action" onClick={() => setComposerOpen(true)}>{task.kind === "email" ? "Open" : "Review"} <ArrowUpRight size={14} /></button></div>)}</div></section>
            <section className="panel pulse-panel"><div className="panel-heading"><div><h2>Pipeline pulse</h2><p>Opportunity at a glance.</p></div><button className="more-button"><MoreHorizontal size={18} /></button></div><div className="pulse-chart"><div className="chart-y"><span>$10k</span><span>$5k</span><span>$0</span></div><div className="chart-area"><div className="chart-grid-line line-one" /><div className="chart-grid-line line-two" /><div className="chart-grid-line line-three" /><div className="chart-bars"><Bar height="30%" label="New" /><Bar height="49%" label="Contacted" /><Bar height="68%" label="Qualified" active /><Bar height="44%" label="Proposal" /><Bar height="85%" label="Won" /></div></div></div><div className="chart-legend"><span><i className="legend-dot purple" />This month</span><span><i className="legend-dot light-purple" />Last month</span></div></section>
          </div>
          <section className="panel leads-panel"><div className="panel-heading"><div><h2>Recent leads</h2><p>Your latest opportunities.</p></div><button className="text-button">View all leads <ArrowUpRight size={14} /></button></div><div className="table-wrap"><table><thead><tr><th>Lead</th><th>Stage</th><th>Source</th><th>Value</th><th>Next action</th><th></th></tr></thead><tbody>{leadList.map((lead) => <tr key={lead.id} className="clickable-row" onClick={() => setSelectedLeadId(lead.id)}><td><div className="lead-cell"><div className={`lead-avatar ${lead.avatarClass}`}>{lead.initials}</div><div><strong>{lead.name}</strong><span>{lead.company} · {lead.role}</span></div></div></td><td><span className={`stage-pill ${lead.stageClass}`}><i />{lead.stage}</span></td><td className="muted-cell">{lead.source}</td><td className="value-cell">{lead.value}</td><td><div className="next-cell"><strong>{lead.nextAction}</strong><span className={lead.due === "Today" ? "due-today" : ""}>{lead.due}</span></div></td><td><button className="more-button"><MoreHorizontal size={17} /></button></td></tr>)}</tbody></table></div></section>
          <div className="bottom-grid"><section className="panel insight-card"><div className="insight-icon"><Sparkles size={19} /></div><div><p className="eyebrow">Orbit insight</p><h3>Your best leads have a clear next step.</h3><p>3 leads are qualified but don&apos;t have a follow-up scheduled. Keep the conversation moving.</p><button className="text-button">Review leads <ArrowUpRight size={14} /></button></div></section><section className="panel mini-project"><div className="panel-heading"><div><h2>Active projects</h2><p>Work in progress.</p></div><button className="more-button"><MoreHorizontal size={18} /></button></div><div className="project-row"><div className="project-logo">N</div><div className="project-copy"><strong>Northstar brand refresh</strong><span>Due in 12 days</span></div><div className="progress"><div style={{ width: "64%" }} /></div><b>64%</b></div></section></div>
        </div>
      </section>
      {isComposerOpen && <Composer onClose={() => setComposerOpen(false)} onCreateLead={addLead} />}
      {selectedLead && <LeadDetail lead={selectedLead} onClose={() => setSelectedLeadId(null)} onUpdate={updateLead} />}
      {showMenu && <button className="menu-backdrop" onClick={() => setShowMenu(false)} aria-label="Close menu" />}
    </main>
  );
}

function LeadDetail({ lead, onClose, onUpdate }: { lead: Lead; onClose: () => void; onUpdate: (id: string, changes: Partial<Lead>) => void }) { const [action, setAction] = useState(lead.nextAction); const [due, setDue] = useState(lead.due); return <div className="drawer-backdrop" onClick={onClose}><aside className="lead-drawer" onClick={(event) => event.stopPropagation()}><div className="drawer-header"><div><p className="eyebrow">Lead workspace</p><h2>{lead.name}</h2><p>{lead.company} · {lead.role}</p></div><button className="close-button" onClick={onClose}><X size={18} /></button></div><div className="drawer-profile"><div className={`lead-avatar ${lead.avatarClass}`}>{lead.initials}</div><div><strong>{lead.company}</strong><span>{lead.source} · {lead.value}</span></div></div><label className="drawer-label">Pipeline stage<select value={lead.stage} onChange={(event) => onUpdate(lead.id, { stage: event.target.value })}>{pipelineStages.map((stage) => <option key={stage}>{stage}</option>)}</select></label><div className="next-action-card"><div className="action-card-heading"><div><p className="eyebrow">Next action</p><strong>Keep the relationship moving</strong></div><Target size={18} /></div><label className="drawer-label">Action<input value={action} onChange={(event) => setAction(event.target.value)} onBlur={() => onUpdate(lead.id, { nextAction: action })} /></label><label className="drawer-label">Due<select value={due} onChange={(event) => { setDue(event.target.value); onUpdate(lead.id, { due: event.target.value }); }}><option>Today</option><option>Tomorrow</option><option>In 3 days</option><option>Next week</option><option>No date</option></select></label></div><div className="drawer-section"><div className="panel-heading"><div><h2>Activity</h2><p>Recent context for this lead.</p></div><button className="text-button"><Plus size={14} /> Add note</button></div><div className="activity-item"><div className="activity-dot"><CirclePlus size={13} /></div><div><strong>Lead added manually</strong><span>Just now · Initial qualification pending</span></div></div><div className="activity-item"><div className="activity-dot purple-dot"><Sparkles size={13} /></div><div><strong>AI outreach is ready</strong><span>Review the draft before sending.</span></div></div></div><div className="drawer-footer"><button className="secondary-button" onClick={onClose}>Close</button><button className="primary-button" onClick={() => onUpdate(lead.id, { stage: "Contacted" })}><Mail size={15} /> Mark contacted</button></div></aside></div>; }

function Metric({ label, value, note, positive = false }: { label: string; value: string; note: string; positive?: boolean }) { return <div className="metric-card"><span>{label}</span><strong>{value}</strong><small className={positive ? "positive" : ""}>{positive && <ArrowUpRight size={13} />}{note}</small></div>; }
function Bar({ height, label, active = false }: { height: string; label: string; active?: boolean }) { return <div className="bar-column"><div className={`bar ${active ? "active" : ""}`} style={{ height }} /><span>{label}</span></div>; }
function TaskIcon({ kind }: { kind: string }) { if (kind === "email") return <Mail size={16} />; if (kind === "target") return <Target size={16} />; return <BriefcaseBusiness size={16} />; }
function Composer({ onClose, onCreateLead }: { onClose: () => void; onCreateLead: (lead: Lead) => void }) { const [sent, setSent] = useState(false); function handleSubmit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const formData = new FormData(event.currentTarget); const name = String(formData.get("name") ?? "").trim(); const company = String(formData.get("company") ?? "").trim(); const role = String(formData.get("role") ?? "").trim() || "Decision maker"; const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase(); onCreateLead({ id: crypto.randomUUID(), name, company, role, initials, stage: "New", stageClass: "stage-purple", source: "Manual", value: "TBD", nextAction: "Research fit", due: "Today", avatarClass: "avatar-lilac" }); setSent(true); } return <div className="modal-backdrop"><section className="composer-modal"><div className="modal-header"><div><p className="eyebrow">AI-assisted outreach</p><h2>{sent ? "Draft ready to send" : "Create a new lead"}</h2></div><button className="close-button" onClick={onClose}><X size={18} /></button></div>{sent ? <div className="sent-state"><div className="sent-icon"><Sparkles size={22} /></div><h3>Your personalized draft is ready.</h3><p>Orbit used the lead context to prepare an opening message. Review it before sending.</p><textarea defaultValue={`Hi Maya,\n\nI noticed Northstar Studio is expanding its brand work. I help teams turn complex digital products into clear, high-performing experiences.\n\nWould a short conversation next week be useful?`} /><div className="modal-actions"><button className="secondary-button" onClick={onClose}>Save draft</button><button className="primary-button" onClick={onClose}><Mail size={15} /> Approve & send</button></div></div> : <form onSubmit={handleSubmit}><div className="ai-banner"><Sparkles size={16} /><span>AI will help you personalize the first outreach after saving.</span></div><label>Contact name<input name="name" defaultValue="" placeholder="e.g. Maya Chen" required /></label><div className="form-row"><label>Company<input name="company" placeholder="e.g. Northstar Studio" required /></label><label>Role<input name="role" placeholder="e.g. Founder" /></label></div><label>Email<input type="email" placeholder="maya@company.com" required /></label><label>Why are they a good fit?<textarea placeholder="Add a useful observation, trigger, or context..." /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Sparkles size={15} /> Save & draft outreach</button></div></form>}</section></div>; }
