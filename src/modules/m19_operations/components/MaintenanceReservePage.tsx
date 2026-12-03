'use client';

import { Archive, ClipboardList, Compass, ShieldAlert } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ReserveBlueprintResponse } from '../OperationsModule';

export function MaintenanceReservePage({ data }: { data: ReserveBlueprintResponse | null }) {
  const f = data?.inheritedFoundation;
  const contracts = data?.maintenanceContracts ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">继承全线底图里程（建设期实存）</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {f?.routeLengthKm ?? 146.8} km
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">{f?.sectionsCount ?? 6} 个责任工区底图</div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">继承结构物编码底座</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
            {f?.bridgesAndInterchanges.mainBridges ?? 26} 桥 / {f?.bridgesAndInterchanges.interchanges ?? 4} 互通
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">
            重点控制性工程节点 {f?.bridgesAndInterchanges.poiNodes ?? 0} 处
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">可延续巡检影像与档案</div>
          <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">
            {f?.inspectionMediaAndReports.uavMediaAssets ?? 0} 份影像 · {f?.inspectionMediaAndReports.uavReports ?? 0} 份报告
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">建设期直接移交运营期检索</div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-dashed border-cyan-400/45 bg-[#07193a]/70">
          <div className="text-[11px] text-cyan-200">运营养护实时病害/工单</div>
          <div className="text-xl font-bold text-slate-400 mt-1 font-mono">—</div>
          <div className="text-[11px] text-amber-200/85 mt-0.5">零虚构数据 · 待北龙对接填充</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {contracts.map((c, idx) => {
          const icons = [Compass, ShieldAlert, ClipboardList, Archive];
          const Icon = icons[idx % icons.length];
          return (
            <GlassPanel
              key={c.id}
              title={c.slotTitle}
              subtitle={c.endpointPath}
              headerRight={<StatusBadge text="预留槽位 · —" tone="muted" />}
            >
              <div className="space-y-2.5 text-xs">
                <p className="text-sky-100 leading-relaxed">{c.slotDesc}</p>
                <div className="p-2.5 rounded-lg bg-[#061838]/85 border border-sky-400/20">
                  <div className="text-[11px] text-cyan-300 font-semibold mb-1">
                    可承接建设期数据基础：
                  </div>
                  <ul className="space-y-1 text-[11.5px] text-sky-200/90 list-disc pl-4">
                    {c.inheritedSources.map((src) => (
                      <li key={src}>{src}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center justify-between text-[11px] text-sky-300/80 pt-1">
                  <span>{c.partnerStatus}</span>
                  <span className="font-mono text-slate-400">当前业务数据：—</span>
                </div>
              </div>
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
