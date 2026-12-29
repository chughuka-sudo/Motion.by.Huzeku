"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Activity, AlertCircle, ArrowRight, Bot, Check, CheckCheck,
  ChevronRight, CircleDollarSign, Code2, Command,
  Cpu, FileCode2, Folder, GitBranch, History,
  LayoutDashboard, ListChecks, LogOut, Menu, MessageSquare,
  PanelLeftClose, Play, Plus, RefreshCw, Search, Send, Settings,
  Shield, ShieldAlert, ShieldCheck, Users, Workflow, X,
  Clock3, BotMessageSquare, Download
} from "lucide-react";
import ThoughtLine from "@/components/motion/ThoughtLine";
import AgentGate from "@/components/motion/AgentGate";
import "@/components/motion/ThoughtLine.css";
import "@/components/motion/AgentGate.css";

const PermissionGate = AgentGate as unknown as React.ComponentType<{
  title?: string; description?: string; decision?: "allow" | "deny" | null;
  defaultScope?: "once" | "session"; showScope?: boolean; reversible?: boolean;
  onDecision?: (decision: "allow" | "deny" | null, scope?: "once" | "session") => void;
}>;

type AgentKey = "designer" | "coder" | "tester" | "supervisor" | "groq";
type Agent = {
  id?: string; agentKey: AgentKey; displayName: string; role: string; provider: string;
  modelId: string; enabled: boolean; temperature: number; topP: number; maxTokens: number; systemPrompt: string;
};
type Project = { id: string; name: string; description: string; createdAt?: string; _count?: { tasks: number; artifacts: number; messages: number } };
type Message = {
  id: string; role: string; agentKey?: AgentKey | null; content: string; modelId?: string | null;
  provider?: string | null; status?: string; tokensIn?: number | null; tokensOut?: number | null; createdAt: string;
};
type Model = { id: string; name: string; family: string; price_in_per_1m_usd: number | null; price_out_per_1m_usd: number | null; recommended: boolean; gateway_verified: boolean };
type ApiKey = {
  slot: number; configured: boolean; enabled: boolean; masked: string | null; status: string;
  lastCheckedAt: string | null; lastError: string | null; requests: number; inputTokens: number; outputTokens: number;
};
type Artifact = { id: string; filename: string; language: string; kind: string; version: number; createdAt: string };
type Audit = { id: string; target: string; status: string; grade: number | null; summary: string; issuesJson: string; logJson: string; createdAt: string };
type Workflow = { id: string; status: string; currentStep: string; iterations: number; title: string; project: string; startedAt: string; endedAt: string | null };
type Metrics = {
  summary: Record<string, { requests: number; inputTokens: number; outputTokens: number; totalTokens: number; knownCostUsd: number; unknownCostRequests: number; failedRequests: number; apiDurationMs: number }>;
  byAgent: Array<{ key: string; requests: number; totalTokens: number; knownCostUsd: number; unknownCostRequests: number }>;
  byModel: Array<{ key: string; requests: number; totalTokens: number; knownCostUsd: number; unknownCostRequests: number }>;
  byKey: Array<{ key: string; requests: number; totalTokens: number; knownCostUsd: number; unknownCostRequests: number }>;
  tasks: { active: number; completed: number };
  workflow: { recent: Workflow[]; approved: number };
  audits: { recent: Audit[]; completed: number };
  agents: Agent[];
  projects: Project[];
  notifications: Array<{ id: string; title: string; body: string; createdAt: string; type: string }>;
};
type SettingsState = {
  settings: { providerMode: string; manualIishkoSlot: number; maxTaskUsd: number | null; maxDayUsd: number | null; maxMonthUsd: number | null; hardStopBudget: boolean; maxWorkflowLoops: number } | null;
  agents: Agent[];
  providers: { iishko: ApiKey[]; groq: { configured: boolean; enabled: boolean; masked: string | null; status: string; lastCheckedAt: string | null; lastError: string | null; requests: number; inputTokens: number; outputTokens: number; source: string } };
  models: Model[];
  groqModel: string;
};
type View = "dashboard" | "chat" | "agents" | "tasks" | "workflows" | "audit" | "projects" | "files" | "history" | "costs" | "settings" | "checks" | "code";

type StateSetter<T> = React.Dispatch<React.SetStateAction<T>>;
type TaskRecord = {
  id: string; title: string; description: string; priority: string; assignedTo: string;
  status: string; createdAt: string; project?: { name: string } | null;
  _count?: { workflows: number; artifacts: number };
};
type TaskFormState = { title: string; description: string; priority: string; assignedTo: string };
type ProjectFormState = { name: string; description: string };
type ArtifactDetail = Artifact & { content: string; projectId: string | null; taskId: string | null };
type CostRow = { key: string; requests: number; totalTokens: number; knownCostUsd: number; unknownCostRequests: number };
type SettingsPayload = {
  providerMode: string; manualIishkoSlot: number; maxTaskUsd: number | null; maxDayUsd: number | null;
  maxMonthUsd: number | null; hardStopBudget: boolean; maxWorkflowLoops: number; agents: Agent[];
  keys?: Record<string, string>; enableKeys?: number[]; disableKeys?: number[]; groqKey?: string;
};
type ChatViewProps = {
  messages: Message[]; sending: boolean; busyLabel: string; chatText: string;
  setChatText: StateSetter<string>; chatAgent: string; setChatAgent: StateSetter<string>;
  sendChat: (event?: FormEvent) => Promise<void>; setView: StateSetter<View>;
  projects: Project[]; activeTaskId: string; setActiveTaskId: StateSetter<string>;
  tasks: TaskRecord[]; projectId: string;
};
type AgentsViewProps = { settings: SettingsState | null; metrics: Metrics | null; setEditAgent: StateSetter<AgentKey>; setView: StateSetter<View> };
type TasksViewProps = {
  tasks: TaskRecord[]; taskForm: TaskFormState; setTaskForm: StateSetter<TaskFormState>;
  createTask: (event: FormEvent) => Promise<void>; projectId: string;
  setActiveTaskId: StateSetter<string>; setView: StateSetter<View>;
};
type WorkflowViewProps = {
  title: string; setTitle: StateSetter<string>; description: string; setDescription: StateSetter<string>;
  includeGroq: boolean; setIncludeGroq: StateSetter<boolean>; start: (event: FormEvent) => Promise<void>;
  busy: boolean; workflows: Workflow[]; projectId: string; setView: StateSetter<View>;
};
type AuditViewProps = {
  target: string; setTarget: StateSetter<string>; scope: string; setScope: StateSetter<string>;
  prompt: string; setPrompt: StateSetter<string>; runAudit: (event?: FormEvent) => Promise<void>;
  busy: boolean; audits: Audit[]; auditResult: string; exportAudit: (audit: Audit) => void;
};
type ChecksViewProps = { workflows: Workflow[]; audits: Audit[]; setView: StateSetter<View> };
type ProjectsViewProps = {
  projects: Project[]; projectId: string; setProjectId: StateSetter<string>;
  projectForm: ProjectFormState; setProjectForm: StateSetter<ProjectFormState>;
  createProject: (event: FormEvent) => Promise<void>;
};
type FilesViewProps = {
  artifacts: Artifact[]; selectedFile: ArtifactDetail | null; content: string;
  loadArtifact: (id: string) => Promise<void>; setContent: StateSetter<string>; saveFile: () => Promise<void>;
};
type CodeViewProps = {
  selectedFile: ArtifactDetail | null; sandboxCode: string; setSandboxCode: StateSetter<string>;
  setSandboxDecision: StateSetter<"allow" | "deny" | null>; sandboxBusy: boolean; sandboxResult: string;
  runSandbox: (decision: "allow" | "deny") => Promise<void>; artifacts: Artifact[];
  loadArtifact: (id: string) => Promise<void>;
};
type HistoryViewProps = { messages: Message[]; workflows: Workflow[]; audits: Audit[] };
type CostTableProps = { title: string; rows: CostRow[]; max: number };
type SettingsViewProps = {
  editAgent: AgentKey; setEditAgent: StateSetter<AgentKey>;
  settings: SettingsState | null; setSettings: StateSetter<SettingsState | null>;
  keyInputs: Record<string, string>; setKeyInputs: StateSetter<Record<string, string>>;
  groqKeyInput: string; setGroqKeyInput: StateSetter<string>; save: () => Promise<void>; saving: boolean;
  checkProvider: (provider: "IISHKO" | "GROQ", slot: number) => Promise<void>;
  filteredModels: Model[]; modelSearch: string; setModelSearch: StateSetter<string>;
};

const NAV: Array<{ id: View; label: string; icon: typeof LayoutDashboard; group: string }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "WORKSPACE" },
  { id: "chat", label: "Общий чат", icon: MessageSquare, group: "WORKSPACE" },
  { id: "agents", label: "Агенты", icon: Users, group: "WORKSPACE" },
  { id: "tasks", label: "Задачи", icon: ListChecks, group: "WORKSPACE" },
  { id: "workflows", label: "Workflow", icon: Workflow, group: "WORKSPACE" },
  { id: "checks", label: "Проверки", icon: ShieldCheck, group: "QUALITY" },
  { id: "audit", label: "Groq Audit", icon: ShieldAlert, group: "QUALITY" },
  { id: "projects", label: "Проекты", icon: Folder, group: "DATA" },
  { id: "files", label: "Файлы", icon: FileCode2, group: "DATA" },
  { id: "code", label: "Code Workspace", icon: Code2, group: "DATA" },
  { id: "history", label: "История", icon: History, group: "DATA" },
  { id: "costs", label: "Расходы", icon: CircleDollarSign, group: "SYSTEM" },
  { id: "settings", label: "Настройки", icon: Settings, group: "SYSTEM" }
];

const AGENT_META: Record<AgentKey, { label: string; initials: string; tone: string; description: string }> = {
  designer: { label: "DESIGNER", initials: "DS", tone: "agent-designer", description: "Интерфейс, UX и визуальная система" },
  coder: { label: "CODER", initials: "CD", tone: "agent-coder", description: "Full-stack реализация и архитектура" },
  tester: { label: "TESTER", initials: "QA", tone: "agent-tester", description: "Сценарии, дефекты и качество" },
  supervisor: { label: "SUPERVISOR", initials: "SV", tone: "agent-supervisor", description: "Строгая проверка и принятие результата" },
  groq: { label: "GROQ AUDITOR", initials: "GQ", tone: "agent-groq", description: "Независимое мнение и аудит" }
};

async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options?.body ? { "Content-Type": "application/json" } : {}), ...options?.headers },
    cache: "no-store"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
  return data as T;
}

function money(value: number | null | undefined) {
  return value == null ? "—" : `$${value.toFixed(4)}`;
}
function integer(value: number | null | undefined) {
  return (value ?? 0).toLocaleString("ru-RU");
}
function dateTime(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("ru-RU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
function elapsed(start?: string, end?: string | null) {
  if (!start) return "—";
  const ms = Math.max(0, new Date(end || Date.now()).getTime() - new Date(start).getTime());
  const sec = Math.floor(ms / 1000);
  return sec >= 3600 ? `${Math.floor(sec / 3600)}ч ${Math.floor(sec % 3600 / 60)}м` : `${Math.floor(sec / 60)}м ${sec % 60}с`;
}
function agentName(key?: string | null) {
  return key && key in AGENT_META ? AGENT_META[key as AgentKey].label : key || "SYSTEM";
}
function exportFile(filename: string, content: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
function Status({ value }: { value: string }) {
  const status = value?.toUpperCase() || "IDLE";
  const cls = status.includes("APPROV") || status === "DONE" || status === "CONNECTED" || status === "COMPLETED"
    ? "status-ok" : status.includes("REJECT") || status.includes("BLOCK") || status === "FAILED" || status === "INVALID"
      ? "status-bad" : status.includes("RUN") || status.includes("WORK") || status === "QUEUED"
        ? "status-live" : status.includes("REVISION") || status === "LIMITED" ? "status-warn" : "status-idle";
  return <span className={`status-pill ${cls}`}><i />{status.replaceAll("_", " ")}</span>;
}
function SectionTitle({ eyebrow, title, description, right }: { eyebrow: string; title: string; description?: string; right?: React.ReactNode }) {
  return <div className="section-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{right && <div className="section-title-right">{right}</div>}</div>;
}
function MetricCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: typeof Activity }) {
  return <div className="metric-card"><div className="metric-card-head"><span>{label}</span><Icon size={16} /></div><strong>{value}</strong>{hint && <small>{hint}</small>}</div>;
}
function AgentAvatar({ agentKey, size = "normal" }: { agentKey: string; size?: "normal" | "small" }) {
  const meta = AGENT_META[agentKey as AgentKey] || AGENT_META.supervisor;
  return <div className={`agent-avatar ${meta.tone} ${size === "small" ? "avatar-small" : ""}`}>{meta.initials}</div>;
}
function MessageBody({ content }: { content: string }) {
  return <div className="markdown-body"><ReactMarkdown components={{
    a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
    code: ({ children, className }) => <code className={className}>{children}</code>
  }}>{content}</ReactMarkdown></div>;
}

export default function StudioApp() {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<View>("dashboard");
  const [mobileNav, setMobileNav] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [chatText, setChatText] = useState("");
  const [chatAgent, setChatAgent] = useState("all");
  const [sending, setSending] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Выполнение запроса");
  const [workflowTitle, setWorkflowTitle] = useState("");
  const [workflowDescription, setWorkflowDescription] = useState("");
  const [includeGroq, setIncludeGroq] = useState(true);
  const [selectedAuditTarget, setSelectedAuditTarget] = useState("project");
  const [auditScope, setAuditScope] = useState("manual-audit");
  const [auditPrompt, setAuditPrompt] = useState("Проведи полный независимый аудит проекта. Найди слабые места, противоречия и недостающие проверки.");
  const [auditRunning, setAuditRunning] = useState(false);
  const [auditResult, setAuditResult] = useState("");
  const [selectedFile, setSelectedFile] = useState<ArtifactDetail | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [sandboxCode, setSandboxCode] = useState("console.log('Hello from isolated sandbox');");
  const [, setSandboxDecision] = useState<"allow" | "deny" | null>(null);
  const [sandboxResult, setSandboxResult] = useState("");
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});
  const [groqKeyInput, setGroqKeyInput] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [projectForm, setProjectForm] = useState({ name: "", description: "" });
  const [taskForm, setTaskForm] = useState({ title: "", description: "", priority: "normal", assignedTo: "supervisor" });
  const [activeTaskId, setActiveTaskId] = useState("");
  const [editAgent, setEditAgent] = useState<AgentKey>("designer");

  const activeNav = NAV.find(item => item.id === view);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    setError("");
    try {
      const [metricsData, settingsData, projectData, chatData, fileData, workflowData, auditData, taskData] = await Promise.all([
        api<Metrics>("/api/metrics"),
        api<SettingsState>("/api/settings"),
        api<{ projects: Project[] }>("/api/projects"),
        api<{ messages: Message[] }>(`/api/chat${projectId ? `?projectId=${projectId}` : ""}`),
        api<{ artifacts: Artifact[] }>(`/api/files${projectId ? `?projectId=${projectId}` : ""}`),
        api<{ workflows: Workflow[] }>("/api/workflows"),
        api<{ audits: Audit[] }>("/api/audits"),
        api<{ tasks: TaskRecord[] }>(`/api/tasks${projectId ? `?projectId=${projectId}` : ""}`)
      ]);
      setMetrics(metricsData);
      setSettings(settingsData);
      setProjects(projectData.projects);
      setMessages(chatData.messages);
      setArtifacts(fileData.artifacts);
      setWorkflows(workflowData.workflows);
      setAudits(auditData.audits);
      setTasks(taskData.tasks);
      if (!projectId && projectData.projects[0]) setProjectId(projectData.projects[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось загрузить данные");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [projectId]);

  useEffect(() => {
    api<{ user: { id: string; email: string } | null }>("/api/auth/me")
      .then(result => {
        if (!result.user) window.location.assign("/login");
        else setUser(result.user);
      })
      .catch(() => window.location.assign("/login"))
      .finally(() => setAuthReady(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    void refresh();
  }, [user, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function logout() {
    try { await api("/api/auth/logout", { method: "POST" }); } finally { window.location.assign("/login"); }
  }

  async function sendChat(event?: FormEvent) {
    event?.preventDefault();
    if (!chatText.trim() || sending) return;
    const message = chatText.trim();
    setChatText("");
    setSending(true);
    setBusyLabel("Агенты обрабатывают сообщение");
    const local: Message = {
      id: `local-${Date.now()}`, role: "user", content: message, status: "completed", createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, local]);
    try {
      const result = await api<{ mode?: string }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({ message, projectId: projectId || null, taskId: activeTaskId || null, agent: chatAgent })
      });
      if (result.mode === "audit") setToast("Groq завершил аудит по команде из чата");
      await refresh(true);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Ошибка чата");
      await refresh(true);
    } finally {
      setSending(false);
    }
  }

  async function startWorkflow(event: FormEvent) {
    event.preventDefault();
    if (!projectId) return setToast("Сначала создайте или выберите проект");
    if (!workflowTitle.trim() || !workflowDescription.trim()) return;
    setSending(true);
    setBusyLabel("Workflow выполняется последовательно");
    try {
      const result = await api<{ status: string; audit: { status: "COMPLETED" | "FAILED"; id: string | null; grade: number | null } | null }>("/api/workflows", {
        method: "POST",
        body: JSON.stringify({
          projectId, title: workflowTitle, description: workflowDescription,
          includeGroq, iterationLimit: settings?.settings?.maxWorkflowLoops ?? 2
        })
      });
       setToast(result.audit?.status === "FAILED"
        ? result.status === "APPROVED"
          ? "Результат принят; дополнительный Groq Audit не выполнен"
          : `Workflow ${result.status}; Groq Audit не выполнен`
        : result.status === "APPROVED" ? "Результат принят надзирателем" : `Workflow остановлен: ${result.status}`);
      setWorkflowTitle("");
      setWorkflowDescription("");
      await refresh(true);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Не удалось запустить workflow");
    } finally {
      setSending(false);
    }
  }

  async function runAudit(event?: FormEvent) {
    event?.preventDefault();
    setAuditRunning(true);
    setAuditResult("");
    try {
      const result = await api<{ conclusion: string }>("/api/audits", {
        method: "POST",
        body: JSON.stringify({
          projectId: projectId || null,
          taskId: activeTaskId || null,
          target: selectedAuditTarget,
          scope: auditScope,
          focus: auditPrompt
        })
      });
      setAuditResult(result.conclusion);
      setToast("Groq завершил независимый аудит");
      await refresh(true);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Ошибка аудита");
    } finally {
      setAuditRunning(false);
    }
  }

  async function createProject(event: FormEvent) {
    event.preventDefault();
    try {
      const result = await api<{ project: Project }>("/api/projects", { method: "POST", body: JSON.stringify(projectForm) });
      setProjects(prev => [result.project, ...prev]);
      setProjectId(result.project.id);
      setProjectForm({ name: "", description: "" });
      setToast("Проект создан");
      setView("projects");
      await refresh(true);
    } catch (err) { setToast(err instanceof Error ? err.message : "Не удалось создать проект"); }
  }

  async function createTask(event: FormEvent) {
    event.preventDefault();
    if (!projectId) return setToast("Выберите проект");
    try {
      await api("/api/tasks", { method: "POST", body: JSON.stringify({ ...taskForm, projectId }) });
      setTaskForm({ title: "", description: "", priority: "normal", assignedTo: "supervisor" });
      setToast("Задача добавлена");
      await refresh(true);
    } catch (err) { setToast(err instanceof Error ? err.message : "Ошибка создания задачи"); }
  }

  async function saveSettings(event?: FormEvent) {
    event?.preventDefault();
    if (!settings) return;
    setSavingSettings(true);
    try {
      const payload: SettingsPayload = {
        providerMode: settings.settings?.providerMode || "auto",
        manualIishkoSlot: settings.settings?.manualIishkoSlot || 1,
        maxTaskUsd: settings.settings?.maxTaskUsd ?? null,
        maxDayUsd: settings.settings?.maxDayUsd ?? null,
        maxMonthUsd: settings.settings?.maxMonthUsd ?? null,
        hardStopBudget: settings.settings?.hardStopBudget ?? true,
        maxWorkflowLoops: settings.settings?.maxWorkflowLoops ?? 2,
        agents: settings.agents
      };
      const keys: Record<string, string> = {};
      for (const [slot, value] of Object.entries(keyInputs)) if (value.trim()) keys[slot] = value.trim();
      if (Object.keys(keys).length) payload.keys = keys;
      payload.enableKeys = settings.providers.iishko.filter((key: ApiKey) => key.enabled).map((key: ApiKey) => key.slot);
      payload.disableKeys = settings.providers.iishko.filter((key: ApiKey) => !key.enabled).map((key: ApiKey) => key.slot);
      if (groqKeyInput.trim()) payload.groqKey = groqKeyInput.trim();
      await api("/api/settings", { method: "POST", body: JSON.stringify(payload) });
      setKeyInputs({});
      setGroqKeyInput("");
      setToast("Настройки сохранены. Новые ключи нужно проверить.");
      await refresh(true);
    } catch (err) { setToast(err instanceof Error ? err.message : "Не удалось сохранить настройки"); }
    finally { setSavingSettings(false); }
  }

  async function checkProvider(provider: "IISHKO" | "GROQ", slot: number) {
    try {
      const result = await api<{ result: { modelCount: number; latencyMs: number } }>("/api/providers/check", { method: "POST", body: JSON.stringify({ provider, slot }) });
      setToast(`${provider} подключён · ${result.result.modelCount} моделей · ${result.result.latencyMs} ms`);
      await refresh(true);
    } catch (err) { setToast(err instanceof Error ? err.message : "Ошибка проверки подключения"); await refresh(true); }
  }

  async function loadArtifact(id: string) {
    try {
      const result = await api<{ artifact: ArtifactDetail }>(`/api/files/${id}`);
      setSelectedFile(result.artifact);
      setFileContent(result.artifact.content);
    } catch (err) { setToast(err instanceof Error ? err.message : "Не удалось открыть файл"); }
  }

  async function runSandbox(decision: "allow" | "deny") {
    setSandboxDecision(decision);
    if (decision === "deny") return;
    setSandboxBusy(true);
    setSandboxResult("");
    try {
      const result = await api<Record<string, unknown>>("/api/sandbox", {
        method: "POST",
        body: JSON.stringify({ code: sandboxCode, language: "javascript", confirmed: true })
      });
      setSandboxResult(JSON.stringify(result, null, 2));
    } catch (err) { setSandboxResult(err instanceof Error ? err.message : "Sandbox error"); }
    finally { setSandboxBusy(false); }
  }

  function exportAudit(audit: Audit) {
    exportFile(`groq-audit-${audit.id}.json`, audit.logJson, "application/json");
  }

  const chatMessages = messages.filter(message => message.role === "user" || message.role === "agent");
  const filteredModels = useMemo(() => (settings?.models || []).filter(model =>
    `${model.name} ${model.id} ${model.family}`.toLowerCase().includes(modelSearch.toLowerCase())
  ), [settings?.models, modelSearch]);

  if (!authReady || loading) return <div className="boot-screen"><div className="boot-mark">H</div><div className="boot-loader" /><span>INITIALIZING STUDIO</span></div>;
  if (!user) return null;

  const header = (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Открыть меню"><Menu size={18} /></button>
        <div className="breadcrumb"><span>STUDIO</span><ChevronRight size={13} /><strong>{activeNav?.label || "Dashboard"}</strong></div>
      </div>
      <div className="topbar-right">
        <div className="connection-indicator"><span className={settings?.providers.iishko.some(key => key.status === "connected") ? "pulse-dot" : "dot-muted"} /> IISHKO</div>
        <div className="connection-indicator"><span className={settings?.providers.groq.status === "connected" ? "pulse-dot" : "dot-muted"} /> GROQ</div>
        <div className="topbar-divider" />
        <button className="icon-button" onClick={() => refresh()} title="Обновить"><RefreshCw size={16} className={refreshing ? "spin" : ""} /></button>
        <div className="user-pill"><span>{user.email.slice(0, 1).toUpperCase()}</span>{user.email}</div>
      </div>
    </header>
  );

  return (
    <div className="studio-shell">
      <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""} ${mobileNav ? "sidebar-mobile-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-symbol">H</div>
          {!collapsed && <div><strong>HUZEKU<span>.</span></strong><small>AI DEVELOPMENT STUDIO</small></div>}
          <button className="icon-button sidebar-toggle" onClick={() => setCollapsed(!collapsed)} title="Свернуть меню"><PanelLeftClose size={16} /></button>
        </div>
        <div className="sidebar-project">
          {!collapsed && <><span className="sidebar-label">CURRENT PROJECT</span><select value={projectId} onChange={event => setProjectId(event.target.value)}><option value="">Без проекта</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select></>}
          {collapsed && <button title="Проект" className="collapsed-project" onClick={() => setView("projects")}><Folder size={17} /></button>}
        </div>
        <nav className="side-nav">
          {["WORKSPACE", "QUALITY", "DATA", "SYSTEM"].map(group => (
            <div className="nav-group" key={group}>
              {!collapsed && <div className="nav-group-label">{group}</div>}
              {NAV.filter(item => item.group === group).map(item => {
                const Icon = item.icon;
                return <button key={item.id} title={collapsed ? item.label : undefined} className={`nav-item ${view === item.id ? "active" : ""}`} onClick={() => { setView(item.id); setMobileNav(false); }}>
                  <Icon size={17} /><span>{item.label}</span>{item.id === "audit" && audits.length > 0 && !collapsed && <small>{audits.length}</small>}
                </button>;
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-runtime"><span className="pulse-dot" />{!collapsed && <><span>LOCAL INSTANCE</span><small>v0.1.0 · PRIVATE</small></>}</div>
          <button className="nav-item logout-button" onClick={logout}><LogOut size={17} /><span>Выйти</span></button>
        </div>
      </aside>

      {mobileNav && <button className="mobile-backdrop" onClick={() => setMobileNav(false)} aria-label="Закрыть меню" />}
      <main className="main-area">
        {header}
        {error && <div className="global-error"><AlertCircle size={16} />{error}<button onClick={() => setError("")}><X size={14} /></button></div>}
        <div className="view-container">
          {view === "dashboard" && <DashboardView metrics={metrics} projects={projects} settings={settings} workflows={workflows} audits={audits} setView={setView} setProjectId={setProjectId} />}
          {view === "chat" && <ChatView messages={chatMessages} sending={sending} busyLabel={busyLabel} chatText={chatText} setChatText={setChatText} chatAgent={chatAgent} setChatAgent={setChatAgent} sendChat={sendChat} setView={setView} projects={projects} activeTaskId={activeTaskId} setActiveTaskId={setActiveTaskId} tasks={tasks} projectId={projectId} />}
          {view === "agents" && <AgentsView settings={settings} metrics={metrics} setEditAgent={setEditAgent} setView={setView} />}
          {view === "tasks" && <TasksView tasks={tasks} taskForm={taskForm} setTaskForm={setTaskForm} createTask={createTask} projectId={projectId} setActiveTaskId={setActiveTaskId} setView={setView} />}
          {view === "workflows" && <WorkflowView title={workflowTitle} setTitle={setWorkflowTitle} description={workflowDescription} setDescription={setWorkflowDescription} includeGroq={includeGroq} setIncludeGroq={setIncludeGroq} start={startWorkflow} busy={sending} workflows={workflows} projectId={projectId} setView={setView} />}
          {view === "audit" && <AuditView target={selectedAuditTarget} setTarget={setSelectedAuditTarget} scope={auditScope} setScope={setAuditScope} prompt={auditPrompt} setPrompt={setAuditPrompt} runAudit={runAudit} busy={auditRunning} audits={audits} auditResult={auditResult} exportAudit={exportAudit} />}
          {view === "checks" && <ChecksView workflows={workflows} audits={audits} setView={setView} />}
          {view === "projects" && <ProjectsView projects={projects} projectId={projectId} setProjectId={setProjectId} projectForm={projectForm} setProjectForm={setProjectForm} createProject={createProject} />}
          {view === "files" && <FilesView artifacts={artifacts} selectedFile={selectedFile} content={fileContent} loadArtifact={loadArtifact} setContent={setFileContent} saveFile={async () => {
        if (!selectedFile) return;
        try {
          await api("/api/files", { method: "POST", body: JSON.stringify({ projectId: selectedFile.projectId, taskId: selectedFile.taskId, filename: selectedFile.filename, language: selectedFile.language, kind: selectedFile.kind, content: fileContent }) });
          setToast("Создана новая версия файла");
          await refresh(true);
        } catch (err) { setToast(err instanceof Error ? err.message : "Не удалось сохранить файл"); }
      }} />}
          {view === "code" && <CodeView selectedFile={selectedFile} sandboxCode={sandboxCode} setSandboxCode={setSandboxCode} setSandboxDecision={setSandboxDecision} sandboxBusy={sandboxBusy} sandboxResult={sandboxResult} runSandbox={runSandbox} artifacts={artifacts} loadArtifact={loadArtifact} />}
          {view === "history" && <HistoryView messages={messages} workflows={workflows} audits={audits} />}
          {view === "costs" && <CostsView metrics={metrics} />}
          {view === "settings" && <SettingsView editAgent={editAgent} setEditAgent={setEditAgent} settings={settings} setSettings={setSettings} keyInputs={keyInputs} setKeyInputs={setKeyInputs} groqKeyInput={groqKeyInput} setGroqKeyInput={setGroqKeyInput} save={saveSettings} saving={savingSettings} checkProvider={checkProvider} filteredModels={filteredModels} modelSearch={modelSearch} setModelSearch={setModelSearch} />}
        </div>
        <footer className="app-footer"><span>HUZEKU AI STUDIO</span><span>MODEL COSTS ARE REFERENCE RATES · PROVIDER BILLING MAY DIFFER</span></footer>
      </main>
      {toast && <div className="toast"><Check size={15} />{toast}<button onClick={() => setToast("")}><X size={13} /></button></div>}
    </div>
  );
}

function DashboardView({ metrics, projects, settings, workflows, audits, setView, setProjectId }: {
  metrics: Metrics | null; projects: Project[]; settings: SettingsState | null; workflows: Workflow[]; audits: Audit[];
  setView: (view: View) => void; setProjectId: (id: string) => void;
}) {
  const total = metrics?.summary?.allTime;
  return <>
    <SectionTitle eyebrow="OVERVIEW / SYSTEM STATUS" title="Dashboard" description="Сводка рабочей среды, AI-агентов и инженерных задач." right={<button className="button button-primary" onClick={() => setView("chat")}><Plus size={15} /> Новая задача</button>} />
    <div className="metric-grid">
      <MetricCard label="АКТИВНЫЕ ЗАДАЧИ" value={integer(metrics?.tasks.active)} hint={`${integer(metrics?.tasks.completed)} завершено`} icon={ListChecks} />
      <MetricCard label="ОБЩИЕ РАСХОДЫ" value={money(total?.knownCostUsd)} hint={`${integer(total?.unknownCostRequests)} запросов с неизвестной ценой`} icon={CircleDollarSign} />
      <MetricCard label="ТОКЕНЫ" value={integer(total?.totalTokens)} hint={`${integer(total?.requests)} AI-запросов`} icon={Cpu} />
      <MetricCard label="APPROVED" value={integer(metrics?.workflow.approved)} hint={`${integer(metrics?.workflow.recent.length)} последних workflow`} icon={ShieldCheck} />
    </div>
    <div className="dashboard-main-grid">
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">TEAM STATUS</div><h2>Команда агентов</h2></div><button className="text-button" onClick={() => setView("agents")}>Все агенты <ArrowRight size={14} /></button></div>
        <div className="agent-status-list">
          {(["designer", "coder", "tester", "supervisor", "groq"] as AgentKey[]).map(key => {
            const config = settings?.agents.find(agent => agent.agentKey === key);
            return <div className="agent-status-row" key={key}>
              <AgentAvatar agentKey={key} size="small" />
              <div className="agent-status-copy"><strong>{AGENT_META[key].label}</strong><small>{AGENT_META[key].description}</small></div>
              <div className="agent-status-model">{config?.modelId || "Model not configured"}</div>
              <Status value={config?.enabled ? "IDLE" : "DISABLED"} />
            </div>;
          })}
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">PROVIDER HEALTH</div><h2>Подключения</h2></div><button className="icon-button" onClick={() => setView("settings")}><Settings size={15} /></button></div>
        <div className="provider-health">
          <div><div className="provider-mark">I</div><div><strong>IISHKO GATEWAY</strong><small>4 независимых слота API</small></div><Status value={settings?.providers.iishko.some(key => key.status === "connected") ? "CONNECTED" : "NOT CHECKED"} /></div>
          <div className="key-mini-grid">{settings?.providers.iishko.map(key => <div key={key.slot}><span>KEY {key.slot}</span><Status value={key.status} /></div>)}</div>
          <div><div className="provider-mark provider-mark-groq">G</div><div><strong>GROQ API</strong><small>Independent auditor</small></div><Status value={settings?.providers.groq.status || "NOT CHECKED"} /></div>
        </div>
      </section>
    </div>
    <div className="dashboard-lower-grid">
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">RECENT ACTIVITY</div><h2>Последние workflow</h2></div><button className="text-button" onClick={() => setView("workflows")}>Открыть <ArrowRight size={14} /></button></div>
        {workflows.length === 0 ? <EmptyState title="Нет запусков" text="Создайте задачу и запустите командный workflow." /> : <div className="compact-list">{workflows.slice(0, 5).map(workflow => <div className="compact-row" key={workflow.id}><div className="compact-icon"><Workflow size={15} /></div><div className="compact-copy"><strong>{workflow.title}</strong><small>{workflow.project} · {dateTime(workflow.startedAt)}</small></div><Status value={workflow.status} /></div>)}</div>}
      </section>
      <section className="panel">
        <div className="panel-heading"><div><div className="eyebrow">PROJECTS</div><h2>Рабочие проекты</h2></div><button className="text-button" onClick={() => setView("projects")}>Все проекты <ArrowRight size={14} /></button></div>
        {projects.length === 0 ? <EmptyState title="Проектов пока нет" text="Создайте проект, чтобы разделить контекст и историю задач." /> : <div className="compact-list">{projects.slice(0, 4).map(project => <button className="compact-row project-compact" key={project.id} onClick={() => { setProjectId(project.id); setView("chat"); }}><div className="compact-icon"><Folder size={15} /></div><div className="compact-copy"><strong>{project.name}</strong><small>{project._count?.tasks || 0} задач · {project._count?.artifacts || 0} файлов</small></div><ChevronRight size={15} /></button>)}</div>}
      </section>
    </div>
    <section className="panel agent-activity-panel">
      <div className="panel-heading"><div><div className="eyebrow">QUALITY CONTROL</div><h2>Последние аудиты Groq</h2></div><button className="text-button" onClick={() => setView("audit")}>Открыть аудит <ArrowRight size={14} /></button></div>
      {audits.length === 0 ? <EmptyState title="Аудитов пока нет" text="Groq может проверить агента, задачу или проект целиком." /> : <div className="audit-preview-grid">{audits.slice(0, 3).map(audit => <div className="audit-preview" key={audit.id}><div className="audit-preview-top"><Status value={audit.status} />{audit.grade != null && <strong>{audit.grade}/100</strong>}</div><p>{audit.summary}</p><small>{agentName(audit.target)} · {dateTime(audit.createdAt)}</small></div>)}</div>}
    </section>
  </>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><Command size={19} /></div><strong>{title}</strong><p>{text}</p></div>;
}

function ChatView({ messages, sending, busyLabel, chatText, setChatText, chatAgent, setChatAgent, sendChat, setView, projects, activeTaskId, setActiveTaskId, tasks, projectId }: ChatViewProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [messages.length, sending]);
  return <>
    <SectionTitle eyebrow="MULTI-AGENT COMMUNICATION" title="Общий чат" description="Общий контекст проекта и сообщения пяти независимых AI-агентов." right={<button className="button" onClick={() => setView("workflows")}><Workflow size={15} /> Запустить workflow</button>} />
    <div className="chat-layout">
      <section className="chat-panel panel">
        <div className="chat-toolbar"><div><span className="live-led" /> LIVE SESSION <small>{messages.length} сообщений загружено</small></div><div className="chat-toolbar-actions"><label>АДРЕСАТ</label><select value={chatAgent} onChange={event => setChatAgent(event.target.value)}><option value="all">Все агенты</option><option value="designer">@designer</option><option value="coder">@coder</option><option value="tester">@tester</option><option value="supervisor">@supervisor</option><option value="groq">@groq</option></select></div></div>
        <div className="chat-messages" ref={listRef}>
          {messages.length === 0 && <div className="chat-empty"><div className="chat-empty-mark"><BotMessageSquare size={29} /></div><h3>Рабочий чат команды</h3><p>Поставьте задачу всем агентам или обратитесь к конкретной роли через @упоминание.</p><div className="prompt-suggestions"><button onClick={() => setChatText("@supervisor Проанализируй это задание и сформируй технический план.")}>Сформировать план</button><button onClick={() => setChatText("Грок, проведи полный аудит проекта.")}>Полный аудит Groq</button><button onClick={() => setChatText("@tester Составь план тестирования текущего проекта.")}>QA-план</button></div></div>}
          {messages.map((message: Message) => {
            const isUser = message.role === "user";
            const key = message.agentKey || "supervisor";
            return <article className={`message-row ${isUser ? "message-user" : AGENT_META[key as AgentKey]?.tone || ""}`} key={message.id}>
              {isUser ? <div className="user-message-avatar">U</div> : <AgentAvatar agentKey={key} size="small" />}
              <div className="message-content-wrap">
                <div className="message-meta"><strong>{isUser ? "YOU" : agentName(key)}</strong>{!isUser && <span>{AGENT_META[key as AgentKey]?.description}</span>}{message.modelId && <code>{message.modelId}</code>}<time>{dateTime(message.createdAt)}</time>{message.status && message.status !== "completed" && <Status value={message.status} />}</div>
                <div className="message-bubble"><MessageBody content={message.content} /></div>
                {!isUser && <div className="message-foot"><span>{message.provider || "AI PROVIDER"}</span>{message.tokensIn != null && <span>{integer(message.tokensIn)} IN / {integer(message.tokensOut)} OUT TOKENS</span>}<Status value={message.status || "completed"} /></div>}
              </div>
            </article>;
          })}
          {sending && <div className="working-line"><ThoughtLine working renderLabel={(text: string) => text} elapsed={undefined as unknown as number} onSettle={() => undefined} style={{}} label={busyLabel} steps={["Передача контекста", "Вызов AI-провайдера", "Сохранение результата"]} showTimer /></div>}
        </div>
        <form className="chat-composer" onSubmit={sendChat}>
          <div className="composer-hint">ENTER TO SEND · SHIFT + ENTER FOR NEW LINE · @MENTIONS ROUTE AGENTS</div>
          <textarea value={chatText} onChange={event => setChatText(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendChat(); } }} placeholder="Сообщение команде… Например: @coder реализуй, @tester проверь." rows={3} />
          <div className="composer-bottom"><div><span className="project-chip"><Folder size={12} />{projects.find((project: Project) => project.id === projectId)?.name || "Без проекта"}</span><select value={activeTaskId} onChange={event => setActiveTaskId(event.target.value)}><option value="">Без задачи</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></div><button disabled={sending || !chatText.trim()} className="button button-primary"><Send size={15} /> Отправить</button></div>
        </form>
      </section>
      <aside className="chat-side">
        <section className="panel chat-side-panel"><div className="panel-heading"><div><div className="eyebrow">TEAM MEMBERS</div><h3>Агенты онлайн</h3></div><Users size={16} /></div>{(["designer", "coder", "tester", "supervisor", "groq"] as AgentKey[]).map(key => <div className="chat-agent-row" key={key}><AgentAvatar agentKey={key} size="small" /><div><strong>{AGENT_META[key].label}</strong><small>{AGENT_META[key].description}</small></div><span className="idle-led" /></div>)}</section>
        <section className="panel quick-command"><div className="eyebrow">QUICK COMMANDS</div><button onClick={() => { setChatAgent("supervisor"); setChatText("@supervisor Проверь результаты последней реализации и перечисли блокирующие проблемы."); }}>Проверить реализацию <ArrowRight size={13} /></button><button onClick={() => { setChatAgent("groq"); setChatText("Грок, проверь весь проект."); }}>Groq: аудит проекта <ArrowRight size={13} /></button><button onClick={() => setView("workflows")}>Запустить workflow <ArrowRight size={13} /></button></section>
      </aside>
    </div>
  </>;
}

function AgentsView({ settings, metrics, setEditAgent, setView }: AgentsViewProps) {
  return <>
    <SectionTitle eyebrow="AGENT MANAGEMENT" title="Агенты" description="Пять ролей с независимыми моделями, системными промптами и параметрами." />
    <div className="agent-card-grid">
      {(["designer", "coder", "tester", "supervisor", "groq"] as AgentKey[]).map(key => {
        const agent = settings?.agents.find((item: Agent) => item.agentKey === key);
        const usage = metrics?.byAgent.find(item => item.key === key);
        return <article className="agent-card panel" key={key}>
          <div className="agent-card-top"><AgentAvatar agentKey={key} /><Status value={agent?.enabled ? "IDLE" : "DISABLED"} /></div>
          <div className="eyebrow">AGENT / {key.toUpperCase()}</div>
          <h2>{AGENT_META[key].label}</h2><p>{agent?.role || AGENT_META[key].description}</p>
          <div className="agent-model-box"><span>ASSIGNED MODEL</span><strong>{agent?.modelId || "Not configured"}</strong><small>{agent?.provider || "IISHKO"}</small></div>
          <div className="agent-card-stats"><div><small>Токены</small><strong>{integer(usage?.totalTokens)}</strong></div><div><small>Расходы</small><strong>{money(usage?.knownCostUsd)}</strong></div><div><small>Запросы</small><strong>{integer(usage?.requests)}</strong></div></div>
          <button className="button button-full" onClick={() => { setEditAgent(key); setView("settings"); }}>Настроить агента <ArrowRight size={14} /></button>
        </article>;
      })}
    </div>
  </>;
}

function TasksView({ tasks, taskForm, setTaskForm, createTask, projectId, setActiveTaskId, setView }: TasksViewProps) {
  return <>
    <SectionTitle eyebrow="TASK MANAGEMENT" title="Задачи" description="Задания, приоритеты, исполнители и история выполнения." />
    <div className="tasks-layout">
      <form className="panel form-panel" onSubmit={createTask}><div className="eyebrow">NEW TASK</div><h2>Создать задачу</h2>
        {!projectId && <div className="form-note">Для создания задачи выберите проект.</div>}
        <label>Название<input value={taskForm.title} onChange={e => setTaskForm((v) => ({ ...v, title: e.target.value }))} required minLength={3} placeholder="Например, добавить восстановление пароля" /></label>
        <label>Описание<textarea value={taskForm.description} onChange={e => setTaskForm((v) => ({ ...v, description: e.target.value }))} required minLength={5} rows={5} placeholder="Ожидаемое поведение, ограничения, критерии приёмки…" /></label>
        <div className="form-row"><label>Приоритет<select value={taskForm.priority} onChange={e => setTaskForm((v) => ({ ...v, priority: e.target.value }))}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="critical">Critical</option></select></label><label>Ответственный<select value={taskForm.assignedTo} onChange={e => setTaskForm((v) => ({ ...v, assignedTo: e.target.value }))}><option value="supervisor">Supervisor</option><option value="designer">Designer</option><option value="coder">Coder</option><option value="tester">Tester</option><option value="groq">Groq</option><option value="all">All agents</option></select></label></div>
        <button className="button button-primary button-full" disabled={!projectId}><Plus size={15} /> Создать задачу</button>
      </form>
      <section className="panel task-list-panel"><div className="panel-heading"><div><div className="eyebrow">BACKLOG</div><h2>Все задачи <span className="count-badge">{tasks.length}</span></h2></div></div>
        {tasks.length === 0 ? <EmptyState title="Список пуст" text="Создайте первую задачу слева." /> : <div className="task-list">{tasks.map(task => <div className="task-row" key={task.id}><div className={`priority-marker priority-${task.priority}`} /><div className="task-row-copy"><strong>{task.title}</strong><small>{task.project?.name} · {agentName(task.assignedTo)} · {dateTime(task.createdAt)}</small><p>{task.description}</p></div><div className="task-row-actions"><Status value={task.status} /><button className="icon-button" title="Открыть в чате" onClick={() => { setActiveTaskId(task.id); setView("chat"); }}><MessageSquare size={15} /></button></div></div>)}</div>}
      </section>
    </div>
  </>;
}

function WorkflowView({ title, setTitle, description, setDescription, includeGroq, setIncludeGroq, start, busy, workflows, projectId, setView }: WorkflowViewProps) {
  const stages = [{ n: "01", label: "Планирование", role: "SUPERVISOR" }, { n: "02", label: "Дизайн-спецификация", role: "DESIGNER" }, { n: "03", label: "Проверка требований", role: "SUPERVISOR" }, { n: "04", label: "Реализация", role: "CODER" }, { n: "05", label: "QA-проверка", role: "TESTER" }, { n: "06", label: "Code Review", role: "SUPERVISOR" }, { n: "07", label: "Исправления и повторная проверка", role: "TEAM" }, { n: "08", label: "Независимый аудит", role: "GROQ" }];
  return <>
    <SectionTitle eyebrow="ORCHESTRATION ENGINE" title="Workflow" description="Последовательный процесс с контролем качества и ограниченным циклом доработок." />
    <div className="workflow-layout">
      <form className="panel form-panel workflow-form" onSubmit={start}><div className="eyebrow">NEW WORKFLOW RUN</div><h2>Постановка задания</h2>
        {!projectId && <div className="form-note">Сначала создайте проект и выберите его в боковой панели.</div>}
        <label>Название<input value={title} onChange={e => setTitle(e.target.value)} required minLength={3} maxLength={180} placeholder="Название инженерной задачи" /></label>
        <label>Полное техническое задание<textarea rows={8} value={description} onChange={e => setDescription(e.target.value)} required minLength={10} maxLength={16000} placeholder="Требования, ограничения, пользовательские сценарии, критерии приёмки…" /></label>
        <label className="switch-row"><span><strong>Включить Groq Audit</strong><small>Независимое мнение после review</small></span><input type="checkbox" checked={includeGroq} onChange={e => setIncludeGroq(e.target.checked)} /></label>
        <div className="workflow-note"><ShieldCheck size={16} /><span>Проверки Supervisor являются воротами процесса. Невалидное заключение блокирует автоматическое принятие.</span></div>
        <button className="button button-primary button-full" disabled={!projectId || busy}><Play size={15} /> {busy ? "Workflow выполняется…" : "Запустить workflow"}</button>
      </form>
      <div className="workflow-stages-column"><section className="panel"><div className="eyebrow">PIPELINE / 8 STAGES</div><h2>Маршрут задачи</h2><div className="workflow-stages">{stages.map((stage, index) => <div className="workflow-stage" key={stage.n}><div className="stage-number">{stage.n}</div><div><strong>{stage.label}</strong><small>{stage.role}</small></div>{index === 7 && !includeGroq ? <Status value="SKIPPED" /> : <Check size={15} />}</div>)}</div></section>
      <section className="panel"><div className="panel-heading"><div><div className="eyebrow">RECENT RUNS</div><h2>История запусков</h2></div><button className="text-button" onClick={() => setView("history")}>Вся история <ArrowRight size={13} /></button></div>
        {workflows.length === 0 ? <EmptyState title="Запусков пока нет" text="После старта workflow журнал появится здесь." /> : workflows.slice(0, 6).map((item: Workflow) => <div className="workflow-history-row" key={item.id}><div><strong>{item.title}</strong><small>{dateTime(item.startedAt)} · {elapsed(item.startedAt, item.endedAt)}</small></div><Status value={item.status} /></div>)}
      </section></div>
    </div>
  </>;
}

function AuditView({ target, setTarget, scope, setScope, prompt, setPrompt, runAudit, busy, audits, auditResult, exportAudit }: AuditViewProps) {
  const selectedAudit = audits[0];
  return <>
    <SectionTitle eyebrow="INDEPENDENT QUALITY REVIEW" title="Groq Audit" description="Независимая проверка команды с перекрёстными вопросами и сохранением полного журнала." right={<Status value={busy ? "RUNNING" : "READY"} />} />
    <div className="audit-layout">
      <form className="panel form-panel" onSubmit={runAudit}><div className="groq-hero"><div className="groq-glyph">G</div><div><strong>GROQ AUDITOR</strong><small>INDEPENDENT REVIEW ENGINE</small></div><Status value="SEPARATE API" /></div>
        <label>Кого проверять<select value={target} onChange={e => setTarget(e.target.value)}><option value="project">Весь проект</option><option value="designer">Designer</option><option value="coder">Coder</option><option value="tester">Tester</option><option value="supervisor">Supervisor</option><option value="all">Все четыре агента</option></select></label>
        <label>Тип проверки<select value={scope} onChange={e => setScope(e.target.value)}><option value="manual-audit">Полный аудит</option><option value="weakness-review">Поиск слабых мест</option><option value="contradiction-review">Проверка противоречий</option><option value="decision-review">Проверка решений надзирателя</option></select></label>
        <label>Дополнительный фокус<textarea rows={3} value={prompt} onChange={e => setPrompt(e.target.value)} /></label>
        <div className="audit-capabilities"><span><Check size={13} /> Контекст сообщений</span><span><Check size={13} /> Последние решения</span><span><Check size={13} /> Вопросы агентам</span><span><Check size={13} /> Полный audit log</span></div>
        <button className="button button-primary button-full" disabled={busy}><Shield size={15} /> {busy ? "Groq анализирует…" : "Запустить независимый аудит"}</button>
        {busy && <div className="audit-working"><ThoughtLine working renderLabel={(text: string) => text} elapsed={undefined as unknown as number} onSettle={() => undefined} style={{}} label="Идёт независимая проверка" steps={["Сбор контекста", "Подготовка перекрёстных вопросов", "Получение ответов агентов", "Итоговое заключение"]} showTimer /></div>}
      </form>
      <section className="panel audit-result-panel"><div className="panel-heading"><div><div className="eyebrow">LATEST CONCLUSION</div><h2>Результат аудита</h2></div><ShieldCheck size={18} /></div>
        {auditResult ? <MessageBody content={auditResult} /> : selectedAudit ? <><div className="audit-score-row"><div className="audit-score">{selectedAudit.grade ?? "—"}<small>/100</small></div><div><Status value={selectedAudit.status} /><p>{selectedAudit.summary}</p><small>{selectedAudit.target} · {dateTime(selectedAudit.createdAt)}</small></div></div><button className="button button-full" onClick={() => exportAudit(selectedAudit)}><Download size={14} /> Экспортировать полный JSON-лог</button></> : <EmptyState title="Нет завершённых аудитов" text="Выберите область проверки и запустите независимый анализ Groq." />}
      </section>
    </div>
    <section className="panel audit-history-panel"><div className="panel-heading"><div><div className="eyebrow">AUDIT ARCHIVE</div><h2>История аудитов</h2></div><span className="count-badge">{audits.length}</span></div>
      {audits.length === 0 ? <EmptyState title="Архив пуст" text="Каждый завершённый аудит сохраняется вместе с контекстом, вопросами и ответами." /> : <div className="audit-table"><div className="table-head"><span>ЦЕЛЬ</span><span>ЗАКЛЮЧЕНИЕ</span><span>ОЦЕНКА</span><span>ДАТА</span><span /></div>{audits.map((audit: Audit) => <div className="table-row" key={audit.id}><strong>{audit.target}</strong><span className="truncate">{audit.summary}</span><b>{audit.grade ?? "—"}</b><span>{dateTime(audit.createdAt)}</span><button className="icon-button" onClick={() => exportAudit(audit)}><Download size={14} /></button></div>)}</div>}
    </section>
  </>;
}

function ChecksView({ workflows, audits, setView }: ChecksViewProps) {
  const approved = workflows.filter((w: Workflow) => w.status === "APPROVED");
  const rejected = workflows.filter((w: Workflow) => ["REJECTED", "NEEDS REVISION", "BLOCKED"].includes(w.status));
  return <>
    <SectionTitle eyebrow="QUALITY GATES" title="Проверки" description="Очередь, вердикты Supervisor и независимые аудиты Groq." />
    <div className="metric-grid checks-metrics"><MetricCard label="APPROVED" value={integer(approved.length)} hint="Приняты надзирателем" icon={CheckCheck} /><MetricCard label="REVISION / REJECTED" value={integer(rejected.length)} hint="Не прошли проверку" icon={ShieldAlert} /><MetricCard label="GROQ AUDITS" value={integer(audits.length)} hint="Независимые заключения" icon={Shield} /><MetricCard label="PENDING" value={integer(workflows.filter((w: Workflow) => ["RUNNING", "QUEUED"].includes(w.status)).length)} hint="В работе" icon={Clock3} /></div>
    <section className="panel"><div className="panel-heading"><div><div className="eyebrow">SUPERVISOR DECISIONS</div><h2>Результаты проверок</h2></div><button className="text-button" onClick={() => setView("workflows")}>Запустить workflow <ArrowRight size={13} /></button></div>
      {workflows.length === 0 ? <EmptyState title="Нет результатов" text="Результаты появятся после запуска workflow." /> : <div className="check-list">{workflows.map((w: Workflow) => <div className="check-row" key={w.id}><div className="check-type"><ShieldCheck size={16} /></div><div className="check-copy"><strong>{w.title}</strong><small>{w.project} · {w.currentStep} · {w.iterations} циклов исправления</small></div><Status value={w.status} /><span>{dateTime(w.endedAt || w.startedAt)}</span></div>)}</div>}
    </section>
  </>;
}

function ProjectsView({ projects, projectId, setProjectId, projectForm, setProjectForm, createProject }: ProjectsViewProps) {
  return <>
    <SectionTitle eyebrow="PROJECT CONTEXT" title="Проекты" description="Изолированные рабочие контексты, история задач и артефакты." />
    <div className="projects-layout"><form className="panel form-panel" onSubmit={createProject}><div className="eyebrow">CREATE PROJECT</div><h2>Новый проект</h2><label>Название<input value={projectForm.name} onChange={e => setProjectForm((v) => ({ ...v, name: e.target.value }))} required minLength={2} placeholder="Название проекта" /></label><label>Описание<textarea rows={4} value={projectForm.description} onChange={e => setProjectForm((v) => ({ ...v, description: e.target.value }))} placeholder="Цель, стек, контекст…" /></label><button className="button button-primary button-full"><Plus size={15} /> Создать проект</button></form>
      <div className="project-grid">{projects.map((project: Project) => <button className={`panel project-card ${project.id === projectId ? "selected" : ""}`} key={project.id} onClick={() => setProjectId(project.id)}><div className="project-card-top"><div className="project-icon"><Folder size={19} /></div>{project.id === projectId && <Status value="ACTIVE" />}</div><h3>{project.name}</h3><p>{project.description || "Описание не задано."}</p><div className="project-card-stats"><span>{project._count?.tasks || 0} задач</span><span>{project._count?.artifacts || 0} файлов</span><span>{project._count?.messages || 0} сообщений</span></div><small>CREATED {dateTime(project.createdAt)}</small></button>)}
        {projects.length === 0 && <EmptyState title="Создайте первый проект" text="Проекты разделяют контекст и историю рабочих сессий." />}
      </div>
    </div>
  </>;
}

function FilesView({ artifacts, selectedFile, content, loadArtifact, setContent, saveFile }: FilesViewProps) {
  return <>
    <SectionTitle eyebrow="ARTIFACT STORAGE" title="Файлы" description="Кодовые артефакты, отчёты и сохранённые версии." right={<span className="count-badge">{artifacts.length} files</span>} />
    <div className="files-layout"><section className="panel files-list"><div className="panel-heading"><h2>Project artifacts</h2><Search size={15} /></div>{artifacts.length === 0 ? <EmptyState title="Нет файлов" text="Кодовые блоки и отчёты будут сохранены после работы агента." /> : artifacts.map((artifact: Artifact) => <button key={artifact.id} className={`file-row ${selectedFile?.id === artifact.id ? "selected" : ""}`} onClick={() => loadArtifact(artifact.id)}><FileCode2 size={16} /><span><strong>{artifact.filename}</strong><small>{artifact.language} · v{artifact.version} · {dateTime(artifact.createdAt)}</small></span><ChevronRight size={14} /></button>)}</section>
      <section className="panel file-preview"><div className="panel-heading"><div><div className="eyebrow">FILE PREVIEW</div><h2>{selectedFile?.filename || "Выберите файл"}</h2></div>{selectedFile && <div className="file-actions"><button className="icon-button" onClick={() => exportFile(selectedFile.filename, content)} title="Скачать"><Download size={15} /></button><button className="button button-primary" onClick={saveFile}>Сохранить версию</button></div>}</div>{selectedFile ? <><div className="code-meta"><span>{selectedFile.language}</span><span>VERSION {selectedFile.version}</span><span>{content.length.toLocaleString()} CHARS</span></div><textarea className="file-code-editor" value={content} onChange={e => setContent(e.target.value)} spellCheck={false} /></> : <EmptyState title="Файл не выбран" text="Выберите артефакт из списка слева." />}</section>
    </div>
  </>;
}

function CodeView({ selectedFile, sandboxCode, setSandboxCode, setSandboxDecision, sandboxBusy, sandboxResult, runSandbox, artifacts, loadArtifact }: CodeViewProps) {
  return <>
    <SectionTitle eyebrow="CODE WORKSPACE / SANDBOX" title="Code Workspace" description="Просмотр сохранённых артефактов и изолированное выполнение JavaScript." />
    <div className="code-workspace-grid"><section className="panel code-browser"><div className="panel-heading"><div><div className="eyebrow">ARTIFACT TREE</div><h2>Файлы проекта</h2></div><GitBranch size={16} /></div>{artifacts.length === 0 ? <EmptyState title="Нет артефактов" text="Запустите workflow для создания файлов." /> : artifacts.map((file: Artifact) => <button className="file-row" key={file.id} onClick={() => loadArtifact(file.id)}><FileCode2 size={15} /><span><strong>{file.filename}</strong><small>{file.language} · v{file.version}</small></span></button>)}</section>
      <section className="panel code-editor-panel"><div className="panel-heading"><div><div className="eyebrow">EDITOR</div><h2>{selectedFile?.filename || "Scratchpad"}</h2></div><span className="editor-language">{selectedFile?.language || "javascript"}</span></div><textarea className="sandbox-editor" value={sandboxCode} onChange={e => setSandboxCode(e.target.value)} spellCheck={false} /><div className="sandbox-controls"><span><ShieldCheck size={14} /> Docker isolation required</span><span>Разрешение запрашивается ниже</span></div>{sandboxBusy && <ThoughtLine working renderLabel={(text: string) => text} elapsed={undefined as unknown as number} onSettle={() => undefined} style={{}} label="Sandbox запускается" showTimer />}{sandboxResult && <pre className="sandbox-output">{sandboxResult}</pre>}</section>
    </div>
    <section className="panel sandbox-policy"><div className="eyebrow">EXECUTION POLICY</div><p>Код не запускается внутри Next.js процесса. Для выполнения должны быть включены Docker, SANDBOX_ENABLED=true и собран образ sandbox. Контейнер работает без сети, без host mounts, с read-only rootfs и ограничением памяти/CPU/времени.</p><PermissionGate title="Разрешить выполнить код?" description="Будет запущен JavaScript в изолированном Docker-контейнере. Без разрешения запрос не отправляется." onDecision={(decision: "allow" | "deny" | null) => { setSandboxDecision(decision); if (decision) void runSandbox(decision); }} defaultScope="once" showScope={false} reversible={false} /></section>
  </>;
}

function HistoryView({ messages, workflows, audits }: HistoryViewProps) {
  const [tab, setTab] = useState("messages");
  return <>
    <SectionTitle eyebrow="AUDIT TRAIL" title="История" description="Сообщения, workflow и аудиты, сохранённые в базе данных." right={<button className="button" onClick={() => exportFile(`studio-history-${Date.now()}.json`, JSON.stringify({ messages, workflows, audits }, null, 2), "application/json")}><Download size={14} /> Экспорт JSON</button>} />
    <div className="tabs-row">{[["messages","Сообщения"],["workflows","Workflow"],["audits","Groq Audit"]].map(([id,label]) => <button className={tab === id ? "active" : ""} key={id} onClick={() => setTab(id)}>{label}</button>)}</div>
    <section className="panel history-panel">{tab === "messages" ? messages.map((m: Message) => <div className="history-row" key={m.id}><div className="history-who">{m.role === "user" ? "YOU" : agentName(m.agentKey)}</div><div className="history-copy"><strong>{m.content.slice(0, 180)}</strong><small>{m.modelId || m.provider || "USER MESSAGE"}</small></div><time>{dateTime(m.createdAt)}</time></div>) : tab === "workflows" ? workflows.map((w: Workflow) => <div className="history-row" key={w.id}><div className="history-who">WORKFLOW</div><div className="history-copy"><strong>{w.title}</strong><small>{w.currentStep} · {w.iterations} revisions</small></div><Status value={w.status} /><time>{dateTime(w.startedAt)}</time></div>) : audits.map((a: Audit) => <div className="history-row" key={a.id}><div className="history-who">GROQ</div><div className="history-copy"><strong>{a.summary}</strong><small>{a.target} · {a.grade ?? "ungraded"}</small></div><Status value={a.status} /><time>{dateTime(a.createdAt)}</time></div>)}</section>
  </>;
}

function CostsView({ metrics }: { metrics: Metrics | null }) {
  const [period, setPeriod] = useState("allTime");
  const summary = metrics?.summary?.[period];
  const max = Math.max(1, ...((metrics?.byAgent || []).map(row => row.knownCostUsd)));
  return <>
    <SectionTitle eyebrow="USAGE & BILLING" title="Расходы" description="Учёт запросов, токенов и расчётной стоимости по агентам, моделям и ключам." right={<button className="button" onClick={() => exportFile("usage-report.json", JSON.stringify(metrics, null, 2), "application/json")}><Download size={14} /> Экспорт</button>} />
    <div className="period-tabs">{[["today","Сегодня"],["week","Неделя"],["month","Месяц"],["allTime","За всё время"]].map(([id,label]) => <button key={id} className={period === id ? "active" : ""} onClick={() => setPeriod(id)}>{label}</button>)}</div>
    <div className="metric-grid costs-metrics"><MetricCard label="KNOWN COST" value={money(summary?.knownCostUsd)} hint={`${integer(summary?.unknownCostRequests)} unknown-priced requests`} icon={CircleDollarSign} /><MetricCard label="TOTAL TOKENS" value={integer(summary?.totalTokens)} hint={`${integer(summary?.inputTokens)} in · ${integer(summary?.outputTokens)} out`} icon={Cpu} /><MetricCard label="AI REQUESTS" value={integer(summary?.requests)} hint={`${integer(summary?.failedRequests)} failed`} icon={Activity} /><MetricCard label="API DURATION" value={elapsed(new Date(Date.now() - (summary?.apiDurationMs || 0)).toISOString(), new Date().toISOString())} hint="Сумма времени запросов, не wall-clock сессия" icon={Clock3} /></div>
    <div className="costs-grid"><CostTable title="По агентам" rows={metrics?.byAgent || []} max={max} /><CostTable title="По моделям" rows={metrics?.byModel || []} max={Math.max(1, ...(metrics?.byModel || []).map(row => row.knownCostUsd))} /><CostTable title="По API-ключам" rows={metrics?.byKey || []} max={Math.max(1, ...(metrics?.byKey || []).map(row => row.knownCostUsd))} /></div>
    <div className="cost-disclaimer"><AlertCircle size={15} /><span>Суммы IISHKO рассчитаны по базовым тарифам из загруженного каталога до групповых множителей. Это справочный расчёт, не счёт провайдера. Groq и модели с неизвестной ценой не отображаются как $0.</span></div>
  </>;
}
function CostTable({ title, rows, max }: CostTableProps) {
  return <section className="panel cost-panel"><div className="panel-heading"><h2>{title}</h2></div>{rows.length === 0 ? <EmptyState title="Нет данных" text="После первых запросов здесь появится статистика." /> : rows.map(row => <div className="cost-row" key={row.key}><div><strong>{row.key}</strong><small>{row.requests} requests · {integer(row.totalTokens)} tokens</small></div><div className="cost-bar"><i style={{ width: `${Math.max(2, row.knownCostUsd / max * 100)}%` }} /></div><b>{money(row.unknownCostRequests ? null : row.knownCostUsd)}</b></div>)}</section>;
}

function SettingsView({ editAgent, setEditAgent, settings, setSettings, keyInputs, setKeyInputs, groqKeyInput, setGroqKeyInput, save, saving, checkProvider, filteredModels, modelSearch, setModelSearch }: SettingsViewProps) {
  const selectedAgent = editAgent;
  const setSelectedAgent = setEditAgent;
  const agent = settings?.agents.find((item: Agent) => item.agentKey === selectedAgent);
  function updateAgent(patch: Partial<Agent>) {
    setSettings(old => old ? ({ ...old, agents: old.agents.map(item => item.agentKey === selectedAgent ? { ...item, ...patch } : item) }) : old);
  }
  function updateSetting(patch: Partial<NonNullable<SettingsState["settings"]>>) {
    setSettings(old => old ? ({ ...old, settings: { ...(old.settings || { providerMode: "auto", manualIishkoSlot: 1, maxTaskUsd: null, maxDayUsd: null, maxMonthUsd: null, hardStopBudget: true, maxWorkflowLoops: 2 }), ...patch } }) : old);
  }
  return <>
    <SectionTitle eyebrow="SYSTEM CONFIGURATION" title="Настройки" description="Провайдеры, модели, роли агентов, маршрутизация ключей и финансовые ограничения." right={<button className="button button-primary" onClick={save} disabled={saving}>{saving ? "Сохранение…" : "Сохранить настройки"} <Check size={14} /></button>} />
    <div className="settings-layout">
      <div className="settings-main">
        <section className="panel settings-panel"><div className="panel-heading"><div><div className="eyebrow">AI PROVIDERS / IISHKO</div><h2>Четыре независимых ключа</h2></div><span className="tag">AES-256-GCM</span></div>
          <p className="settings-help">Ключи шифруются на сервере. Секреты не возвращаются в браузер и не попадают в логи.</p>
          <div className="key-grid">{[1,2,3,4].map(slot => {
            const item = settings?.providers.iishko.find((key: ApiKey) => key.slot === slot);
            return <div className="key-card" key={slot}><div className="key-card-head"><strong>IISHKO KEY {slot}</strong><Status value={item?.status || "EMPTY"} /></div><div className="key-input-row"><input type="password" autoComplete="new-password" placeholder={item?.masked || "Вставить API key"} value={keyInputs[String(slot)] || ""} onChange={e => setKeyInputs(old => ({ ...old, [slot]: e.target.value }))} /><button className="icon-button" title="Проверить" onClick={() => checkProvider("IISHKO", slot)} disabled={!item?.configured}><RefreshCw size={14} /></button></div><div className="key-card-foot"><span>{item?.requests || 0} requests · {integer((item?.inputTokens ?? 0) + (item?.outputTokens ?? 0))} tokens</span><button className="text-button" onClick={() => setSettings(old => old ? ({ ...old, providers: { ...old.providers, iishko: old.providers.iishko.map(key => key.slot === slot ? { ...key, enabled: !key.enabled } : key) } }) : old)}>{item?.enabled ? "Отключить" : "Включить"}</button></div>{item?.lastError && <small className="key-error">{item.lastError}</small>}</div>;
          })}</div>
          <div className="form-row settings-routing"><label>Режим маршрутизации<select value={settings?.settings?.providerMode || "auto"} onChange={e => updateSetting({ providerMode: e.target.value })}><option value="auto">Автоматический failover</option><option value="balanced">Равномерная нагрузка</option><option value="manual">Ручной ключ</option></select></label><label>Ручной ключ<select value={settings?.settings?.manualIishkoSlot || 1} onChange={e => updateSetting({ manualIishkoSlot: Number(e.target.value) })}><option value="1">KEY 1</option><option value="2">KEY 2</option><option value="3">KEY 3</option><option value="4">KEY 4</option></select></label></div>
          <div className="provider-check-note">/models подтверждает доступ к каталогу, но не к каждому model route. Реальная доступность модели проверяется успешным completion.</div>
        </section>
        <section className="panel settings-panel"><div className="panel-heading"><div><div className="eyebrow">GROQ / INDEPENDENT PROVIDER</div><h2>Groq API</h2></div><Status value={settings?.providers.groq.status || "EMPTY"} /></div>
          <div className="key-input-row"><input type="password" autoComplete="new-password" placeholder={settings?.providers.groq.masked || "GROQ_API_KEY"} value={groqKeyInput} onChange={e => setGroqKeyInput(e.target.value)} /><button className="button" onClick={() => checkProvider("GROQ", 1)} disabled={!settings?.providers.groq.configured}>Проверить</button></div>
          <div className="key-card-foot"><span>{settings?.providers.groq.source || "none"} · {settings?.providers.groq.requests || 0} requests</span><span>{integer((settings?.providers.groq.inputTokens ?? 0) + (settings?.providers.groq.outputTokens ?? 0))} tokens</span></div>
          <div className="provider-check-note">Groq использует отдельный ключ и OpenAI-compatible API. Модель Groq задаётся через GROQ_MODEL в переменных окружения. Ключ из интерфейса хранится зашифрованно.</div>
        </section>
        <section className="panel settings-panel"><div className="panel-heading"><div><div className="eyebrow">AGENT CONFIGURATION</div><h2>Параметры агентов</h2></div><Bot size={17} /></div>
          <div className="agent-tabs">{(["designer","coder","tester","supervisor","groq"] as AgentKey[]).map(key => <button className={selectedAgent === key ? "active" : ""} key={key} onClick={() => setSelectedAgent(key)}>{AGENT_META[key].label}</button>)}</div>
          {agent && <div className="agent-config">
            <div className="form-row"><label>Provider<select value={agent.provider} onChange={e => updateAgent({ provider: e.target.value })}><option value="IISHKO">IISHKO</option><option value="GROQ">GROQ</option></select></label><label>Model ID<select value={agent.modelId} onChange={e => updateAgent({ modelId: e.target.value })}><optgroup label="IISHKO catalog">{(settings?.models || []).map((model: Model) => <option key={model.id} value={model.id}>{model.name} · {model.id}</option>)}</optgroup>{selectedAgent === "groq" && <option value={settings?.groqModel || "llama-3.3-70b-versatile"}>{settings?.groqModel || "llama-3.3-70b-versatile"}</option>}</select></label></div>
            <label>System prompt<textarea rows={8} value={agent.systemPrompt} onChange={e => updateAgent({ systemPrompt: e.target.value })} /></label>
            <div className="agent-param-grid"><label>Temperature <input type="number" min="0" max="2" step="0.05" value={agent.temperature} onChange={e => updateAgent({ temperature: Number(e.target.value) })} /></label><label>Top P <input type="number" min="0" max="1" step="0.05" value={agent.topP} onChange={e => updateAgent({ topP: Number(e.target.value) })} /></label><label>Max tokens <input type="number" min="1" max="32768" step="128" value={agent.maxTokens} onChange={e => updateAgent({ maxTokens: Number(e.target.value) })} /></label><label className="switch-row"><span>Активен</span><input type="checkbox" checked={agent.enabled} onChange={e => updateAgent({ enabled: e.target.checked })} /></label></div>
          </div>}
        </section>
        <section className="panel settings-panel"><div className="panel-heading"><div><div className="eyebrow">MODEL CATALOG</div><h2>23 модели IISHKO</h2></div><span className="tag">JSON CONFIG</span></div>
          <div className="model-search"><Search size={15} /><input value={modelSearch} onChange={e => setModelSearch(e.target.value)} placeholder="Поиск модели…" /></div>
          <div className="model-list">{filteredModels.map((model: Model) => <div className="model-row" key={model.id}><div><strong>{model.name}</strong><small>{model.id} · {model.family}</small></div><div><span>IN {model.price_in_per_1m_usd == null ? "unknown" : "$"+model.price_in_per_1m_usd+"/1M"}</span><span>OUT {model.price_out_per_1m_usd == null ? "unknown" : "$"+model.price_out_per_1m_usd+"/1M"}</span></div><Status value={model.gateway_verified ? "VERIFIED" : "UNVERIFIED"} /></div>)}</div>
          <p className="settings-help">Цены справочные, до групповых множителей. Неизвестные цены остаются неизвестными; доступность маршрута не подтверждена каталогом.</p>
        </section>
      </div>
      <aside className="settings-side">
        <section className="panel settings-panel"><div className="eyebrow">WORKFLOW</div><h3>Ограничения итераций</h3><label>Максимум циклов исправления<select value={settings?.settings?.maxWorkflowLoops ?? 2} onChange={e => updateSetting({ maxWorkflowLoops: Number(e.target.value) })}>{[0,1,2,3,4].map(n => <option key={n} value={n}>{n}</option>)}</select></label></section>
        <section className="panel settings-panel"><div className="eyebrow">BUDGET GUARD</div><h3>Лимиты расходов USD</h3><label>На одну задачу<input type="number" min="0" step="0.01" value={settings?.settings?.maxTaskUsd ?? ""} onChange={e => updateSetting({ maxTaskUsd: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Без лимита" /></label><label>За день<input type="number" min="0" step="0.01" value={settings?.settings?.maxDayUsd ?? ""} onChange={e => updateSetting({ maxDayUsd: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Без лимита" /></label><label>За месяц<input type="number" min="0" step="0.01" value={settings?.settings?.maxMonthUsd ?? ""} onChange={e => updateSetting({ maxMonthUsd: e.target.value === "" ? null : Number(e.target.value) })} placeholder="Без лимита" /></label><label className="switch-row"><span><strong>Жёсткая остановка</strong><small>Блокировать платные запросы при лимите</small></span><input type="checkbox" checked={settings?.settings?.hardStopBudget ?? true} onChange={e => updateSetting({ hardStopBudget: e.target.checked })} /></label></section>
        <section className="panel settings-panel settings-warning"><ShieldAlert size={17} /><strong>Security boundary</strong><p>Не вставляйте секреты в общий чат. Ключи отправляются напрямую на защищённый API settings и хранятся в зашифрованном виде.</p></section>
      </aside>
    </div>
    <div className="settings-save-bottom"><button className="button button-primary" onClick={save} disabled={saving}>{saving ? "Сохранение…" : "Сохранить все настройки"} <Check size={14} /></button></div>
  </>;
}
