'use client';

import { useCallback, useEffect, useState } from 'react';
import { GitCompare, RefreshCw, ShieldCheck } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { SplitImageCompare } from '@/components/ui/SplitImageCompare';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { UavReportDTO } from '../types';

interface SafetyHazardLite {
  id: string;
  sectionId: string;
  location: string;
  description: string;
  owner: string;
  dueDate: string;
  status: string;
  reviewer: string;
}

export function RecheckSubPage({
  activeSectionId,
  onNavigateSafety,
  showToast,
}: {
  activeSectionId: string | null;
  onNavigateSafety: () => void;
  showToast: (msg: string) => void;
}) {
  const [reports, setReports] = useState<UavReportDTO[]>([]);
  const [hazards, setHazards] = useState<SafetyHazardLite[]>([]);
  const [selectedReportId, setSelectedReportId] = useState('');
  const [splitPct, setSplitPct] = useState(50);

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams({ sectionId: activeSectionId ?? 'all' });
    const [repRes, hazRes] = await Promise.all([
      fetch(`/api/v1/m09/reports?${qs.toString()}`),
      fetch(`/api/v1/m04/hazards?${qs.toString()}`),
    ]);
    if (repRes.ok) {
      const rJson = (await repRes.json()) as { reports?: UavReportDTO[] };
      const list = rJson.reports ?? [];
      setReports(list);
      if (list.length && !list.some((r) => r.id === selectedReportId)) {
        setSelectedReportId(list[0].id);
      }
    }
    if (hazRes.ok) {
      const hJson = (await hazRes.json()) as { hazards?: SafetyHazardLite[] };
      setHazards(hJson.hazards ?? []);
    }
  }, [activeSectionId, selectedReportId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sel = reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;
  const linkedHazard = sel ? hazards.find((h) => h.id === sel.hazardId) : null;

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex items-center gap-2 text-xs">
          <GitCompare size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">无人机隐患原位复查与新旧影像对比</span>
          <span className="text-sky-200/80">
            引用安全管理责任人、整改期限与办理状态，按原位置组织复查并关联新旧影像
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="dock-btn primary"
            onClick={onNavigateSafety}
          >
            <ShieldCheck size={13} />
            <span>进入安全闭环台账</span>
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              void loadData();
              showToast('已同步安全台账责任人及复查影像');
            }}
          >
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel title="原位复查任务与关联安全台账" className="lg:col-span-5" bodyClassName="space-y-2">
          {reports.map((r) => (
            <div
              key={r.id}
              onClick={() => setSelectedReportId(r.id)}
              className={`p-3 rounded-lg border cursor-pointer text-xs transition ${
                r.id === sel?.id
                  ? 'border-cyan-300/80 bg-sky-500/20'
                  : 'border-sky-400/25 bg-[#071a3b]/75 hover:border-sky-300/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{r.title}</span>
                <StatusBadge
                  text={r.handleStatus || r.status}
                  tone={r.status === '已归档' ? 'ok' : 'warn'}
                />
              </div>
              <div className="text-[11px] text-sky-200/80 mt-1">
                关联隐患：<span className="font-mono text-cyan-300">{r.hazardId}</span> · {r.location}
              </div>
              <div className="text-[11px] text-sky-300/80 mt-0.5">
                首查 {r.origTime} → 复查 {r.recheckTime}
              </div>
            </div>
          ))}
        </GlassPanel>

        <GlassPanel title="原位置新旧影像卷帘比对与责任信息" className="lg:col-span-7" bodyClassName="space-y-3">
          {sel ? (
            <>
              <div className="h-64 rounded-lg overflow-hidden border border-sky-400/30">
                <SplitImageCompare
                  beforeSrc="/assets/milestone_before.jpg"
                  afterSrc="/assets/milestone_after.jpg"
                  splitPct={splitPct}
                  onSplitChange={setSplitPct}
                  tagText={`原位复查 · ${sel.hazardId}`}
                  captionText={`左侧：首查影像 (${sel.origTime})  |  右侧：复查影像 (${sel.recheckTime})`}
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-[#071a3b]/80 border border-sky-400/20">
                  <div className="text-[11px] text-sky-300">关联隐患编号</div>
                  <div className="font-mono font-bold text-cyan-200 mt-0.5">{sel.hazardId}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#071a3b]/80 border border-sky-400/20">
                  <div className="text-[11px] text-sky-300">整改责任人</div>
                  <div className="font-semibold text-white mt-0.5">{linkedHazard?.owner || '二工区安全专员'}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#071a3b]/80 border border-sky-400/20">
                  <div className="text-[11px] text-sky-300">整改期限</div>
                  <div className="font-mono text-amber-200 mt-0.5">{linkedHazard?.dueDate || sel.reportDate}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#071a3b]/80 border border-sky-400/20">
                  <div className="text-[11px] text-sky-300">安全台账办理状态</div>
                  <div className="font-semibold text-emerald-300 mt-0.5">
                    {linkedHazard?.status || sel.handleStatus}
                  </div>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#061838]/85 border border-sky-400/20 text-xs text-sky-100">
                <div><strong>隐患描述：</strong>{sel.hazardDesc}</div>
                <div className="mt-1"><strong>复查取证结论：</strong>{sel.recheckEvidence}</div>
              </div>
            </>
          ) : null}
        </GlassPanel>
      </div>
    </div>
  );
}
