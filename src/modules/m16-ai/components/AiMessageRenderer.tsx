'use client';

import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Navigation,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { UIMessage } from 'ai';
import type {
  ActionDraftCard,
  ActionExecutedCard,
  AgentPlanCard,
  AiEvidence,
  AiStructuredCard,
  DeviceControlPendingPayload,
  DeviceControlResultCard,
  DomainDataCard,
  ExhibitionTourCard,
  KnowledgeCitationCard,
  MemorySavedCard,
  NavigationCard,
  PanoramaCard,
  SmartAlertsCard,
  SpecialAnalysisCard,
  TodoPushedCard,
  WorkflowGuideCard,
} from '@/lib/ai/types';
import { isValidPlatformRoute } from '@/lib/ai/route-catalog';
import {
  ActionDraftCardView,
  ActionExecutedCardView,
  AgentPlanCardView,
  KnowledgeCitationCardView,
  MemorySavedCardView,
} from './AgentCards';

const TONE_BADGE: Record<'ok' | 'warn' | 'info' | 'danger', string> = {
  ok: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  warn: 'border-amber-400/55 bg-amber-500/15 text-amber-200',
  info: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
  danger: 'border-rose-400/60 bg-rose-500/20 text-rose-200',
};

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-cyan-200">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-[#06183a] px-1.5 py-0.5 text-[11px] font-mono text-cyan-300 border border-sky-400/25"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return tok;
  });
}

function SafeMarkdownText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1 text-[13px] leading-relaxed text-sky-50">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith('### ')) {
          return (
            <div key={idx} className="text-xs font-bold text-cyan-300 pt-1">
              {renderInlineMarkdown(trimmed.slice(4))}
            </div>
          );
        }
        if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          return (
            <div key={idx} className="text-sm font-bold text-white pt-1">
              {renderInlineMarkdown(trimmed.replace(/^#+\s*/, ''))}
            </div>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="text-cyan-400 mt-0.5">•</span>
              <span className="flex-1">{renderInlineMarkdown(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

function EvidenceFooter({ evidence }: { evidence?: AiEvidence }) {
  if (!evidence) return null;
  return (
    <div className="mt-2 pt-1.5 border-t border-sky-400/20 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-sky-300/80">
      <span className="inline-flex items-center gap-1">
        <Database size={11} className="text-cyan-400" />
        <span>
          数据溯源：{evidence.sources.slice(0, 4).join(' / ')}
          {evidence.sources.length > 4 ? ` 等${evidence.sources.length}表` : ''}
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        {evidence.coverage !== 'connected' && (
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200">
            {evidence.missingNote || '部分指标尚未回传'}
          </span>
        )}
        <span className="tabular-nums opacity-80">
          {evidence.recordCount} 条 · {evidence.queriedAt}
        </span>
      </span>
    </div>
  );
}

export interface AiRendererActions {
  onNavigate: (href: string) => void;
  onFlyCesium: (targetType: 'overview' | 'section' | 'poi' | 'roamingStation', targetId: string, label: string) => void;
  onSpeakText?: (text: string) => void;
  onApproveTool?: (approvalId: string, approved: boolean) => void;
  onAskPrompt?: (prompt: string) => void;
  compact?: boolean;
}

function PendingGateCard({
  payload,
  onNavigate,
}: {
  payload: DeviceControlPendingPayload;
  onNavigate: (href: string) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [settled, setSettled] = useState<DeviceControlResultCard | TodoPushedCard | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function submitDecision(approved: boolean) {
    if (submitting || settled) return;
    setSubmitting(true);
    setErrMsg(null);
    try {
      const reqBody =
        payload.actionKind === 'todo_push' && payload.todoDraft
          ? {
              actionKind: 'todo_push',
              approved,
              title: payload.todoDraft.title,
              sectionName: payload.todoDraft.sectionName,
              dueDate: payload.todoDraft.dueDate,
              category: payload.todoDraft.category,
              statusTone: payload.todoDraft.statusTone,
            }
          : {
              actionKind: 'device_control',
              approved,
              deviceType: payload.deviceType ?? 'uav_patrol',
              targetId: payload.targetId,
              targetName: payload.targetName,
              commandSummary: payload.commandSummary,
              parameters: payload.parameters,
              sectionId: payload.sectionId,
            };

      const res = await fetch('/api/ai/device-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqBody),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrMsg(json.error || `执行失败（HTTP ${res.status}）`);
        return;
      }
      if (json.result) {
        setSettled(json.result as DeviceControlResultCard | TodoPushedCard);
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : '网络异常');
    } finally {
      setSubmitting(false);
    }
  }

  if (settled) {
    return <SettledControlCard card={settled} onNavigate={onNavigate} />;
  }

  return (
    <div className="mt-2 rounded-xl border border-amber-400/65 bg-gradient-to-b from-[#2b1d0d]/90 to-[#14172b]/95 p-3 text-xs">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
          <ShieldAlert size={14} className="text-amber-300" />
          <span>安全可控门禁 · 等待人工确认</span>
        </span>
        <span className="px-2 py-0.5 rounded-full border border-amber-400/50 bg-amber-500/20 text-amber-200 text-[10.5px]">
          未确认前绝不执行
        </span>
      </div>
      <div className="text-white font-semibold mb-1">{payload.commandSummary}</div>
      <div className="text-sky-200/90 mb-2">目标对象：{payload.targetName}</div>
      <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#061530]/80 border border-sky-400/20 p-2 mb-2 text-[11px]">
        {Object.entries(payload.parameters).map(([k, v]) => (
          <div key={k} className="truncate">
            <span className="text-sky-400">{k}: </span>
            <span className="text-sky-100 font-mono">{String(v)}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-amber-200/90 mb-2.5">{payload.impactNotice}</p>
      {errMsg && (
        <div className="mb-2 rounded border border-rose-400/50 bg-rose-500/15 px-2 py-1 text-rose-200">
          {errMsg}
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={submitting}
          onClick={() => submitDecision(true)}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/65 bg-emerald-600/80 hover:bg-emerald-500/85 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
        >
          <CheckCircle2 size={13} />
          <span>{submitting ? '提交中...' : '确认执行'}</span>
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => submitDecision(false)}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-950/70 hover:border-rose-400/60 px-3 py-1.5 text-xs text-sky-200 cursor-pointer disabled:opacity-60"
        >
          <XCircle size={13} />
          <span>拒绝取消</span>
        </button>
      </div>
      <EvidenceFooter evidence={payload._evidence} />
    </div>
  );
}

function SettledControlCard({
  card,
  onNavigate,
}: {
  card: DeviceControlResultCard | TodoPushedCard;
  onNavigate: (href: string) => void;
}) {
  const isOk = card.status === 'executed';
  return (
    <div
      className={`mt-2 rounded-xl border p-3 text-xs ${
        isOk
          ? 'border-emerald-400/55 bg-emerald-950/35'
          : 'border-slate-400/40 bg-slate-900/50'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className={`inline-flex items-center gap-1.5 font-bold ${isOk ? 'text-emerald-200' : 'text-slate-300'}`}>
          {isOk ? <ShieldCheck size={14} /> : <XCircle size={14} />}
          <span>{isOk ? '已人工确认执行 · 已记审计日志' : '指令已人工取消'}</span>
        </span>
        {'executedAt' in card && card.executedAt && (
          <span className="text-[10.5px] text-emerald-300/85 tabular-nums">{card.executedAt}</span>
        )}
      </div>
      <p className="text-sky-100 leading-relaxed mb-2">{card.message}</p>
      {isOk && card.jumpHref && isValidPlatformRoute(card.jumpHref) && (
        <button
          type="button"
          onClick={() => onNavigate(card.jumpHref)}
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
        >
          <span>{card.jumpLabel}</span>
          <ArrowRight size={12} />
        </button>
      )}
      <EvidenceFooter evidence={card._evidence} />
    </div>
  );
}

function StructuredCardView({
  card,
  actions,
}: {
  card: AiStructuredCard;
  actions: AiRendererActions;
}) {
  const safeNav = (href: string) => {
    if (isValidPlatformRoute(href)) actions.onNavigate(href);
  };

  switch (card.cardType) {
    case 'domain_data': {
      const c = card as DomainDataCard;
      return (
        <div className="mt-2 rounded-xl border border-cyan-400/35 bg-[#061838]/90 p-3 text-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-bold text-cyan-200">{c.domainLabel} · {c.scopeLabel}</span>
            <button
              type="button"
              onClick={() => safeNav(c.jumpHref)}
              className="inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-white cursor-pointer"
            >
              <span>{c.jumpLabel}</span>
              <ArrowRight size={11} />
            </button>
          </div>
          {c.kpis.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2">
              {c.kpis.map((k) => (
                <div key={k.label} className="rounded-lg bg-[#09234f]/85 border border-sky-400/25 px-2 py-1.5">
                  <div className="text-[10.5px] text-sky-300/80 truncate">{k.label}</div>
                  <div className="text-xs font-bold text-white tabular-nums mt-0.5">{k.value}</div>
                </div>
              ))}
            </div>
          )}
          {c.rows.length > 0 && (
            <div className="space-y-1">
              {c.rows.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#082047]/70 border border-sky-400/20 px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-sky-100 font-medium truncate">{r.title}</div>
                    <div className="text-[10.5px] text-sky-300/75 truncate">{r.meta}</div>
                  </div>
                  <span className={`shrink-0 px-1.5 py-0.5 rounded border text-[10.5px] ${TONE_BADGE[r.tone ?? 'info']}`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'panorama': {
      const c = card as PanoramaCard;
      return (
        <div className="mt-2 rounded-xl border border-cyan-400/45 bg-[#06193b]/95 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div>
              <div className="font-bold text-cyan-200 text-[13px]">跨模块对象全景穿透 · {c.targetLabel}</div>
              <div className="text-[11px] text-sky-300/85">关联桩号：{c.stake || '全段'}</div>
            </div>
            {c.cesiumTarget && (
              <button
                type="button"
                onClick={() =>
                  actions.onFlyCesium(
                    c.cesiumTarget!.targetType,
                    c.cesiumTarget!.targetId,
                    c.cesiumTarget!.label
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
              >
                <Navigation size={11} />
                <span>飞抵三维视角</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {c.dimensions.map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => safeNav(d.href)}
                className="text-left rounded-lg border border-sky-400/25 bg-[#092452]/80 hover:border-cyan-300/65 p-2 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] font-semibold text-sky-200">{d.label}</span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] ${TONE_BADGE[d.tone]}`}>
                    {d.status}
                  </span>
                </div>
                <div className="text-[11.5px] font-medium text-white truncate">{d.headline}</div>
                <div className="text-[10.5px] text-sky-300/80 mt-0.5 line-clamp-2">{d.detail}</div>
              </button>
            ))}
          </div>
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'smart_alerts': {
      const c = card as SmartAlertsCard;
      return (
        <div className="mt-2 rounded-xl border border-amber-400/45 bg-[#071836]/95 p-3 text-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-200">
              <AlertTriangle size={14} className="text-amber-300" />
              <span>智能预警汇总 · {c.scopeLabel}（共 {c.totalCount} 项 / 高优先 {c.highCount} 项）</span>
            </span>
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {c.items.map((it) => (
              <div
                key={`${it.domain}-${it.id}`}
                className="rounded-lg border border-sky-400/25 bg-[#09224d]/85 p-2 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                        it.level === '高'
                          ? TONE_BADGE.danger
                          : it.level === '中'
                            ? TONE_BADGE.warn
                            : TONE_BADGE.info
                      }`}
                    >
                      {it.level}级 · {it.domain}
                    </span>
                    <span className="font-semibold text-white truncate">{it.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => safeNav(it.actionHref)}
                    className="shrink-0 inline-flex items-center gap-1 rounded border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10.5px] text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                  >
                    <span>{it.actionLabel}</span>
                    <ArrowRight size={10} />
                  </button>
                </div>
                <div className="text-[11px] text-sky-200/90">{it.reason}</div>
                <div className="text-[10.5px] text-sky-300/75 flex flex-wrap gap-3">
                  <span>工区：{it.sectionName}</span>
                  <span>责任主体：{it.owner}</span>
                  <span>时限：{it.dueDate}</span>
                </div>
              </div>
            ))}
          </div>
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'special_analysis': {
      const c = card as SpecialAnalysisCard;
      return (
        <div className="mt-2 rounded-xl border border-cyan-400/45 bg-[#06193b]/95 p-3 text-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-200 text-[13px]">
              <Sparkles size={14} className="text-cyan-300" />
              <span>{c.topicTitle} · {c.scopeLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => safeNav(c.jumpHref)}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
            >
              <span>{c.jumpLabel}</span>
              <ArrowRight size={11} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2.5">
            {c.metrics.map((m) => (
              <div key={m.label} className="rounded-lg bg-[#09234f]/85 border border-sky-400/25 p-2">
                <div className="text-[10.5px] text-sky-300/80 truncate">{m.label}</div>
                <div className="text-xs font-bold text-white tabular-nums mt-0.5">{m.value}</div>
                {typeof m.pct === 'number' && (
                  <div className="mt-1 h-1.5 rounded-full bg-sky-950 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        m.status === 'ok' ? 'bg-emerald-400' : m.status === 'warn' ? 'bg-amber-400' : 'bg-rose-400'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, m.pct))}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="rounded-lg border border-emerald-400/35 bg-emerald-950/25 p-2">
              <div className="font-semibold text-emerald-300 mb-1">好在哪（亮点与标杆）</div>
              <ul className="space-y-1 text-sky-100">
                {c.highlights.map((h, i) => <li key={i}>• {h}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-amber-400/35 bg-amber-950/25 p-2">
              <div className="font-semibold text-amber-300 mb-1">差在哪（短板与波动）</div>
              <ul className="space-y-1 text-sky-100">
                {c.weaknesses.map((w, i) => <li key={i}>• {w}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-sky-400/30 bg-sky-950/40 p-2">
              <div className="font-semibold text-cyan-300 mb-1">原因是什么（根因定位）</div>
              <ul className="space-y-1 text-sky-100">
                {c.rootCauses.map((r, i) => <li key={i}>• {r}</li>)}
              </ul>
            </div>
            <div className="rounded-lg border border-blue-400/35 bg-blue-950/35 p-2">
              <div className="font-semibold text-sky-200 mb-1">下一步处置建议</div>
              <ul className="space-y-1 text-sky-100">
                {c.recommendations.map((rec, i) => <li key={i}>• {rec}</li>)}
              </ul>
            </div>
          </div>
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'exhibition_tour': {
      const c = card as ExhibitionTourCard;
      return (
        <div className="mt-2 rounded-xl border border-cyan-400/45 bg-[#06193b]/95 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="font-bold text-cyan-200 text-[13px]">{c.themeTitle}</span>
            {actions.onSpeakText && (
              <button
                type="button"
                onClick={() =>
                  actions.onSpeakText!(
                    c.scenes.map((s) => `第${s.sceneNo}幕，${s.title}。${s.narration}`).join(' ')
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
              >
                <Volume2 size={12} />
                <span>一键全程语音导览</span>
              </button>
            )}
          </div>
          <div className="space-y-2">
            {c.scenes.map((sc) => (
              <div
                key={sc.sceneNo}
                className="rounded-lg border border-sky-400/25 bg-[#09234f]/85 p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <div className="font-semibold text-white">
                    第 {sc.sceneNo} 幕 · {sc.title}{' '}
                    <span className="text-[10.5px] font-mono text-cyan-300">({sc.stake})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {actions.onSpeakText && (
                      <button
                        type="button"
                        onClick={() => actions.onSpeakText!(sc.narration)}
                        className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-950/80 px-2 py-0.5 text-[10.5px] text-sky-200 hover:border-cyan-300 cursor-pointer"
                      >
                        <Volume2 size={10} />
                        <span>朗读</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        actions.onFlyCesium(
                          sc.cesiumTarget.targetType,
                          sc.cesiumTarget.targetId,
                          sc.cesiumTarget.label
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10.5px] text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      <Navigation size={10} />
                      <span>切换视角</span>
                    </button>
                  </div>
                </div>
                <p className="text-sky-100 leading-relaxed mb-1.5">{sc.narration}</p>
                <div className="flex flex-wrap gap-1.5">
                  {sc.keyStats.map((st) => (
                    <span
                      key={st}
                      className="px-2 py-0.5 rounded bg-[#051430] border border-sky-400/25 text-[10.5px] text-cyan-200"
                    >
                      {st}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'workflow_guide': {
      const c = card as WorkflowGuideCard;
      return (
        <div className="mt-2 rounded-xl border border-sky-400/45 bg-[#06193b]/95 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-200 text-[13px]">
              <ClipboardCheck size={14} className="text-cyan-300" />
              <span>{c.workflowTitle}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {c.canPushTodo && actions.onAskPrompt && (
                <button
                  type="button"
                  onClick={() => actions.onAskPrompt!(`推送待办 ${c.workflowTitle}待处理事项`)}
                  className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  推送至重点待办
                </button>
              )}
              <button
                type="button"
                onClick={() => safeNav(c.jumpHref)}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-0.5 text-[11px] text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
              >
                <span>{c.jumpLabel}</span>
                <ArrowRight size={11} />
              </button>
            </div>
          </div>
          <div className="space-y-1.5 mb-2.5">
            {c.steps.map((st) => (
              <div key={st.step} className="flex items-start gap-2 rounded-lg bg-[#09234f]/75 border border-sky-400/20 p-2">
                <span className="shrink-0 w-5 h-5 rounded-full bg-cyan-500/25 border border-cyan-300/60 text-cyan-200 font-bold flex items-center justify-center text-[11px]">
                  {st.step}
                </span>
                <div>
                  <div className="font-semibold text-white">{st.title}</div>
                  <div className="text-[11px] text-sky-200/85">{st.desc}</div>
                </div>
              </div>
            ))}
          </div>
          {c.pendingItems.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] text-sky-300 font-semibold">当前关联待处理单据：</div>
              {c.pendingItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded bg-[#051531]/85 border border-sky-400/20 px-2 py-1"
                >
                  <span className="truncate text-sky-100">{it.id} · {it.title}</span>
                  <span className="shrink-0 text-[10.5px] text-amber-200">{it.status} · {it.dueDate}</span>
                </div>
              ))}
            </div>
          )}
          <EvidenceFooter evidence={c._evidence} />
        </div>
      );
    }

    case 'agent_plan':
      return <AgentPlanCardView card={card as AgentPlanCard} compact={actions.compact} />;

    case 'action_draft':
      return <ActionDraftCardView card={card as ActionDraftCard} onNavigate={safeNav} />;

    case 'action_executed':
      return <ActionExecutedCardView card={card as ActionExecutedCard} onNavigate={safeNav} />;

    case 'knowledge_citation':
      return <KnowledgeCitationCardView card={card as KnowledgeCitationCard} onNavigate={safeNav} />;

    case 'memory_saved':
      return <MemorySavedCardView card={card as MemorySavedCard} onNavigate={safeNav} />;

    case 'device_control_pending':
      return <PendingGateCard payload={card as DeviceControlPendingPayload} onNavigate={safeNav} />;

    case 'device_control':
    case 'todo_pushed':
      return <SettledControlCard card={card as DeviceControlResultCard | TodoPushedCard} onNavigate={safeNav} />;

    case 'navigation': {
      const c = card as NavigationCard;
      return (
        <div className="mt-2 rounded-xl border border-cyan-400/45 bg-[#08224d]/90 p-2.5 text-xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-cyan-200 truncate">已校验目标页面：{c.label}</div>
            <div className="text-[11px] text-sky-300/80 font-mono truncate">{c.href}</div>
          </div>
          <button
            type="button"
            onClick={() => safeNav(c.href)}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-cyan-300/65 bg-gradient-to-b from-sky-500 to-blue-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer hover:brightness-110"
          >
            <span>立即打开</span>
            <ArrowRight size={12} />
          </button>
        </div>
      );
    }

    case 'cesium_fly':
      return (
        <div className="mt-2 rounded-lg border border-cyan-400/35 bg-cyan-950/40 px-2.5 py-1.5 text-[11px] text-cyan-200 flex items-center justify-between gap-2">
          <span>已同步三维沙盘视角：{card.label}</span>
          <button
            type="button"
            onClick={() => actions.onFlyCesium(card.targetType, card.targetId, card.label)}
            className="inline-flex items-center gap-1 text-cyan-300 hover:text-white cursor-pointer"
          >
            <Navigation size={11} />
            <span>再次飞抵</span>
          </button>
        </div>
      );

    default:
      return null;
  }
}

export function AiMessageRenderer({
  message,
  actions,
}: {
  message: UIMessage;
  actions: AiRendererActions;
}) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`${actions.compact ? 'max-w-[94%]' : 'max-w-[90%]'} rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed border ${
          isUser
            ? 'bg-gradient-to-b from-blue-600/85 to-blue-700/85 border-sky-300/60 text-white'
            : 'bg-[#0b2a5c]/88 border-cyan-400/35 text-sky-50'
        }`}
      >
        {message.parts.map((part, i) => {
          if (part.type === 'text') {
            if (!part.text.trim()) return null;
            return isUser ? (
              <div key={`${message.id}-${i}`} className="whitespace-pre-wrap">
                {part.text}
              </div>
            ) : (
              <SafeMarkdownText key={`${message.id}-${i}`} text={part.text} />
            );
          }

          if (part.type.startsWith('tool-') || part.type === 'dynamic-tool') {
            const p = part as unknown as {
              type: string;
              toolCallId?: string;
              toolName?: string;
              state?: string;
              input?: Record<string, unknown>;
              output?: unknown;
              errorText?: string;
              approval?: { id: string; approved?: boolean; isAutomatic?: boolean; reason?: string };
            };

            const toolName = p.toolName || p.type.replace(/^tool-/, '');

            // Native AI SDK v7 Human-in-the-Loop Tool Approval Gate
            if (p.state === 'approval-requested' && p.approval && !p.approval.isAutomatic) {
              return (
                <div
                  key={`${message.id}-${i}`}
                  className="mt-2 rounded-xl border border-amber-400/65 bg-[#261a0c]/90 p-3 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-bold text-amber-200 mb-1">
                    <ShieldAlert size={14} />
                    <span>高危指令人工确认门禁（{toolName}）</span>
                  </div>
                  {p.approval.reason && (
                    <p className="text-amber-100/90 mb-2">{p.approval.reason}</p>
                  )}
                  {p.input && (
                    <div className="rounded bg-[#061530]/80 border border-sky-400/20 p-2 mb-2 font-mono text-[11px] text-sky-100 overflow-x-auto">
                      {JSON.stringify(p.input, null, 2)}
                    </div>
                  )}
                  {actions.onApproveTool && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => actions.onApproveTool!(p.approval!.id, true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/65 bg-emerald-600/80 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 size={13} />
                        <span>确认执行</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => actions.onApproveTool!(p.approval!.id, false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-950/75 px-3 py-1.5 text-xs text-sky-200 cursor-pointer"
                      >
                        <XCircle size={13} />
                        <span>拒绝取消</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            if (p.state === 'output-denied') {
              return (
                <div
                  key={`${message.id}-${i}`}
                  className="mt-2 rounded-lg border border-slate-400/40 bg-slate-900/50 px-2.5 py-2 text-xs text-slate-200"
                >
                  工具「{toolName}」已被拒绝或无权限执行。
                </div>
              );
            }

            if (p.output && typeof p.output === 'object' && 'cardType' in p.output) {
              return (
                <StructuredCardView
                  key={`${message.id}-${i}`}
                  card={p.output as AiStructuredCard}
                  actions={actions}
                />
              );
            }

            // Legacy / generic tool output rendering (compact badge instead of raw JSON dump)
            if (p.output && typeof p.output === 'object') {
              return (
                <div
                  key={`${message.id}-${i}`}
                  className="mt-1.5 rounded-lg border border-cyan-400/30 bg-[#061838]/85 px-2.5 py-1.5 text-[11px] text-cyan-200 flex items-center justify-between"
                >
                  <span>已检索工程台账工具：{toolName}</span>
                  <span className="text-emerald-300">已完成</span>
                </div>
              );
            }

            return (
              <div
                key={`${message.id}-${i}`}
                className="mt-1.5 rounded-lg border border-sky-400/25 bg-[#061838]/75 px-2.5 py-1 text-[11px] text-sky-300"
              >
                正在调用工程工具：{toolName}...
              </div>
            );
          }

          return null;
        })}
      </div>
    </div>
  );
}
