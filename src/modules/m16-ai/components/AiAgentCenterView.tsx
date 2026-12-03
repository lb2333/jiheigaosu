'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  Clock,
  Cpu,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePlatformStore } from '@/lib/store/platform-store';
import type { PatrolFindingItem, PatrolSuggestedAction } from '@/db/schema';
import { buildActionDraftCard } from '@/lib/ai/action-draft-specs';
import { isValidPlatformRoute } from '@/lib/ai/route-catalog';
import type { ActionDraftCard, KnowledgeCitationCard } from '@/lib/ai/types';
import { ActionDraftCardView } from './AgentCards';

interface PatrolReportRow {
  id: string;
  title: string;
  triggerType: string;
  scopeSectionId: string;
  healthScore: number;
  summary: string;
  findings: PatrolFindingItem[];
  suggestedActions: PatrolSuggestedAction[];
  unread: boolean;
  createdBy: string;
  createdAt: string;
}

interface KnowledgeDocRow {
  id: string;
  title: string;
  category: string;
  docCode: string;
  version: string;
  summary: string;
  chunkCount: number;
  uploadedBy: string;
  createdAt: string;
}

interface MemoryRow {
  id: string;
  scope: string;
  category: string;
  content: string;
  enabled: boolean;
  createdAt: string;
}

interface AgentRunRow {
  id: string;
  userName: string;
  scenario: string;
  engineMode: string;
  modelId: string;
  goal: string;
  status: string;
  specialists: string[];
  durationMs: number;
  startedAt: string;
  steps: Array<{
    id: string;
    stepNo: number;
    specialist: string;
    title: string;
    toolName: string;
    riskLevel: string;
    status: string;
    durationMs: number;
  }>;
}

type CenterTab = 'patrol' | 'knowledge' | 'memory' | 'runs';

export function AiAgentCenterView() {
  const router = useRouter();
  const showToast = usePlatformStore((s) => s.showToast);
  const setAiUnreadPatrolCount = usePlatformStore((s) => s.setAiUnreadPatrolCount);

  const [tab, setTab] = useState<CenterTab>('patrol');

  // Patrol state
  const [patrolReports, setPatrolReports] = useState<PatrolReportRow[]>([]);
  const [selectedPatrolId, setSelectedPatrolId] = useState<string>('');
  const [patrolScope, setPatrolScope] = useState<string>('all');
  const [runningPatrol, setRunningPatrol] = useState(false);
  const [activeDraft, setActiveDraft] = useState<ActionDraftCard | null>(null);

  // Knowledge state
  const [kbDocs, setKbDocs] = useState<KnowledgeDocRow[]>([]);
  const [kbQuery, setKbQuery] = useState('');
  const [kbSearchResult, setKbSearchResult] = useState<KnowledgeCitationCard | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocCategory, setNewDocCategory] = useState<'施工规范' | '应急预案' | '质量标准' | '安全制度' | '黑土环保'>('施工规范');
  const [newDocCode, setNewDocCode] = useState('Q/JHGS-2026-NEW');
  const [newDocContent, setNewDocContent] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Memory state
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [newMemContent, setNewMemContent] = useState('');
  const [newMemCategory, setNewMemCategory] = useState<'preference' | 'standing_rule' | 'lesson_learned' | 'focus_entity'>('preference');
  const [newMemScope, setNewMemScope] = useState<'user' | 'project'>('user');

  // Runs state
  const [runs, setRuns] = useState<AgentRunRow[]>([]);
  const [runStats, setRunStats] = useState({
    totalRuns: 0,
    remoteRuns: 0,
    localRuns: 0,
    awaitingApproval: 0,
    avgDurationMs: 0,
  });
  const [expandedRunId, setExpandedRunId] = useState<string>('');

  async function loadPatrol() {
    const res = await fetch('/api/ai/patrol');
    if (!res.ok) return;
    const d = await res.json();
    const list: PatrolReportRow[] = d.reports ?? [];
    setPatrolReports(list);
    setAiUnreadPatrolCount(d.unreadCount ?? 0);
    if (list.length && !selectedPatrolId) {
      setSelectedPatrolId(list[0].id);
    }
  }

  async function loadKnowledge(q = '') {
    const url = q ? `/api/ai/knowledge?q=${encodeURIComponent(q)}` : '/api/ai/knowledge';
    const res = await fetch(url);
    if (!res.ok) return;
    const d = await res.json();
    setKbDocs(d.docs ?? []);
    setKbSearchResult(d.searchResult ?? null);
  }

  async function loadMemories() {
    const res = await fetch('/api/ai/memory');
    if (!res.ok) return;
    const d = await res.json();
    setMemories(d.memories ?? []);
  }

  async function loadRuns() {
    const res = await fetch('/api/ai/runs');
    if (!res.ok) return;
    const d = await res.json();
    setRuns(d.runs ?? []);
    if (d.stats) setRunStats(d.stats);
    if (d.runs?.length && !expandedRunId) {
      setExpandedRunId(d.runs[0].id);
    }
  }

  useEffect(() => {
    void loadPatrol();
    void loadKnowledge();
    void loadMemories();
    void loadRuns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRunPatrol() {
    setRunningPatrol(true);
    try {
      const res = await fetch('/api/ai/patrol', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scopeSectionId: patrolScope, triggerType: 'manual' }),
      });
      if (!res.ok) {
        showToast('巡检执行失败，请稍后重试');
        return;
      }
      const d = await res.json();
      await loadPatrol();
      if (d.report?.id) {
        setSelectedPatrolId(d.report.id);
        setActiveDraft(null);
        showToast(`主动巡检完成：综合健康评分 ${d.report.healthScore}/100`);
      }
    } finally {
      setRunningPatrol(false);
    }
  }

  async function handleMarkAllRead() {
    await fetch('/api/ai/patrol', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAllRead: true }),
    });
    await loadPatrol();
    showToast('已标记全部巡检简报为已读');
  }

  async function handleUploadKnowledge(e: React.FormEvent) {
    e.preventDefault();
    if (!newDocTitle.trim() || !newDocContent.trim()) return;
    setUploadingDoc(true);
    try {
      const res = await fetch('/api/ai/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newDocTitle.trim(),
          category: newDocCategory,
          docCode: newDocCode.trim() || 'Q/JHGS-CUSTOM',
          content: newDocContent.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || '上传失败');
        return;
      }
      setNewDocTitle('');
      setNewDocContent('');
      setShowUploadForm(false);
      await loadKnowledge(kbQuery);
      showToast(`已切片入库：${d.doc.title}（${d.doc.chunkCount} 条条款）`);
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleDeleteDoc(id: string) {
    const res = await fetch(`/api/ai/knowledge?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || '删除失败');
      return;
    }
    await loadKnowledge(kbQuery);
    showToast('已从知识库移除文档');
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    if (newMemContent.trim().length < 4) return;
    const res = await fetch('/api/ai/memory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: newMemContent.trim(),
        category: newMemCategory,
        scope: newMemScope,
      }),
    });
    if (res.ok) {
      setNewMemContent('');
      await loadMemories();
      showToast('已新增长期记忆规则');
    }
  }

  async function handleToggleMemory(row: MemoryRow) {
    const res = await fetch('/api/ai/memory', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: row.id, enabled: !row.enabled }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || '无权修改该记忆');
      return;
    }
    await loadMemories();
  }

  async function handleDeleteMemory(id: string) {
    const res = await fetch(`/api/ai/memory?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || '无权删除该记忆');
      return;
    }
    await loadMemories();
    showToast('已删除记忆条目');
  }

  const currentPatrol =
    patrolReports.find((r) => r.id === selectedPatrolId) ?? patrolReports[0] ?? null;

  return (
    <section className="module-stage-host active mode-opaque" id="moduleStageHost">
      <div className="w-full h-full p-4 pb-6 flex flex-col gap-3 text-[#f1f7ff]">
        {/* Top Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0a2656]/95 to-[#081e44]/90 border border-cyan-400/35">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-300/55 text-cyan-300 text-xs font-bold">
              <Bot size={14} />
              16. 工程智能体任务中心
            </span>
            <span className="text-xs text-sky-200">
              主动巡检早报 · PG 原生规范知识库 · 跨会话记忆 · 执行轨迹可观测
            </span>
            <StatusBadge text="双模同构闭环" tone="ok" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                { id: 'patrol', label: '主动巡检简报', icon: AlertTriangle },
                { id: 'knowledge', label: '工程规范知识库', icon: BookOpen },
                { id: 'memory', label: '长期记忆管理', icon: Brain },
                { id: 'runs', label: 'Agent 运行轨迹', icon: Activity },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
                    active
                      ? 'bg-cyan-500/25 border-cyan-300/75 text-white'
                      : 'bg-[#071a3c]/80 border-sky-400/25 text-sky-200 hover:border-cyan-300/60'
                  }`}
                >
                  <Icon size={13} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TAB 1: Proactive Patrol */}
        {tab === 'patrol' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
            <GlassPanel
              title="巡检简报列表"
              className="lg:col-span-4 flex flex-col min-h-0"
              bodyClassName="flex flex-col gap-2.5 overflow-y-auto min-h-0"
              headerRight={
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  全部已读
                </button>
              }
            >
              <div className="rounded-xl border border-cyan-400/30 bg-[#071e46]/80 p-2.5 space-y-2">
                <div className="text-xs font-semibold text-cyan-200 flex items-center gap-1.5">
                  <Sparkles size={13} />
                  <span>立即执行全线 / 分工区主动体检</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={patrolScope}
                    onChange={(e) => setPatrolScope(e.target.value)}
                    className="flex-1 h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                  >
                    <option value="all">全线六工区（8 维台账扫描）</option>
                    <option value="sec1">一工区</option>
                    <option value="sec2">二工区</option>
                    <option value="sec3">三工区</option>
                    <option value="sec4">四工区</option>
                    <option value="sec5">五工区</option>
                    <option value="sec6">六工区</option>
                  </select>
                  <button
                    type="button"
                    disabled={runningPatrol}
                    onClick={handleRunPatrol}
                    className="dock-btn primary shrink-0"
                  >
                    <RefreshCw size={12} className={runningPatrol ? 'animate-spin' : ''} />
                    <span>{runningPatrol ? '扫描中...' : '立即巡检'}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {patrolReports.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatrolId(r.id);
                      setActiveDraft(null);
                    }}
                    className={`w-full text-left rounded-xl border p-2.5 cursor-pointer transition ${
                      currentPatrol?.id === r.id
                        ? 'bg-sky-500/20 border-cyan-300/70'
                        : 'bg-[#071a3c]/75 border-sky-400/20 hover:border-sky-300/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">{r.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold shrink-0 ${
                          r.healthScore >= 85
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/45'
                            : r.healthScore >= 75
                              ? 'bg-amber-500/20 text-amber-200 border border-amber-400/45'
                              : 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                        }`}
                      >
                        {r.healthScore}分
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10.5px] text-sky-300/80">
                      <span>
                        发现 {r.findings.length} 项 · 建议 {r.suggestedActions.length} 条
                      </span>
                      {r.unread && (
                        <span className="px-1.5 py-0.2 rounded-full bg-amber-500/25 text-amber-200">
                          未读
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </GlassPanel>

            <GlassPanel
              title={currentPatrol ? currentPatrol.title : '巡检简报详情'}
              subtitle={currentPatrol ? `单号 ${currentPatrol.id} · 触发人：${currentPatrol.createdBy}` : undefined}
              className="lg:col-span-8 flex flex-col min-h-0"
              bodyClassName="space-y-3 overflow-y-auto min-h-0"
            >
              {currentPatrol ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-cyan-400/35 bg-[#071d44]/85 p-3">
                      <div className="text-[11px] text-sky-300">工程综合健康评分</div>
                      <div className="text-2xl font-bold font-mono text-cyan-200 mt-0.5 tabular-nums">
                        {currentPatrol.healthScore}
                        <span className="text-xs text-sky-300/80 ml-1">/ 100</span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-rose-400/35 bg-[#1f1224]/75 p-3">
                      <div className="text-[11px] text-rose-200/85">高风险待处置项</div>
                      <div className="text-2xl font-bold font-mono text-rose-200 mt-0.5 tabular-nums">
                        {currentPatrol.findings.filter((f) => f.level === '高').length}
                        <span className="text-xs text-rose-300/80 ml-1">项</span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/35 bg-[#0a2333]/80 p-3">
                      <div className="text-[11px] text-emerald-200/85">可执行闭环建议</div>
                      <div className="text-2xl font-bold font-mono text-emerald-200 mt-0.5 tabular-nums">
                        {currentPatrol.suggestedActions.filter((a) => a.adopted).length} /{' '}
                        {currentPatrol.suggestedActions.length}
                        <span className="text-xs text-emerald-300/80 ml-1">已闭环</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-400/25 bg-[#071a3c]/80 p-3 text-xs text-sky-100 leading-relaxed">
                    {currentPatrol.summary}
                  </div>

                  {/* Executable Suggestions */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <ShieldAlert size={14} />
                      <span>智能体推荐闭环动作（点击展开可编辑参数并真实写库）</span>
                    </div>
                    <div className="space-y-2">
                      {currentPatrol.suggestedActions.map((sa) => (
                        <div
                          key={sa.id}
                          className="rounded-xl border border-sky-400/25 bg-[#061838]/85 p-2.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${
                                  sa.riskLevel === 'L2'
                                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                                    : 'border-amber-400/55 bg-amber-500/15 text-amber-200'
                                }`}
                              >
                                {sa.riskLevel}
                              </span>
                              <span className="text-xs font-semibold text-white">{sa.title}</span>
                            </div>
                            <p className="text-[11px] text-sky-300/85">{sa.reason}</p>
                          </div>
                          {sa.adopted ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs text-emerald-200">
                              <CheckCircle2 size={12} />
                              <span>已闭环 {sa.adoptedRecordId ?? ''}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveDraft(
                                  buildActionDraftCard({
                                    actionType: sa.actionType,
                                    summary: sa.reason,
                                    defaultValues: sa.params,
                                    patrolReportId: currentPatrol.id,
                                    patrolSuggestionId: sa.id,
                                    riskOverride: sa.riskLevel,
                                  })
                                )
                              }
                              className="dock-btn primary shrink-0"
                            >
                              <span>一键发起闭环</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {activeDraft && (
                      <ActionDraftCardView
                        card={activeDraft}
                        onNavigate={(href) => {
                          if (isValidPlatformRoute(href)) router.push(href);
                        }}
                        onExecuted={() => {
                          void loadPatrol();
                          showToast('巡检建议已确认并真实写入业务台账');
                        }}
                      />
                    )}
                  </div>

                  {/* Detailed Findings */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-cyan-200">全线 8 维扫描风险发现明细</div>
                    <div className="space-y-1.5">
                      {currentPatrol.findings.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-lg border border-sky-400/20 bg-[#05142f]/90 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="space-y-0.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  f.level === '高'
                                    ? 'bg-rose-500/25 text-rose-200'
                                    : f.level === '中'
                                      ? 'bg-amber-500/20 text-amber-200'
                                      : 'bg-sky-500/20 text-sky-200'
                                }`}
                              >
                                {f.level}风险
                              </span>
                              <span className="text-[11px] text-cyan-300">
                                {f.domain} · {f.sectionName}
                              </span>
                              <strong className="text-white">{f.title}</strong>
                            </div>
                            <p className="text-[11px] text-sky-300/85">{f.detail}</p>
                          </div>
                          {isValidPlatformRoute(f.href) && (
                            <button
                              type="button"
                              onClick={() => router.push(f.href)}
                              className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 shrink-0 cursor-pointer"
                            >
                              <span>去处置</span>
                              <ArrowRight size={11} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-sky-300/75 py-8 text-center">
                  暂无巡检简报，请点击左侧「立即巡检」生成全线实时体检报告。
                </div>
              )}
            </GlassPanel>
          </div>
        )}

        {/* TAB 2: Knowledge Base (PG Native RAG) */}
        {tab === 'knowledge' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
            <GlassPanel
              title={`工程规范与应急预案库（${kbDocs.length} 份）`}
              className="lg:col-span-5 flex flex-col min-h-0"
              bodyClassName="space-y-2.5 overflow-y-auto min-h-0"
              headerRight={
                <button
                  type="button"
                  onClick={() => setShowUploadForm((v) => !v)}
                  className="dock-btn primary"
                >
                  <Plus size={12} />
                  <span>{showUploadForm ? '收起表单' : '新增规范'}</span>
                </button>
              }
            >
              {showUploadForm && (
                <form
                  onSubmit={handleUploadKnowledge}
                  className="rounded-xl border border-cyan-400/40 bg-[#071d45]/90 p-3 space-y-2 text-xs"
                >
                  <div className="font-bold text-cyan-200">上传/粘贴工程规范或应急预案（自动按条文切片）</div>
                  <input
                    required
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="文档标题，如《二工区冬季架梁专项安全规程》"
                    className="w-full h-8 px-2.5 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newDocCategory}
                      onChange={(e) =>
                        setNewDocCategory(
                          e.target.value as '施工规范' | '应急预案' | '质量标准' | '安全制度' | '黑土环保'
                        )
                      }
                      className="h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                    >
                      <option value="施工规范">施工规范</option>
                      <option value="应急预案">应急预案</option>
                      <option value="质量标准">质量标准</option>
                      <option value="安全制度">安全制度</option>
                      <option value="黑土环保">黑土环保</option>
                    </select>
                    <input
                      value={newDocCode}
                      onChange={(e) => setNewDocCode(e.target.value)}
                      placeholder="文号/标准号"
                      className="h-8 px-2.5 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                    />
                  </div>
                  <textarea
                    required
                    rows={4}
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    placeholder={'支持按“第1条 ... / 第2条 ...”或 Markdown 标题自动切片，例如：\n第1条 寒区箱梁架设前必须复核支腿水平度...\n第2条 瞬时风速大于10.8m/s停止吊装...'}
                    className="w-full p-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                  />
                  <button type="submit" disabled={uploadingDoc} className="dock-btn primary w-full justify-center">
                    <span>{uploadingDoc ? '正在切片入库...' : '提交并切片写入知识库'}</span>
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {kbDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-xl border border-sky-400/25 bg-[#071a3c]/80 p-3 space-y-1 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-white leading-snug">{doc.title}</strong>
                      {doc.id.startsWith('kb-custom-') && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="text-sky-400 hover:text-rose-300 cursor-pointer shrink-0"
                          title="删除自定义文档"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-sky-300/85">
                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-cyan-200">
                        {doc.category}
                      </span>
                      <span className="font-mono">{doc.docCode}</span>
                      <span>·</span>
                      <span>{doc.chunkCount} 条条款切片</span>
                    </div>
                    <p className="text-[11px] text-sky-200/80">{doc.summary}</p>
                  </div>
                ))}
              </div>
            </GlassPanel>

            <GlassPanel
              title="规范条款实时检索试算（PG 原生 RAG）"
              className="lg:col-span-7 flex flex-col min-h-0"
              bodyClassName="space-y-3 overflow-y-auto min-h-0"
            >
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadKnowledge(kbQuery);
                }}
              >
                <input
                  value={kbQuery}
                  onChange={(e) => setKbQuery(e.target.value)}
                  placeholder="输入关键词测试条文检索，如：强降雨 情报板、张拉 压浆、冬施 温度、黑土地 防尘网..."
                  className="flex-1 h-9 px-3 rounded-lg bg-[#051430] border border-sky-400/40 text-xs text-white outline-none focus:border-cyan-300"
                />
                <button type="submit" className="dock-btn primary">
                  <Search size={13} />
                  <span>检索条款</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {[
                  '强降雨 情报板 无人机',
                  '箱梁 张拉 压浆',
                  '冬季 混凝土 蒸汽养生',
                  '备料 隔离 复检',
                  '黑土地 表土剥离 防尘网',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setKbQuery(q);
                      void loadKnowledge(q);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#08204a] border border-sky-400/30 hover:border-cyan-300 text-[11px] text-sky-200 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {kbSearchResult ? (
                <div className="space-y-2">
                  <div className="text-xs text-cyan-200 font-medium">{kbSearchResult.summary}</div>
                  {kbSearchResult.citations.map((c) => (
                    <div
                      key={c.chunkId}
                      className="rounded-xl border border-cyan-400/30 bg-[#061838]/90 p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/45 font-mono text-[10.5px] text-cyan-200">
                            {c.sectionRef}
                          </span>
                          <strong className="text-white">{c.heading}</strong>
                        </div>
                        <span className="text-[10.5px] font-mono text-sky-300">
                          相关度 {c.score} · {c.docCode}
                        </span>
                      </div>
                      <p className="text-sky-100/90 leading-relaxed">{c.excerpt}</p>
                      <div className="text-[10.5px] text-sky-400">出处：《{c.docTitle}》</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-sky-400/20 bg-[#061838]/60 p-6 text-center text-xs text-sky-300/80">
                  输入关键词或点击上方示例词条，即时验证 PostgreSQL 规范知识库检索命中效果。所有对话中智能体会自动引用这些条文作为研判依据。
                </div>
              )}
            </GlassPanel>
          </div>
        )}

        {/* TAB 3: Long-term Memory */}
        {tab === 'memory' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
            <GlassPanel
              title="新增跨会话长期记忆"
              className="lg:col-span-4 flex flex-col min-h-0"
              bodyClassName="space-y-3"
            >
              <p className="text-xs text-sky-200/85 leading-relaxed">
                启用的记忆将在每次智能体规划与专家推理时自动注入上下文（也可在聊天中直接说“记住：……”自动写入）。
              </p>
              <form onSubmit={handleAddMemory} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newMemScope}
                    onChange={(e) => setNewMemScope(e.target.value as 'user' | 'project')}
                    className="h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                  >
                    <option value="user">个人记忆</option>
                    <option value="project">项目级规则（管理员）</option>
                  </select>
                  <select
                    value={newMemCategory}
                    onChange={(e) =>
                      setNewMemCategory(
                        e.target.value as 'preference' | 'standing_rule' | 'lesson_learned' | 'focus_entity'
                      )
                    }
                    className="h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                  >
                    <option value="preference">个人偏好</option>
                    <option value="standing_rule">常驻规则</option>
                    <option value="focus_entity">重点盯控对象</option>
                    <option value="lesson_learned">历史处置经验</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={4}
                  value={newMemContent}
                  onChange={(e) => setNewMemContent(e.target.value)}
                  placeholder="例如：二工区桥梁示例A与拌合站示例A为本月重点督办对象，汇报时优先给出混凝土冬施温控状态。"
                  className="w-full p-2.5 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white"
                />
                <button type="submit" className="dock-btn primary w-full justify-center">
                  <Plus size={13} />
                  <span>保存至长期记忆</span>
                </button>
              </form>
            </GlassPanel>

            <GlassPanel
              title={`已保存长期记忆（${memories.length} 条）`}
              className="lg:col-span-8 flex flex-col min-h-0"
              bodyClassName="space-y-2 overflow-y-auto min-h-0"
            >
              {memories.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    m.enabled
                      ? 'border-cyan-400/35 bg-[#071c42]/85'
                      : 'border-sky-400/15 bg-[#05122b]/60 opacity-65'
                  }`}
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          m.scope === 'project'
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                            : 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/40'
                        }`}
                      >
                        {m.scope === 'project' ? '项目级' : '个人级'}
                      </span>
                      <span className="text-[10.5px] text-sky-300">{m.category}</span>
                    </div>
                    <p className="text-sky-50 leading-relaxed">{m.content}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleMemory(m)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer ${
                        m.enabled
                          ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                          : 'border-sky-400/30 bg-sky-950/60 text-sky-300'
                      }`}
                    >
                      {m.enabled ? '已启用' : '已停用'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemory(m.id)}
                      className="text-sky-400 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </GlassPanel>
          </div>
        )}

        {/* TAB 4: Agent Run Observability */}
        {tab === 'runs' && (
          <div className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: '累计智能体运行', value: `${runStats.totalRuns} 次`, tone: 'text-cyan-200' },
                { label: '远端大模型规划', value: `${runStats.remoteRuns} 次`, tone: 'text-emerald-200' },
                { label: '本地剧本兜底', value: `${runStats.localRuns} 次`, tone: 'text-sky-200' },
                { label: '待人工确认闭环', value: `${runStats.awaitingApproval} 次`, tone: 'text-amber-200' },
                { label: '平均响应耗时', value: `${runStats.avgDurationMs} ms`, tone: 'text-indigo-200' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-sky-400/25 bg-[#071a3c]/85 px-3 py-2.5"
                >
                  <div className="text-[11px] text-sky-300/85">{s.label}</div>
                  <div className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${s.tone}`}>
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            <GlassPanel
              title="智能体执行实例与步骤轨迹监控"
              className="flex-1 flex flex-col min-h-0"
              bodyClassName="space-y-2 overflow-y-auto min-h-0"
              headerRight={
                <button type="button" onClick={() => void loadRuns()} className="dock-btn">
                  <RefreshCw size={12} />
                  <span>刷新轨迹</span>
                </button>
              }
            >
              {runs.length === 0 ? (
                <div className="text-xs text-sky-300/75 text-center py-8">
                  暂无智能体执行记录，前往「管理研判」或「一线办理」提问后将在此实时记录完整步骤与工具耗时。
                </div>
              ) : (
                runs.map((r) => {
                  const open = expandedRunId === r.id;
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-sky-400/25 bg-[#061736]/85 p-3 text-xs space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedRunId(open ? '' : r.id)}
                        className="w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <Cpu size={13} className="text-cyan-300 shrink-0" />
                          <span className="font-mono text-cyan-200">{r.id}</span>
                          <strong className="text-white truncate max-w-md">{r.goal}</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200 font-mono">
                            {r.engineMode} · {r.modelId}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              r.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : r.status === 'awaiting_approval'
                                  ? 'bg-amber-500/20 text-amber-200'
                                  : 'bg-sky-500/20 text-sky-200'
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="font-mono text-sky-300 inline-flex items-center gap-0.5">
                            <Clock size={10} />
                            {r.durationMs}ms
                          </span>
                        </div>
                      </button>

                      {open && (
                        <div className="pt-2 border-t border-sky-400/20 space-y-1.5">
                          <div className="text-[11px] text-sky-300/85">
                            发起人：{r.userName} · 场景：{r.scenario} · 委派专家：
                            {(r.specialists ?? []).join(', ') || 'default'}
                          </div>
                          {r.steps.map((st) => (
                            <div
                              key={st.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded bg-[#051128] border border-sky-400/15 px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-cyan-300">#{st.stepNo}</span>
                                <span className="text-sky-100">{st.title}</span>
                                <code className="text-[10px] text-sky-400 font-mono">{st.toolName}</code>
                              </div>
                              <div className="flex items-center gap-1.5 font-mono text-[10px]">
                                <span className="text-amber-200">{st.riskLevel}</span>
                                <span className="text-emerald-200">{st.status}</span>
                                <span className="text-sky-400">{st.durationMs}ms</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </GlassPanel>
          </div>
        )}
      </div>
    </section>
  );
}
