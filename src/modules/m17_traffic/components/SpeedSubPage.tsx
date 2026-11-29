'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Flag,
  Gauge,
  RotateCcw,
  Search,
  SlidersHorizontal,
  TrendingDown,
  X,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficStrategyDTO } from '../types';

interface SpeedSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

function StepLimitSvg({ strategy }: { strategy: TrafficStrategyDTO }) {
  const w = 860;
  const h = 210;
  const padL = 62;
  const padR = 30;
  const padT = 20;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const minY = 50;
  const maxY = 108;

  const yAt = (v: number) =>
    padT + plotH - ((Math.min(maxY, Math.max(minY, v)) - minY) / (maxY - minY)) * plotH;

  const segs = strategy.segments;
  const s1 = segs[0]?.limitKmh ?? 80;
  const s2 = segs[1]?.limitKmh ?? 70;
  const s3 = segs[2]?.limitKmh ?? 60;

  const x0 = padL;
  const x1 = padL + plotW * 0.34;
  const x2 = padL + plotW * 0.66;
  const x3 = padL + plotW;

  const y1 = yAt(s1);
  const y2 = yAt(s2);
  const y3 = yAt(s3);

  const pathD = `M ${x0} ${y1} L ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2} L ${x2} ${y3} L ${x3} ${y3}`;

  const signs = [
    { x: (x0 + x1) / 2, y: y1, speed: s1, title: segs[0]?.name ?? '上游预告段' },
    { x: (x1 + x2) / 2, y: y2, speed: s2, title: segs[1]?.name ?? '限速过渡段' },
    { x: (x2 + x3) / 2, y: y3, speed: s3, title: segs[2]?.name ?? '施工作业段' },
  ];

  const ticks = [60, 70, 80, 90];
  const stakes = strategy.stakeRange.split('—');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[206px] select-none">
      <text x="12" y="22" fill="#7694b8" fontSize="11">限速</text>
      <text x="12" y="36" fill="#7694b8" fontSize="11">km/h</text>

      {ticks.map((v) => {
        const y = yAt(v);
        return (
          <g key={v}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="rgba(148,197,255,0.12)"
              strokeDasharray="3 4"
            />
            <text x={padL - 8} y={y + 4} textAnchor="end" fill="#7694b8" fontSize="11">
              {v}
            </text>
          </g>
        );
      })}

      {/* Step Line */}
      <path d={pathD} fill="none" stroke="#2dd4bf" strokeWidth="2.8" />

      {/* Speed Signs & Points */}
      {signs.map((sg) => (
        <g key={sg.title}>
          <circle cx={sg.x} cy="26" r="14" fill="#f8fafc" stroke="#ef4444" strokeWidth="3.2" />
          <text x={sg.x} y="31" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
            {sg.speed}
          </text>
          <text x={sg.x} y="53" textAnchor="middle" fill="#e2e8f0" fontSize="12" fontWeight="600">
            {sg.title}
          </text>
          <circle cx={sg.x} cy={sg.y} r="4" fill="#2dd4bf" stroke="#ffffff" strokeWidth="1.5" />
          <text x={sg.x + 12} y={sg.y - 8} fill="#67e8f9" fontSize="12" fontWeight="700">
            {sg.speed}
          </text>
        </g>
      ))}

      {/* X Axis Stakes */}
      {[
        { x: x0 + 18, label: stakes[0] || 'K132+400' },
        { x: x1, label: 'K132+800' },
        { x: x2, label: 'K133+200' },
        { x: x3 - 18, label: stakes[1] || 'K134+200' },
      ].map((st) => (
        <text key={st.label} x={st.x} y={h - 6} textAnchor="middle" fill="#a3bede" fontSize="11">
          {st.label}
        </text>
      ))}
    </svg>
  );
}

export function SpeedSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: SpeedSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [strategies, setStrategies] = useState<TrafficStrategyDTO[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);

  const [tuneModalOpen, setTuneModalOpen] = useState(false);
  const [tuneLimits, setTuneLimits] = useState<[number, number, number]>([80, 70, 60]);
  const [tuneSubmitting, setTuneSubmitting] = useState(false);
  const [tuneError, setTuneError] = useState<string | null>(null);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  const loadStrategies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sectionId, direction });
      const res = await fetch(`/api/v1/m17/strategies?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      const list: TrafficStrategyDTO[] = json.strategies ?? [];
      setStrategies(list);
      if (list[0]) {
        setSelectedId((prev) => (list.some((s) => s.id === prev) ? prev : list[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [sectionId, direction]);

  useEffect(() => {
    void loadStrategies();
  }, [loadStrategies]);

  const activeStrategy = useMemo(
    () => strategies.find((s) => s.id === selectedId) ?? strategies[0] ?? null,
    [strategies, selectedId]
  );

  const segs = activeStrategy?.segments ?? [];
  const s1 = segs[0]?.limitKmh ?? 80;
  const s2 = segs[1]?.limitKmh ?? 70;
  const s3 = segs[2]?.limitKmh ?? 60;
  const maxStepDiff = Math.max(Math.abs(s1 - s2), Math.abs(s2 - s3));
  const readbackDoneCount = activeStrategy
    ? activeStrategy.devices.filter((d) => d.resultStatus === '已确认').length
    : 2;
  const pendingDevice = activeStrategy?.devices.find((d) => d.resultStatus === '待回读');

  async function handleSaveLimits(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStrategy) return;
    setTuneSubmitting(true);
    setTuneError(null);
    try {
      const res = await fetch(`/api/v1/m17/strategies/${encodeURIComponent(activeStrategy.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_limits', limits: tuneLimits }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setTuneError(json?.error || `校核保存失败 (${res.status})`);
        return;
      }
      setTuneModalOpen(false);
      showToast(`已校核并更新 ${activeStrategy.id} 分段限速策略`);
      await loadStrategies();
    } catch {
      setTuneError('网络异常，策略保存失败');
    } finally {
      setTuneSubmitting(false);
    }
  }

  return (
    <div className="m17-root">
      {/* Filter Bar */}
      <div className="m17-filter-bar">
        <div className="m17-filter-group">
          <label className="m17-filter-item">
            <span>所属工区</span>
            <select
              className="m17-select"
              value={draftSection}
              onChange={(e) => setDraftSection(e.target.value)}
            >
              {STATIC_WORK_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="m17-filter-item">
            <span>行驶方向</span>
            <select
              className="m17-select"
              value={draftDir}
              onChange={(e) => setDraftDir(e.target.value as '北安方向' | '明水方向')}
            >
              {TRAFFIC_DIRECTION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="m17-filter-item">
            <span>关联方案</span>
            <select
              className="m17-select"
              value={activeStrategy?.schemeCode ?? 'BT-02-03 V3.2'}
              onChange={() => {}}
            >
              <option value={activeStrategy?.schemeCode ?? 'BT-02-03 V3.2'}>
                {activeStrategy?.schemeCode ?? 'BT-02-03 V3.2'}
              </option>
            </select>
          </label>
          <label className="m17-filter-item">
            <span>策略批次</span>
            <select
              className="m17-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {strategies.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="m17-filter-actions">
          <button
            type="button"
            className="m17-btn-primary"
            onClick={() => {
              onSectionChange(draftSection);
              setDirection(draftDir);
              showToast('已刷新分段调速与诱导策略');
            }}
          >
            <Search size={13} />
            <span>查询</span>
          </button>
          <button
            type="button"
            className="m17-btn-ghost"
            onClick={() => {
              setDraftSection('sec2');
              onSectionChange('sec2');
              setDraftDir('北安方向');
              setDirection('北安方向');
              showToast('已重置分段调速策略筛选');
            }}
          >
            <RotateCcw size={13} />
            <span>重置</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="m17-card">
        <div className="m17-card-header">
          <div className="m17-card-title-wrap">
            <span className="m17-accent-bar" />
            <span className="m17-card-title">分段速度策略概况</span>
            <span className="m17-card-sub">截至 2026-11-25 10:00</span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Flag size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">策略作用区段</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{segs.length || 3}</strong>
                <span>段</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Gauge size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">上游诱导</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{s1}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Gauge size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">过渡段诱导</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{s2}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Gauge size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">作业区限速</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{s3}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <TrendingDown size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">相邻区段级差</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#34d399' }}>{maxStepDiff}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Col */}
      <div className="m17-2col">
        <div className="m17-left-stack">
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">分段限速配置</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="m17-card-sub">
                  {activeStrategy?.direction ?? direction} / 由上游至作业区
                </span>
                {activeStrategy ? (
                  <button
                    type="button"
                    className="m17-link-btn inline-flex items-center gap-1"
                    onClick={() => {
                      setTuneError(null);
                      setTuneLimits([s1, s2, s3]);
                      setTuneModalOpen(true);
                    }}
                  >
                    <SlidersHorizontal size={12} />
                    <span>调速校核</span>
                  </button>
                ) : null}
              </div>
            </div>

            {loading && !activeStrategy ? (
              <div className="jihei-empty">正在加载分段限速图...</div>
            ) : activeStrategy ? (
              <StepLimitSvg strategy={activeStrategy} />
            ) : null}

            <div className="m17-foot-note">
              <span>
                <span className="inline-block w-3 h-0.5 bg-teal-400 align-middle mr-1.5" />
                当前批准策略 · 控制区段按功能分段显示
              </span>
              <span>速度单位 km/h</span>
            </div>
          </div>

          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">区段策略明细</span>
              </div>
              <span className="m17-card-sub">
                批次 {activeStrategy?.id ?? 'ST-1125-03'} · {segs.length} 个区段
              </span>
            </div>

            <div className="overflow-auto flex-1">
              <table className="m17-table">
                <thead>
                  <tr>
                    <th>适用区段</th>
                    <th>桩号范围</th>
                    <th>批准限速</th>
                    <th>诱导方式</th>
                    <th>执行回执</th>
                  </tr>
                </thead>
                <tbody>
                  {segs.map((seg, idx) => (
                    <tr key={seg.id} className={idx === 1 ? 'active' : ''}>
                      <td className="font-semibold text-white">{seg.name}</td>
                      <td>{seg.stakeRange}</td>
                      <td style={{ color: '#fbbf24', fontWeight: 700 }}>{seg.limitKmh} km/h</td>
                      <td>{seg.guidanceMode}</td>
                      <td
                        style={{
                          color: seg.receiptStatus === '已回读' ? '#4ade80' : '#fbbf24',
                          fontWeight: 600,
                        }}
                      >
                        {seg.receiptStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="m17-foot-note">
              <span>发布时间 {activeStrategy?.publishedAt ?? '2026-11-25 09:45'}</span>
              <span>发布渠道 {activeStrategy?.channelName ?? '信息发布模块'}</span>
            </div>
          </div>
        </div>

        {/* Right: 速度策略校核 */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">速度策略校核</span>
            </div>
            <span className="m17-pill ok">{activeStrategy?.approvalStatus ?? '已批准'}</span>
          </div>

          {activeStrategy ? (
            <div className="flex flex-col flex-1 justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <strong className="text-[17px] text-white">{activeStrategy.id}</strong>
                  <span className="m17-pill info">{activeStrategy.direction}</span>
                </div>
                <div className="m17-kv-row">
                  <span>关联保通方案</span>
                  <strong className="text-sky-50">{activeStrategy.schemeCode}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>作用区间</span>
                  <strong className="text-sky-50">{activeStrategy.stakeRange}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>交通组织阶段</span>
                  <strong className="text-sky-50">{activeStrategy.stageLabel}</strong>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-sky-100 flex items-center gap-1.5 mb-2">
                  <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                  约束核验
                </div>
                <div className="space-y-2.5">
                  {activeStrategy.constraints.map((c) => (
                    <div key={c.title} className="border-b border-sky-300/10 pb-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-white">{c.title}</span>
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check size={12} />
                          通过
                        </span>
                      </div>
                      <p className="text-[11.5px] text-sky-200/75 m-0 mt-0.5">{c.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-sky-100 flex items-center gap-1.5 mb-1.5">
                  <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                  设备反馈
                </div>
                <div className="m17-kv-row">
                  <span>已有现场回读</span>
                  <strong className="text-emerald-400">
                    {readbackDoneCount} / {activeStrategy.devices.length} 个区段
                  </strong>
                </div>
                <div className="m17-kv-row">
                  <span>{pendingDevice ? pendingDevice.zoneName : '全区段板面'}</span>
                  <span style={{ color: pendingDevice ? '#fbbf24' : '#4ade80' }}>
                    {pendingDevice ? '设备已接收，待现场回读' : '全部终端显示一致'}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {tuneModalOpen && activeStrategy ? (
        <div
          className="modal-backdrop open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTuneModalOpen(false);
          }}
        >
          <div className="modal-box">
            <div className="modal-header">
              <div className="panel-title-group">
                <span className="panel-accent-bar" />
                <span className="panel-title">调整分段限速与级差校核 · {activeStrategy.id}</span>
              </div>
              <button
                type="button"
                className="panel-toggle-btn"
                onClick={() => setTuneModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSaveLimits} className="space-y-3">
                <p className="text-xs text-sky-200/80 m-0">
                  校核规则：限速需逐级递减，且相邻区段级差不超过 20 km/h。
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {['上游预告段', '限速过渡段', '施工作业段'].map((label, idx) => (
                    <label key={label} className="block text-xs text-sky-200/85">
                      <span>{label} (km/h)</span>
                      <input
                        type="number"
                        min={40}
                        max={110}
                        step={5}
                        className="m17-select w-full mt-1"
                        value={tuneLimits[idx]}
                        onChange={(e) => {
                          const next: [number, number, number] = [...tuneLimits];
                          next[idx] = Number(e.target.value);
                          setTuneLimits(next);
                        }}
                      />
                    </label>
                  ))}
                </div>
                {tuneError ? <p className="text-xs text-rose-300 m-0">{tuneError}</p> : null}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    className="m17-btn-ghost"
                    onClick={() => setTuneModalOpen(false)}
                  >
                    取消
                  </button>
                  <button type="submit" className="m17-btn-primary" disabled={tuneSubmitting}>
                    {tuneSubmitting ? '校核保存中...' : '校核并保存策略'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
