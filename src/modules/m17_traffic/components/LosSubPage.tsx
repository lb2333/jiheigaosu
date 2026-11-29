'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  Clock,
  Gauge,
  RotateCcw,
  Ruler,
  Search,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficLosDTO } from '../types';

interface LosSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

function QueueForecastChart({ record }: { record: TrafficLosDTO }) {
  const w = 680;
  const h = 195;
  const padL = 38;
  const padR = 20;
  const padT = 20;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxY = Math.max(450, record.capacityLengthM);

  const pts = record.queueSeries;
  const xAt = (i: number) =>
    pts.length <= 1 ? padL : padL + (i / (pts.length - 1)) * plotW;
  const yAt = (v: number) => padT + plotH - (Math.min(maxY, Math.max(0, v)) / maxY) * plotH;

  const actualPts = pts.filter((p) => !p.isForecast);
  const lastActualIdx = Math.max(0, actualPts.length - 1);
  const splitX = xAt(lastActualIdx);
  const capY = yAt(record.capacityLengthM);

  const actualPath = actualPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.queueM).toFixed(1)}`)
    .join(' ');

  const forecastPts = pts.slice(lastActualIdx);
  const forecastPath = forecastPts
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(lastActualIdx + i).toFixed(1)} ${yAt(p.queueM).toFixed(1)}`
    )
    .join(' ');

  const peakIdx = actualPts.reduce(
    (best, cur, idx) => (cur.queueM > (actualPts[best]?.queueM ?? -1) ? idx : best),
    0
  );

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[195px] select-none">
      {[0, 150, 300, 450].map((v) => {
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

      {/* Forecast Shaded Area */}
      <rect
        x={splitX}
        y={padT}
        width={w - padR - splitX}
        height={plotH}
        fill="rgba(56, 189, 248, 0.08)"
      />
      <text x={w - padR - 8} y={padT + 14} textAnchor="end" fill="#7694b8" fontSize="11">
        预测区间
      </text>

      {/* Capacity Limit Line */}
      <line
        x1={padL}
        y1={capY}
        x2={w - padR}
        y2={capY}
        stroke="#d97706"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <text x={padL + 10} y={capY - 6} fill="#fbbf24" fontSize="11">
        可容纳长度 {record.capacityLengthM} m
      </text>

      {/* Vertical Now Split */}
      <line
        x1={splitX}
        y1={padT}
        x2={splitX}
        y2={padT + plotH}
        stroke="rgba(148,197,255,0.35)"
        strokeDasharray="3 3"
      />

      {actualPath ? (
        <path d={actualPath} fill="none" stroke="#38bdf8" strokeWidth="2.4" />
      ) : null}
      {forecastPath ? (
        <path
          d={forecastPath}
          fill="none"
          stroke="#60a5fa"
          strokeWidth="2.4"
          strokeDasharray="5 5"
        />
      ) : null}

      {pts.map((p, i) => {
        const x = xAt(i);
        const y = yAt(p.queueM);
        const isPeak = i === peakIdx && !p.isForecast;
        const isNow = i === lastActualIdx;
        const isLast = i === pts.length - 1;
        return (
          <g key={`${p.time}-${i}`}>
            <circle
              cx={x}
              cy={y}
              r={isNow ? 4.5 : 3.5}
              fill={p.isForecast ? '#0b2244' : '#38bdf8'}
              stroke={p.isForecast ? '#93c5fd' : '#e0f2fe'}
              strokeWidth="1.8"
            />
            {isPeak ? (
              <text x={x} y={y - 10} textAnchor="middle" fill="#fbbf24" fontSize="11.5" fontWeight="600">
                峰值 {p.queueM}
              </text>
            ) : null}
            {isNow ? (
              <text x={x} y={y - 10} textAnchor="middle" fill="#67e8f9" fontSize="11.5" fontWeight="700">
                当前 {p.queueM}
              </text>
            ) : null}
            {isLast && p.isForecast ? (
              <text x={x - 4} y={y - 10} textAnchor="middle" fill="#cbd5e1" fontSize="11.5">
                {p.queueM}
              </text>
            ) : null}
            <text x={x} y={h - 6} textAnchor="middle" fill="#94a3b8" fontSize="11">
              {p.time}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function LosSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: LosSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [period, setPeriod] = useState('5');

  const [records, setRecords] = useState<TrafficLosDTO[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ sectionId, direction, period });
    fetch(`/api/v1/m17/los?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { records: TrafficLosDTO[] } | null) => {
        if (!active || !json) return;
        const list = json.records ?? [];
        setRecords(list);
        if (list[0]) setSelectedId(list[0].id);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sectionId, direction, period]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? records[0] ?? null,
    [records, selectedId]
  );

  const utilPct = activeRecord
    ? Math.round((activeRecord.queueLengthM / Math.max(1, activeRecord.capacityLengthM)) * 1000) / 10
    : 40.0;
  const peakPct = activeRecord
    ? Math.min(100, (activeRecord.peakQueueM / Math.max(1, activeRecord.capacityLengthM)) * 100)
    : 71.1;
  const remainingM = activeRecord
    ? Math.max(0, activeRecord.capacityLengthM - activeRecord.queueLengthM)
    : 270;

  const levels = ['畅通', '拥挤', '轻度拥堵', '严重拥堵'];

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
            <span>研判位置</span>
            <select className="m17-select" defaultValue="bottleneck">
              <option value="bottleneck">{activeRecord?.locationLabel ?? 'K133+200 瓶颈'}</option>
            </select>
          </label>
          <label className="m17-filter-item">
            <span>统计周期</span>
            <select
              className="m17-select"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="5">5 分钟</option>
              <option value="15">15 分钟</option>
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
              showToast('已刷新服务水平分级研判');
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
              setPeriod('5');
              showToast('已重置服务水平研判筛选');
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
            <span className="m17-card-title">服务水平研判概况</span>
            <span className="m17-card-sub">
              截至 2026-11-25 {activeRecord?.recordTime ?? '10:00'}
            </span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Activity size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">当前服务水平</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>
                  {activeRecord?.losLevel ?? '轻度拥堵'}
                </strong>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Gauge size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">瓶颈区实测车速</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{activeRecord?.speedKmh ?? 52}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <ArrowRightLeft size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">排队长度</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{activeRecord?.queueLengthM ?? 180}</strong>
                <span>m</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Ruler size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">可容纳队长</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{activeRecord?.capacityLengthM ?? 450}</strong>
                <span>m</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Clock size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">排队空间占用</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{Math.round(utilPct)}</strong>
                <span>%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Column Grid */}
      <div className="m17-los-grid">
        {/* Left: 研判记录 */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">研判记录</span>
            </div>
            <span className="m17-card-sub">{activeRecord?.recordDate ?? '11月25日'}</span>
          </div>

          <div className="flex flex-col gap-2 overflow-y-auto flex-1">
            {loading && !records.length ? (
              <div className="jihei-empty">加载中...</div>
            ) : (
              records.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  className={`m17-list-card ${activeRecord?.id === rec.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(rec.id)}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-white">
                      {rec.recordTime} <span className="font-normal text-sky-200/80">瓶颈断面</span>
                    </span>
                    <span
                      className={`m17-pill ${
                        rec.losLevel === '轻度拥堵' ? 'warn' : 'info'
                      }`}
                    >
                      {rec.losLevel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-sky-200/75 mt-1.5">
                    <span>均速 {rec.speedKmh} km/h</span>
                    <span>队长 {rec.queueLengthM} m</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Center Stack */}
        <div className="m17-left-stack">
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">当前服务水平</span>
              </div>
              <span className="m17-card-sub">分级研判结果</span>
            </div>

            {activeRecord ? (
              <>
                <div className="flex items-center justify-between text-xs text-sky-200/80 mb-1">
                  <span>
                    {activeRecord.direction} · {activeRecord.locationLabel.replace(' 瓶颈', '')}
                  </span>
                  <span className="text-emerald-400">● {activeRecord.recordTime} 更新</span>
                </div>
                <div className="flex items-center justify-between mb-3">
                  <strong className="text-xl font-bold text-amber-400">
                    {activeRecord.losLevel}
                  </strong>
                  <span className="text-xs text-sky-200/80">{activeRecord.trendLabel}</span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                  {levels.map((lv, idx) => {
                    const isCur = activeRecord.losLevel === lv;
                    const barColor =
                      idx === 0
                        ? '#34d399'
                        : idx === 1
                          ? '#38bdf8'
                          : idx === 2
                            ? '#fbbf24'
                            : '#ef4444';
                    return (
                      <div key={lv} className="flex flex-col">
                        <div className="h-1.5 rounded-full" style={{ background: barColor }} />
                        <div
                          className={`mt-1 text-center text-xs py-1 rounded ${
                            isCur
                              ? 'bg-amber-400/15 border border-amber-400/50 text-amber-200 font-bold'
                              : 'text-sky-200/75'
                          }`}
                        >
                          {lv}
                          {isCur ? ' ▾' : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-xs text-sky-100/85 m-0">{activeRecord.summaryText}</p>
              </>
            ) : null}
          </div>

          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">排队演变与短时预测</span>
              </div>
              <span className="m17-card-sub">未来 15 分钟</span>
            </div>

            <div className="flex items-center justify-between text-xs text-sky-200/80 mb-1">
              <div className="flex items-center gap-4">
                <span>
                  <span className="inline-block w-3 h-0.5 bg-sky-400 align-middle mr-1.5" />
                  实测排队
                </span>
                <span>
                  <span className="inline-block w-3 h-0.5 border-t border-dashed border-sky-300 align-middle mr-1.5" />
                  短时预测
                </span>
              </div>
              <span>单位：m</span>
            </div>

            {activeRecord ? <QueueForecastChart record={activeRecord} /> : null}

            {activeRecord ? (
              <div className="m17-foot-note">
                <span>
                  当前排队 <strong className="text-white">{activeRecord.queueLengthM} m</strong>
                </span>
                <span>
                  较峰值减少{' '}
                  <strong className="text-white">
                    {Math.max(0, activeRecord.peakQueueM - activeRecord.queueLengthM)} m
                  </strong>
                </span>
                <span>
                  15 分钟预测 <strong className="text-white">{activeRecord.forecast15mM} m</strong>
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Stack */}
        <div className="m17-left-stack">
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">研判依据</span>
              </div>
              <span className="m17-card-sub">路侧联合监测</span>
            </div>

            {activeRecord ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-sky-300 mb-1">通行条件</div>
                  <p className="text-sky-100/85 m-0 leading-relaxed">{activeRecord.passCondition}</p>
                </div>
                <div className="border-t border-sky-300/10 pt-2">
                  <div className="font-semibold text-sky-300 mb-1">上、下游速度差</div>
                  <p className="text-sky-100/85 m-0 leading-relaxed">
                    上游 {activeRecord.upstreamSpeedKmh} km/h，瓶颈 {activeRecord.speedKmh} km/h，下游回升至{' '}
                    {activeRecord.downstreamSpeedKmh} km/h。
                  </p>
                </div>
                <div className="border-t border-sky-300/10 pt-2">
                  <div className="font-semibold text-sky-300 mb-1">排队与交通需求</div>
                  <p className="text-sky-100/85 m-0 leading-relaxed">
                    瓶颈流量为 {activeRecord.volumeVph} 辆/h，仍有 {activeRecord.queueLengthM} m 排队；
                    {activeRecord.peakTime} 达到时段峰值 {activeRecord.peakQueueM} m。
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">排队风险与处置建议</span>
              </div>
            </div>

            {activeRecord ? (
              <div className="flex flex-col flex-1 justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-sky-200/85">排队空间利用率</span>
                    <strong className="text-base text-sky-300">{utilPct.toFixed(1)}%</strong>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-900/90 overflow-visible">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, utilPct)}%`,
                        background: 'linear-gradient(90deg, #0ea5e9, #38bdf8)',
                      }}
                    />
                    <span
                      className="absolute -top-1 w-0.5 h-4 bg-amber-400"
                      style={{ left: `${peakPct}%` }}
                      title={`峰值 ${activeRecord.peakQueueM} m`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-sky-200/75 mt-2">
                    <span>0 m</span>
                    <span>峰值 {activeRecord.peakQueueM} m</span>
                    <span>上限 {activeRecord.capacityLengthM} m</span>
                  </div>
                </div>

                <div className="m17-kv-row">
                  <span>当前剩余空间</span>
                  <strong className="text-white">{remainingM} m</strong>
                </div>

                <p className="text-xs text-sky-100/85 leading-relaxed m-0">
                  {activeRecord.adviceText}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
