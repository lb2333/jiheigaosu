'use client';

import { Activity, Cpu, Wrench } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { ReserveBlueprintResponse } from '../OperationsModule';

export function ElectromechanicalReservePage({ data }: { data: ReserveBlueprintResponse | null }) {
  const f = data?.inheritedFoundation;
  const contracts = data?.electromechanicalContracts ?? [];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">继承沿线监控点位底座</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {f?.roadsideFacilities.cameras ?? 0} 路
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">来自建设期视频监控目录</div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">继承沿线情报板 VMS 台账</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
            {f?.roadsideFacilities.vmsBoards ?? 0} 块
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">来自建设期信息发布模块</div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">继承气象与雨量监测站</div>
          <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">
            {f?.roadsideFacilities.envStations ?? 0} 处
          </div>
          <div className="text-[11px] text-sky-300/75 mt-0.5">沿线环境与气象感知底座</div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-dashed border-cyan-400/45 bg-[#07193a]/70">
          <div className="text-[11px] text-cyan-200">运营期故障报修与能耗指标</div>
          <div className="text-xl font-bold text-slate-400 mt-1 font-mono">—</div>
          <div className="text-[11px] text-amber-200/85 mt-0.5">零虚构数据 · 待需求调研明确</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {contracts.map((c, idx) => {
          const icons = [Cpu, Activity, Wrench];
          const Icon = icons[idx % icons.length];
          return (
            <GlassPanel
              key={c.id}
              title={c.slotTitle}
              subtitle={c.endpointPath}
              headerRight={<StatusBadge text="接口预留 · —" tone="muted" />}
            >
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                  <Icon size={14} />
                  <span>涵盖范围：监控 / 通信 / 照明 / 情报板</span>
                </div>
                <p className="text-sky-100 leading-relaxed">{c.slotDesc}</p>
                <div className="p-2.5 rounded-lg bg-[#061838]/85 border border-sky-400/20">
                  <div className="text-[11px] text-cyan-300 font-semibold mb-1">
                    建设期延续基础：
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
