'use client';

import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Database,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  ActionDraftCard,
  ActionExecutedCard,
  AgentPlanCard,
  KnowledgeCitationCard,
  MemorySavedCard,
} from '@/lib/ai/types';
import { isValidPlatformRoute } from '@/lib/ai/route-catalog';

const RISK_STYLE: Record<'L0' | 'L1' | 'L2', string> = {
  L0: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
  L1: 'border-amber-400/55 bg-amber-500/15 text-amber-200',
  L2: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
};

export function AgentPlanCardView({
  card,
  compact,
}: {
  card: AgentPlanCard;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(!compact && card.steps.length >= 2);
  const doneCount = card.steps.filter((s) => s.status === 'done').length;
  const awaitingCount = card.steps.filter((s) => s.status === 'awaiting_approval').length;

  return (
    <div className="mt-1.5 mb-2 rounded-xl border border-cyan-400/35 bg-[#06183a]/90 p-2.5 text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Cpu size={13} className="text-cyan-300 shrink-0" />
          <span className="font-bold text-cyan-200">智能体规划与专家协同</span>
          <span className="px-1.5 py-0.5 rounded border border-cyan-400/40 bg-cyan-500/15 text-[10px] text-cyan-100">
            {card.primarySpecialistLabel}
          </span>
          {card.specialists.slice(1).map((s) => (
            <span
              key={s.id}
              className="px-1.5 py-0.5 rounded border border-sky-400/35 bg-sky-500/10 text-[10px] text-sky-200"
            >
              +{s.label}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-sky-300 shrink-0">
          <span className="font-mono opacity-80">
            {doneCount}/{card.steps.length} 步
            {awaitingCount > 0 ? ` · ${awaitingCount} 待确认` : ''}
          </span>
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </div>
      </button>

      {expanded && (
        <div className="mt-2 pt-2 border-t border-sky-400/20 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-sky-300/85">
            <span className="font-mono text-cyan-300">{card.runId}</span>
            <span>·</span>
            <span>{card.engineMode === 'remote-llm' ? '远端大模型规划' : '本地同构多步剧本'}</span>
            {card.memoryCount > 0 && (
              <>
                <span>·</span>
                <span>已注入 {card.memoryCount} 条记忆</span>
              </>
            )}
            {card.pageContextLabel && (
              <>
                <span>·</span>
                <span className="text-cyan-200">页面感知：{card.pageContextLabel}</span>
              </>
            )}
          </div>

          <div className="space-y-1">
            {card.steps.map((st) => (
              <div
                key={`${card.runId}-${st.stepNo}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#05122b]/90 border border-sky-400/15 px-2 py-1.5"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      st.status === 'done'
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                        : st.status === 'awaiting_approval'
                          ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                          : 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                    }`}
                  >
                    {st.stepNo}
                  </span>
                  <span className="text-[11px] text-sky-100 truncate">{st.title}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1 py-0.5 rounded border text-[9.5px] font-mono ${RISK_STYLE[st.riskLevel]}`}
                  >
                    {st.riskLevel}
                  </span>
                  {st.durationMs ? (
                    <span className="text-[10px] font-mono text-sky-300/75 inline-flex items-center gap-0.5">
                      <Clock size={10} />
                      {st.durationMs}ms
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ActionDraftCardView({
  card,
  onNavigate,
  onExecuted,
}: {
  card: ActionDraftCard;
  onNavigate: (href: string) => void;
  onExecuted?: (result: ActionExecutedCard) => void;
}) {
  const [values, setValues] = useState<Record<string, string | number | boolean>>({
    ...card.defaultValues,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ActionExecutedCard | null>(null);

  const effectiveRisk: 'L1' | 'L2' =
    card.actionType === 'draft_vms_publish' && Boolean(values.publishImmediately)
      ? 'L2'
      : card.riskLevel;

  async function handleSubmit(approved: boolean) {
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/actions/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: card.actionType,
          approved,
          params: values,
          runId: card.runId,
          patrolReportId: card.patrolReportId,
          patrolSuggestionId: card.patrolSuggestionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || `执行失败（HTTP ${res.status}）`);
        return;
      }
      if (data.result) {
        setResult(data.result);
        onExecuted?.(data.result);
      }
    } catch {
      setErrorMsg('网络异常，未能提交动作确认请求');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return <ActionExecutedCardView card={result} onNavigate={onNavigate} />;
  }

  const isL2 = effectiveRisk === 'L2';

  return (
    <div
      className={`mt-2 rounded-xl border p-3 text-xs space-y-2.5 ${
        isL2
          ? 'border-rose-400/60 bg-[#2a101b]/90'
          : 'border-amber-400/55 bg-[#24190c]/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1.5 font-bold ${
            isL2 ? 'text-rose-200' : 'text-amber-200'
          }`}
        >
          <ShieldAlert size={14} />
          <span>{card.actionLabel}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-bold ${RISK_STYLE[effectiveRisk]}`}
          >
            {effectiveRisk} {isL2 ? '高危强确认' : '草稿/派单确认'}
          </span>
          <span className="text-[10px] font-mono text-sky-300/80">{card.targetTable}</span>
        </div>
      </div>

      <p className="text-[11.5px] text-sky-100 leading-relaxed">{card.summary}</p>
      <div
        className={`rounded-lg px-2.5 py-1.5 text-[11px] border ${
          isL2
            ? 'border-rose-400/35 bg-rose-950/50 text-rose-100'
            : 'border-amber-400/30 bg-amber-950/40 text-amber-100/90'
        }`}
      >
        {card.impactNotice}
      </div>

      {/* Editable Parameter Form */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
        {card.fields.map((field) => {
          const val = values[field.key];
          if (field.type === 'checkbox') {
            return (
              <label
                key={field.key}
                className="sm:col-span-2 flex items-center gap-2 rounded-lg border border-sky-400/25 bg-[#061634]/80 px-2.5 py-1.5 text-[11.5px] text-amber-100 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                  }
                  className="accent-amber-400"
                />
                <span>{field.label}</span>
              </label>
            );
          }

          return (
            <label
              key={field.key}
              className={`flex flex-col gap-1 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}
            >
              <span className="text-[10.5px] text-sky-200/90">
                {field.label}
                {field.required ? <span className="text-rose-300 ml-0.5">*</span> : null}
              </span>
              {field.type === 'select' ? (
                <select
                  value={String(val ?? field.options?.[0]?.value ?? '')}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white outline-none focus:border-cyan-300"
                >
                  {(field.options ?? []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  rows={2}
                  value={String(val ?? '')}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  className="px-2 py-1.5 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white outline-none focus:border-cyan-300 resize-none"
                />
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={String(val ?? '')}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      [field.key]: field.type === 'number' ? Number(e.target.value) : e.target.value,
                    }))
                  }
                  className="h-8 px-2 rounded-lg bg-[#051430] border border-sky-400/35 text-xs text-white outline-none focus:border-cyan-300"
                />
              )}
            </label>
          );
        })}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-400/55 bg-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-100">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
              isL2
                ? 'border-rose-300/70 bg-rose-600/85 hover:bg-rose-500'
                : 'border-emerald-400/65 bg-emerald-600/85 hover:bg-emerald-500'
            }`}
          >
            <CheckCircle2 size={13} />
            <span>{submitting ? '正在事务写库...' : isL2 ? '二次确认并下发执行' : '确认写入业务台账'}</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-950/75 hover:bg-sky-900 px-3 py-1.5 text-xs text-sky-200 cursor-pointer disabled:opacity-50"
          >
            <XCircle size={13} />
            <span>取消</span>
          </button>
        </div>
        {isValidPlatformRoute(card.jumpHref) && (
          <button
            type="button"
            onClick={() => onNavigate(card.jumpHref)}
            className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            <span>查看目标台账</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ActionExecutedCardView({
  card,
  onNavigate,
}: {
  card: ActionExecutedCard;
  onNavigate: (href: string) => void;
}) {
  const executed = card.status === 'executed';
  return (
    <div
      className={`mt-2 rounded-xl border p-3 text-xs space-y-2 ${
        executed
          ? 'border-emerald-400/55 bg-emerald-950/45'
          : 'border-sky-400/30 bg-[#081a38]/85'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1.5 font-bold ${
            executed ? 'text-emerald-200' : 'text-sky-200'
          }`}
        >
          {executed ? <ShieldCheck size={14} /> : <XCircle size={14} />}
          <span>{executed ? `闭环已真实落库 · ${card.actionLabel}` : `已取消 · ${card.actionLabel}`}</span>
        </div>
        {card.recordId && (
          <span className="px-2 py-0.5 rounded bg-[#051530] border border-emerald-400/45 font-mono text-[10.5px] text-emerald-200">
            单号 {card.recordId}
          </span>
        )}
      </div>

      <p className="text-[11.5px] text-sky-100 leading-relaxed">{card.message}</p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-sky-400/20 text-[10.5px] text-sky-300/85">
        <span className="inline-flex items-center gap-1">
          <Database size={11} className="text-cyan-400" />
          <span>
            落库表：{card.affectedTables.join(' / ') || '无写入'} · 操作人：{card.operator ?? '系统'} ·{' '}
            {card.executedAt}
          </span>
        </span>
        {executed && isValidPlatformRoute(card.jumpHref) && (
          <button
            type="button"
            onClick={() => onNavigate(card.jumpHref)}
            className="inline-flex items-center gap-1 rounded-md border border-cyan-400/50 bg-cyan-500/15 hover:bg-cyan-500/25 px-2 py-0.5 text-[11px] text-cyan-200 cursor-pointer"
          >
            <FileCheck2 size={11} />
            <span>{card.jumpLabel}</span>
            <ArrowRight size={11} />
          </button>
        )}
      </div>
    </div>
  );
}

export function KnowledgeCitationCardView({
  card,
  onNavigate,
}: {
  card: KnowledgeCitationCard;
  onNavigate: (href: string) => void;
}) {
  return (
    <div className="mt-2 rounded-xl border border-indigo-400/40 bg-[#081a42]/90 p-3 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-indigo-200">
          <BookOpen size={14} className="text-cyan-300" />
          <span>工程规范与应急预案条款依据（RAG）</span>
        </div>
        <span className="text-[10.5px] text-sky-300/85">命中 {card.totalHits} 条</span>
      </div>

      <p className="text-[11.5px] text-sky-100/90">{card.summary}</p>

      {card.citations.length > 0 && (
        <div className="space-y-1.5">
          {card.citations.map((c) => (
            <div
              key={c.chunkId}
              className="rounded-lg border border-sky-400/20 bg-[#05122b]/90 p-2 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-mono text-cyan-200">
                    {c.sectionRef}
                  </span>
                  <strong className="text-[11.5px] text-white">{c.heading}</strong>
                </div>
                <span className="text-[10px] text-sky-300/80 font-mono">{c.docCode}</span>
              </div>
              <div className="text-[11px] text-sky-200/90 leading-relaxed">{c.excerpt}</div>
              <div className="text-[10px] text-sky-400/80">
                出处：《{c.docTitle}》 · {c.category}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-sky-400/20 text-[10.5px] text-sky-300/80">
        <span className="inline-flex items-center gap-1">
          <Database size={11} className="text-cyan-400" />
          <span>数据溯源：PostgreSQL 规范知识库 · {card._evidence.queriedAt}</span>
        </span>
        <button
          type="button"
          onClick={() => onNavigate('/ai/center')}
          className="text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <span>管理规范库</span>
          <ArrowRight size={11} />
        </button>
      </div>
    </div>
  );
}

export function MemorySavedCardView({
  card,
  onNavigate,
}: {
  card: MemorySavedCard;
  onNavigate: (href: string) => void;
}) {
  return (
    <div className="mt-2 rounded-xl border border-emerald-400/45 bg-emerald-950/35 p-2.5 text-xs space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-200">
          <Brain size={13} />
          <span>已写入长期记忆（{card.scope === 'project' ? '项目级' : '个人级'}）</span>
        </span>
        <button
          type="button"
          onClick={() => onNavigate('/ai/center')}
          className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <Sparkles size={11} />
          <span>在智能体中心管理</span>
        </button>
      </div>
      <div className="rounded bg-[#05152f] border border-emerald-400/25 px-2.5 py-1.5 text-sky-100">
        {card.content}
      </div>
    </div>
  );
}
