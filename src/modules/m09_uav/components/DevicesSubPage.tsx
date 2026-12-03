'use client';

import { useCallback, useEffect, useState } from 'react';
import { BatteryCharging, Cpu, Radio, RefreshCw, ShieldCheck } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { UavFleetDTO, UavHangarDTO } from '../types';

export function DevicesSubPage({
  activeSectionId,
  showToast,
}: {
  activeSectionId: string | null;
  showToast: (msg: string) => void;
}) {
  const [hangars, setHangars] = useState<UavHangarDTO[]>([]);
  const [fleet, setFleet] = useState<UavFleetDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (activeSectionId) qs.set('sectionId', activeSectionId);
      const res = await fetch(`/api/v1/m09/overview?${qs.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        hangars?: UavHangarDTO[];
        fleet?: UavFleetDTO[];
      };
      setHangars(json.hangars ?? []);
      setFleet(json.fleet ?? []);
    } finally {
      setLoading(false);
    }
  }, [activeSectionId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const onlineHangars = hangars.filter((h) => h.status === '在线').length;
  const readyDrones = fleet.filter((f) => f.status !== '离线维护').length;

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex items-center gap-2 text-xs">
          <Cpu size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">无人机设备资源档案</span>
          <span className="text-sky-200/80">机巢与无人机部署位置、所属工区、在线电量、通信气象与维保记录</span>
        </div>
        <button
          type="button"
          className="dock-btn"
          onClick={() => {
            void loadData();
            showToast('已刷新无人机机巢与设备资源状态');
          }}
        >
          <RefreshCw size={12} />
          <span>刷新状态</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">沿线无人值守机巢</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {onlineHangars} / {hangars.length} <span className="text-xs text-emerald-300">在线</span>
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">在编巡检无人机</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
            {readyDrones} / {fleet.length} <span className="text-xs text-sky-200">可用</span>
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">平均电池健康电量</div>
          <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">
            {fleet.length
              ? Math.round(fleet.reduce((s, d) => s + d.battery, 0) / fleet.length)
              : 0}
            %
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">图传及气象适飞环境</div>
          <div className="text-xl font-bold text-sky-100 mt-1">4G/5G 双链正常</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel title="自动机巢部署档案" className="lg:col-span-5" bodyClassName="space-y-2.5">
          {loading ? (
            <div className="text-xs text-sky-200/75 py-6 text-center">正在加载机巢档案...</div>
          ) : (
            hangars.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-lg border border-sky-400/25 bg-[#071a3b]/75 space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{h.name} ({h.id})</span>
                  <StatusBadge text={h.status} tone={h.status === '在线' ? 'ok' : 'warn'} />
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11.5px] text-sky-200/85">
                  <span>舱内温度：{h.temp}</span>
                  <span>备电状态：{h.batterySlot}</span>
                  <span>经度：{h.lon.toFixed(4)}</span>
                  <span>纬度：{h.lat.toFixed(4)}</span>
                </div>
              </div>
            ))
          )}
        </GlassPanel>

        <GlassPanel title="无人机设备与通信电量台账" className="lg:col-span-7" bodyClassName="space-y-2">
          {fleet.map((d) => (
            <div
              key={d.id}
              className="p-3 rounded-lg border border-sky-400/25 bg-[#071a3b]/75 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{d.name}</span>
                  <span className="font-mono text-[11px] text-cyan-300">{d.id}</span>
                  <span className="text-[11px] text-sky-300/85">· {d.model}</span>
                </div>
                <div className="text-[11px] text-sky-200/80 mt-1">
                  部署机巢：{d.hangarName} · 通信信号：<Radio size={11} className="inline mx-0.5 text-emerald-300" />
                  {d.signal}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11.5px] font-mono text-cyan-200">
                  <BatteryCharging size={13} />
                  {d.battery}%
                </span>
                <StatusBadge
                  text={d.status}
                  tone={
                    d.status === '执行中'
                      ? 'info'
                      : d.status === '待命'
                        ? 'ok'
                        : d.status === '充电中'
                          ? 'warn'
                          : 'danger'
                  }
                />
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300/90">
                  <ShieldCheck size={12} /> 维保正常
                </span>
              </div>
            </div>
          ))}
        </GlassPanel>
      </div>
    </div>
  );
}
