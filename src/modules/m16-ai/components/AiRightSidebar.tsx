'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ClipboardList,
  Compass,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';

interface AuditRow {
  id: number;
  userName: string;
  action: string;
  target: string;
  createdAt: string;
}

export interface SandboxViewItem {
  id: string;
  title: string;
  stake: string;
  desc: string;
  targetType: 'section' | 'poi';
  targetId: string;
  img: string;
}

export function AiRightSidebar({
  scenario,
  sandboxViews,
  onSendPrompt,
  onFlyView,
  onGoOverview,
}: {
  scenario: string;
  sandboxViews: SandboxViewItem[];
  onSendPrompt: (prompt: string) => void;
  onFlyView: (sv: SandboxViewItem) => void;
  onGoOverview: () => void;
}) {
  const [panoramaInput, setPanoramaInput] = useState('二工区 桥梁示例A');
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);

  useEffect(() => {
    if (scenario !== 'field') return;
    fetch('/api/ai/device-confirm')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.logs) setAuditRows(d.logs);
      })
      .catch(() => {});
  }, [scenario]);

  if (scenario === 'analysis') {
    return (
      <GlassPanel
        title="专项研判与穿透台账"
        className="lg:col-span-3 flex flex-col min-h-0"
        bodyClassName="space-y-3 overflow-y-auto min-h-0"
      >
        <div className="rounded-xl border border-cyan-400/30 bg-[#08204a]/80 p-2.5">
          <div className="text-[11.5px] font-semibold text-cyan-300 mb-2 flex items-center gap-1.5">
            <BarChart3 size={13} />
            <span>四大专项智能诊断（好/差/原因）</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { label: '梁场专项分析', q: '请对智慧梁场开展专项智能分析，讲清产量与异常原因' },
              { label: '质量专项分析', q: '请对工程质量开展专项智能分析，讲清好在哪差在哪及原因' },
              { label: '进度专项分析', q: '请对工程进度开展专项智能分析，讲清滞后原因' },
              { label: '备料专项分析', q: '请对全周期备料开展专项智能分析，讲清备料缺口原因' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onSendPrompt(item.q)}
                className="rounded-lg border border-sky-400/35 bg-[#0a2757]/80 hover:border-cyan-300 px-2 py-2 text-xs text-sky-100 text-left cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-sky-400/30 bg-[#08204a]/80 p-2.5">
          <div className="text-[11.5px] font-semibold text-cyan-300 mb-2 flex items-center gap-1.5">
            <Search size={13} />
            <span>工区 / 桩号 / 结构物全景穿透</span>
          </div>
          <form
            className="flex gap-1.5 mb-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (panoramaInput.trim()) {
                onSendPrompt(`穿透查询 ${panoramaInput.trim()} 的跨模块全景数据`);
              }
            }}
          >
            <input
              value={panoramaInput}
              onChange={(e) => setPanoramaInput(e.target.value)}
              placeholder="输入二工区 / K34+280 / 桥梁示例A..."
              className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-[#051531] border border-sky-400/35 text-xs text-white outline-none focus:border-cyan-300"
            />
            <button type="submit" className="dock-btn primary shrink-0">
              穿透
            </button>
          </form>
          <div className="flex flex-wrap gap-1">
            {['二工区', 'K34+280', '桥梁示例A', '梁场示例A', '拌合站示例A'].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setPanoramaInput(tag);
                  onSendPrompt(`穿透查询 ${tag} 的跨模块全景数据`);
                }}
                className="px-2 py-0.5 rounded bg-sky-950/80 border border-sky-400/25 hover:border-cyan-300 text-[10.5px] text-sky-200 cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSendPrompt('汇总全线所有滞后节点、超期隐患、质量与备料预警并解读原因')}
          className="w-full rounded-xl border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-2.5 text-xs font-semibold text-amber-200 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <AlertTriangle size={14} />
          <span>一键智能预警汇总与归因</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onSendPrompt(
              '排查二工区降雨对桥梁和梁场的影响，对照应急预案草拟情报板提示并安排无人机复核'
            )
          }
          className="w-full rounded-xl border border-cyan-400/45 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-2.5 text-xs font-semibold text-cyan-100 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Sparkles size={14} />
          <span>多专家协同：降雨应急闭环推演</span>
        </button>

        <button type="button" className="dock-btn w-full justify-center" onClick={onGoOverview}>
          <MapPin size={12} />
          <span>返回全线三维沙盘</span>
        </button>
      </GlassPanel>
    );
  }

  if (scenario === 'field') {
    return (
      <GlassPanel
        title="一线办理与控制审计"
        className="lg:col-span-3 flex flex-col min-h-0"
        bodyClassName="space-y-3 overflow-y-auto min-h-0"
      >
        <div className="rounded-xl border border-cyan-400/30 bg-[#08204a]/80 p-2.5">
          <div className="text-[11.5px] font-semibold text-cyan-300 mb-2 flex items-center gap-1.5">
            <ClipboardList size={13} />
            <span>分步办理引导</span>
          </div>
          <div className="space-y-1.5">
            {[
              { label: '安全隐患整改闭环引导', q: '引导我办理安全隐患整改闭环' },
              { label: '工程进度报表上传引导', q: '引导我上传二工区工程进度报表' },
              { label: '备料日报核对确认引导', q: '引导我核对确认备料日报' },
              { label: '质量预警复检闭环引导', q: '引导我办理质量预警复检闭环' },
            ].map((wf) => (
              <button
                key={wf.label}
                type="button"
                onClick={() => onSendPrompt(wf.q)}
                className="w-full text-left rounded-lg border border-sky-400/30 bg-[#0a2757]/75 hover:border-cyan-300 px-2.5 py-2 text-xs text-sky-100 cursor-pointer"
              >
                {wf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-400/35 bg-[#08253a]/80 p-2.5">
          <div className="text-[11.5px] font-semibold text-emerald-200 mb-2 flex items-center gap-1.5">
            <Sparkles size={13} />
            <span>真实业务闭环派单（L1 可编辑写库）</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => onSendPrompt('新建二工区防汛排水与临边防护安全隐患整改单')}
              className="text-left rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs text-emerald-100 cursor-pointer"
            >
              新建安全隐患单（真实写入安全台账）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('发起二工区梁场与拌合站质量复检预警单')}
              className="text-left rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs text-emerald-100 cursor-pointer"
            >
              发起质量复检预警（真实写入质量台账）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('派发二工区强降雨排水与环保核查整改单')}
              className="text-left rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs text-emerald-100 cursor-pointer"
            >
              派发环境气象核查（真实写入环境台账）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('草拟二工区施工保通情报板发布单')}
              className="text-left rounded-lg border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 px-2.5 py-1.5 text-xs text-cyan-100 cursor-pointer"
            >
              草拟情报板发布单（支持L1待审/L2下发）
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-amber-400/35 bg-[#1b1929]/75 p-2.5">
          <div className="text-[11.5px] font-semibold text-amber-200 mb-2 flex items-center gap-1.5">
            <ShieldCheck size={13} />
            <span>受控设备指令（需人工确认）</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => onSendPrompt('起飞无人机巡检二工区桥梁')}
              className="text-left rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs text-amber-100 cursor-pointer"
            >
              申请起飞无人机巡检（UAV-A01）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('下发二工区情报板施工提示信息')}
              className="text-left rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs text-amber-100 cursor-pointer"
            >
              申请下发情报板提示（VMS-BT-A01）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('调整智慧提速试点区段限速策略')}
              className="text-left rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs text-amber-100 cursor-pointer"
            >
              申请调整区段限速策略（QD-01）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('联动监控球机抓拍二工区主桥作业面')}
              className="text-left rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1.5 text-xs text-amber-100 cursor-pointer"
            >
              申请球机联动抓拍取证（CAM-YD-A01）
            </button>
            <button
              type="button"
              onClick={() => onSendPrompt('推送待办 二工区桥梁防寒与备料复检督办')}
              className="text-left rounded-lg border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 px-2.5 py-1.5 text-xs text-sky-100 cursor-pointer"
            >
              推送重点督办待办至首页（需确认）
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-sky-400/25 bg-[#071a3c]/85 p-2.5">
          <div className="text-[11.5px] font-semibold text-sky-200 mb-1.5">最近 AI 控制与待办审计</div>
          {auditRows.length === 0 ? (
            <div className="text-[11px] text-sky-300/70">暂无 AI 控制确认审计记录</div>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {auditRows.slice(0, 5).map((r) => (
                <div key={r.id} className="rounded bg-[#05132c] border border-sky-400/20 p-1.5 text-[10.5px]">
                  <div className="text-cyan-200 font-medium truncate">{r.action}</div>
                  <div className="text-sky-300/80 truncate">{r.target} · {r.userName}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </GlassPanel>
    );
  }

  // Default: exhibition
  return (
    <GlassPanel
      title="数字导览与沙盘联动"
      className="lg:col-span-3 flex flex-col min-h-0"
      bodyClassName="space-y-3 overflow-y-auto min-h-0"
    >
      <div className="rounded-xl border border-cyan-400/35 bg-[#08214b]/85 p-2.5">
        <div className="text-[11.5px] font-semibold text-cyan-300 mb-2 flex items-center gap-1.5">
          <Compass size={13} />
          <span>汇报导览剧本一键编排</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            onClick={() => onSendPrompt('请编排一套全线建设成果展厅汇报讲解词与导览视角')}
            className="text-left rounded-lg border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 px-2.5 py-2 text-xs text-cyan-100 cursor-pointer flex items-center gap-1.5"
          >
            <Sparkles size={12} />
            <span>全线建设成果 4 幕汇报导览</span>
          </button>
          <button
            type="button"
            onClick={() => onSendPrompt('请编排二工区重点工程与智慧场站展厅讲解词')}
            className="text-left rounded-lg border border-sky-400/35 bg-[#0a2757]/80 hover:border-cyan-300 px-2.5 py-2 text-xs text-sky-100 cursor-pointer"
          >
            二工区重点场站专题讲解
          </button>
          <button
            type="button"
            onClick={() => onSendPrompt('请编排平安百年品质工程与安全闭环展厅汇报讲解词')}
            className="text-left rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:border-emerald-300 px-2.5 py-2 text-xs text-emerald-100 cursor-pointer"
          >
            平安百年品质工程专题导览
          </button>
        </div>
      </div>

      {sandboxViews.map((sv) => (
        <div
          key={sv.id}
          className="rounded-xl overflow-hidden border border-sky-400/30 bg-[#092350]/75"
        >
          <img src={sv.img} alt={sv.title} loading="lazy" decoding="async" className="w-full h-24 object-cover" />
          <div className="p-2.5">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-xs text-white">{sv.title}</strong>
              <span className="text-[10.5px] text-cyan-300 font-mono">{sv.stake}</span>
            </div>
            <p className="text-[11px] text-sky-200/85 mt-1 mb-2">{sv.desc}</p>
            <button
              type="button"
              className="dock-btn primary w-full justify-center"
              onClick={() => onFlyView(sv)}
            >
              <Navigation size={12} />
              <span>飞抵三维实景</span>
            </button>
          </div>
        </div>
      ))}
      <button type="button" className="dock-btn w-full justify-center" onClick={onGoOverview}>
        <MapPin size={12} />
        <span>返回全线三维沙盘</span>
      </button>
    </GlassPanel>
  );
}
