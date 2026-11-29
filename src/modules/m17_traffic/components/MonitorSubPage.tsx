'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CarFront,
  Gauge,
  Radio,
  RotateCcw,
  Search,
  Timer,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import type { MonitorPointDetail } from '@/db/schema/domains/m17';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficMonitorDTO } from '../types';

interface MonitorSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

function SpeedTrendSvg({
  series,
}: {
  series: TrafficMonitorDTO['speedSeries'];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 780;
  const h = 180;
  const padL = 36;
  const padR = 24;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const minY = 20;
  const maxY = 85;

  const pts = series.length > 0 ? series : [];
  const xAt = (i: number) =>
    pts.length <= 1 ? padL : padL + (i / (pts.length - 1)) * plotW;
  const yAt = (v: number) =>
    padT + plotH - ((Math.max(minY, Math.min(maxY, v)) - minY) / (maxY - minY)) * plotH;

  const pathFor = (key: 'upstream' | 'bottleneck' | 'downstream') =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p[key]).toFixed(1)}`).join(' ');

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[176px] select-none">
        {[20, 40, 60, 80].map((v) => {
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

        {pts.length > 0 ? (
          <>
            <path d={pathFor('downstream')} fill="none" stroke="#60a5fa" strokeWidth="2.2" />
            <path d={pathFor('upstream')} fill="none" stroke="#2dd4bf" strokeWidth="2.2" />
            <path d={pathFor('bottleneck')} fill="none" stroke="#fbbf24" strokeWidth="2.4" />
          </>
        ) : null}

        {pts.map((p, i) => {
          const x = xAt(i);
          const showLabel = i === 0 || i === pts.length - 1 || i % 2 === 0;
          return (
            <g
              key={p.time}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {hoverIdx === i ? (
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + plotH}
                  stroke="rgba(125,211,252,0.4)"
                  strokeDasharray="3 3"
                />
              ) : null}
              <circle cx={x} cy={yAt(p.downstream)} r="3.5" fill="#0b2244" stroke="#60a5fa" strokeWidth="2" />
              <circle cx={x} cy={yAt(p.upstream)} r="3.5" fill="#0b2244" stroke="#2dd4bf" strokeWidth="2" />
              <circle cx={x} cy={yAt(p.bottleneck)} r="3.8" fill="#0b2244" stroke="#fbbf24" strokeWidth="2" />
              {showLabel ? (
                <text x={x} y={h - 6} textAnchor="middle" fill="#94a3b8" fontSize="11">
                  {p.time}
                </text>
              ) : null}
              <rect x={x - 20} y={padT} width="40" height={plotH} fill="transparent" />
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && pts[hoverIdx] ? (
        <div className="absolute top-1 right-2 px-2.5 py-1.5 rounded-md bg-slate-950/90 border border-sky-400/35 text-[11.5px] text-sky-100 pointer-events-none">
          <div className="font-semibold text-white mb-0.5">{pts[hoverIdx].time} 车速采样</div>
          <div>上游：{pts[hoverIdx].upstream} km/h · 瓶颈：{pts[hoverIdx].bottleneck} km/h · 下游：{pts[hoverIdx].downstream} km/h</div>
        </div>
      ) : null}
    </div>
  );
}

export function MonitorSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: MonitorSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [monitorRange, setMonitorRange] = useState('上游至下游');
  const [captureTime, setCaptureTime] = useState('2026-11-25 10:00');
  const [captureTimes, setCaptureTimes] = useState<string[]>(['2026-11-25 10:00', '2026-11-25 09:40']);

  const [monitor, setMonitor] = useState<TrafficMonitorDTO | null>(null);
  const [selectedPointId, setSelectedPointId] = useState('bottleneck');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      sectionId,
      direction,
      captureTime,
    });
    fetch(`/api/v1/m17/monitor?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { monitor: TrafficMonitorDTO | null; captureTimes: string[] } | null) => {
        if (!active || !json) return;
        setMonitor(json.monitor);
        if (json.captureTimes?.length) setCaptureTimes(json.captureTimes);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sectionId, direction, captureTime]);

  const points = monitor?.points ?? [];
  const selectedPoint: MonitorPointDetail | null = useMemo(
    () => points.find((p) => p.id === selectedPointId) ?? points[1] ?? points[0] ?? null,
    [points, selectedPointId]
  );

  const upPt = points[0];
  const bnPt = points[1] ?? points[0];
  const dnPt = points[2] ?? points[0];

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
            <span>监测范围</span>
            <select
              className="m17-select"
              value={monitorRange}
              onChange={(e) => setMonitorRange(e.target.value)}
            >
              <option value="上游至下游">上游至下游</option>
              <option value="仅瓶颈核心区">仅瓶颈核心区</option>
            </select>
          </label>
          <label className="m17-filter-item">
            <span>采集时点</span>
            <select
              className="m17-select"
              value={captureTime}
              onChange={(e) => setCaptureTime(e.target.value)}
            >
              {captureTimes.map((t) => (
                <option key={t} value={t}>
                  {t}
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
              showToast('已刷新瓶颈区段运行监测数据');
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
              setCaptureTime('2026-11-25 10:00');
              showToast('已重置瓶颈运行监测筛选');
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
            <span className="m17-card-title">瓶颈断面监测概况</span>
            <span className="m17-card-sub">截至 {monitor?.captureTime ?? captureTime}</span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Radio size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">监测断面</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{points.length || 3}</strong>
                <span>处</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Gauge size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">瓶颈平均车速</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{bnPt?.speedKmh ?? 52}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <CarFront size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">瓶颈断面流量</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{bnPt?.volumeVph ?? 906}</strong>
                <span>辆/h</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <ArrowRightLeft size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">当前排队长度</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{bnPt?.queueM ?? 180}</strong>
                <span>m</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <Timer size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">下游平均车速</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#34d399' }}>{dnPt?.speedKmh ?? 66}</strong>
                <span>km/h</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2 Columns */}
      <div className="m17-2col">
        <div className="m17-left-stack">
          {/* Bottleneck Diagram */}
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">瓶颈区段监测</span>
              </div>
              <span className="m17-card-sub">{monitor?.stakeRange ?? 'K132+400 — K134+200'}</span>
            </div>

            {loading && !monitor ? (
              <div className="jihei-empty">正在加载断面监测示意图...</div>
            ) : (
              <svg viewBox="0 0 880 185" className="w-full h-[180px] select-none">
                <defs>
                  <pattern
                    id="m17MonHatch"
                    width="10"
                    height="10"
                    patternTransform="rotate(35 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="10" height="10" fill="rgba(180, 83, 9, 0.28)" />
                    <line x1="0" y1="0" x2="0" y2="10" stroke="#f59e0b" strokeWidth="3.5" strokeOpacity="0.6" />
                  </pattern>
                </defs>

                <text x="16" y="18" fill="#a3bede" fontSize="12">
                  {monitor?.stageTitle ?? '二工区·第二阶段主线拼宽'}
                </text>
                <text x="864" y="18" textAnchor="end" fill="#fbbf24" fontSize="12">
                  {monitor?.closureLabel ?? '右侧行车道封闭'}
                </text>

                {/* Roadway */}
                <rect x="20" y="76" width="840" height="50" rx="2" fill="rgba(30, 41, 59, 0.7)" />
                <line x1="20" y1="76" x2="860" y2="76" stroke="#64748b" />
                <line x1="20" y1="101" x2="860" y2="101" stroke="#cbd5e1" strokeDasharray="12 10" />
                <line x1="20" y1="126" x2="860" y2="126" stroke="#64748b" />

                {/* Closed right lane */}
                <rect
                  x="388"
                  y="102"
                  width="210"
                  height="24"
                  fill="url(#m17MonHatch)"
                  stroke="#f59e0b"
                  strokeWidth="1.2"
                />

                {/* Queue line */}
                <line x1="300" y1="101" x2="412" y2="101" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />

                {/* 3 Clickable Sensor Nodes */}
                {[
                  { pt: upPt, x: 165, color: '#2dd4bf' },
                  { pt: bnPt, x: 418, color: '#fbbf24' },
                  { pt: dnPt, x: 695, color: '#60a5fa' },
                ].map(({ pt, x, color }) => {
                  if (!pt) return null;
                  const isSel = selectedPoint?.id === pt.id;
                  return (
                    <g
                      key={pt.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedPointId(pt.id)}
                    >
                      <text x={x} y="44" textAnchor="middle" fill="#ffffff" fontSize="12.5" fontWeight="700">
                        {pt.roleLabel}
                      </text>
                      <text x={x} y="60" textAnchor="middle" fill="#94a3b8" fontSize="11">
                        {pt.stake}
                      </text>
                      <line x1={x} y1="64" x2={x} y2="101" stroke={color} strokeWidth={isSel ? 2 : 1.2} />
                      <circle cx={x} cy="101" r={isSel ? 12 : 9} fill={color} fillOpacity="0.2" />
                      <circle cx={x} cy="101" r="5" fill="#071a38" stroke={color} strokeWidth="2.5" />
                      <text x={x} y="152" textAnchor="middle" fill={color} fontSize="16" fontWeight="700">
                        {pt.speedKmh} km/h
                      </text>
                    </g>
                  );
                })}

                <text x="20" y="176" fill="#94a3b8" fontSize="11.5">
                  {monitor?.direction ?? direction} →
                </text>
                <g transform="translate(550, 172)">
                  <line x1="0" y1="0" x2="16" y2="0" stroke="#fbbf24" strokeWidth="3" />
                  <text x="22" y="4" fill="#94a3b8" fontSize="11">车流排队</text>
                  <rect x="86" y="-5" width="16" height="10" fill="url(#m17MonHatch)" stroke="#f59e0b" />
                  <text x="108" y="4" fill="#94a3b8" fontSize="11">封闭车道</text>
                </g>
              </svg>
            )}
          </div>

          {/* 3-Point Speed Trend */}
          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">三断面车速变化</span>
              </div>
              <span className="m17-card-sub">09:15 — 10:00</span>
            </div>
            <div className="flex items-center justify-between text-xs text-sky-200/80 mb-1">
              <div className="flex items-center gap-4">
                <span>
                  <span className="inline-block w-3 h-0.5 bg-teal-400 align-middle mr-1.5" />
                  上游断面
                </span>
                <span>
                  <span className="inline-block w-3 h-0.5 bg-amber-400 align-middle mr-1.5" />
                  瓶颈断面
                </span>
                <span>
                  <span className="inline-block w-3 h-0.5 bg-blue-400 align-middle mr-1.5" />
                  下游断面
                </span>
              </div>
              <span>5 分钟均值</span>
            </div>
            <SpeedTrendSvg series={monitor?.speedSeries ?? []} />
          </div>
        </div>

        {/* Right Stack */}
        <div className="m17-left-stack">
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">选中断面详情</span>
              </div>
              <span className="m17-card-sub">检测设备 02</span>
            </div>

            {selectedPoint ? (
              <>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <strong className="text-[17px] text-white">
                    {selectedPoint.stake} {selectedPoint.roleLabel}
                  </strong>
                  <span className="m17-pill ok">正在采集</span>
                </div>
                <div className="text-xs text-sky-200/75 mb-3">
                  检测方向 {monitor?.direction ?? direction} · 数据时刻 {selectedPoint.reportedAt.slice(0, 5)}
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="m17-stat-box">
                    <span>断面流量</span>
                    <strong style={{ color: '#38bdf8' }}>
                      {selectedPoint.volumeVph}{' '}
                      <em className="text-[11px] not-italic font-normal text-sky-200/75">辆/h</em>
                    </strong>
                  </div>
                  <div className="m17-stat-box">
                    <span>平均车速</span>
                    <strong style={{ color: '#fbbf24' }}>
                      {selectedPoint.speedKmh}{' '}
                      <em className="text-[11px] not-italic font-normal text-sky-200/75">km/h</em>
                    </strong>
                  </div>
                  <div className="m17-stat-box">
                    <span>排队长度</span>
                    <strong style={{ color: '#38bdf8' }}>
                      {selectedPoint.queueM}{' '}
                      <em className="text-[11px] not-italic font-normal text-sky-200/75">m</em>
                    </strong>
                  </div>
                </div>

                <div className="m17-kv-row">
                  <span>雷达检测器</span>
                  <strong className="text-sky-50 font-medium">
                    {selectedPoint.radarId}{' '}
                    <span className="text-emerald-400 ml-2">{selectedPoint.radarStatus}</span>
                  </strong>
                </div>
                <div className="m17-kv-row">
                  <span>视频复核点</span>
                  <strong className="text-sky-50 font-medium">
                    {selectedPoint.cameraId}{' '}
                    <span className="text-emerald-400 ml-2">{selectedPoint.cameraStatus}</span>
                  </strong>
                </div>
              </>
            ) : null}
          </div>

          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">环境与数据采集</span>
              </div>
              <span className="m17-card-sub">{monitor?.weather.stationCode ?? '气象站 WS-02'}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-3">
              <div className="m17-stat-box">
                <span>能见度</span>
                <strong className="text-white">
                  {(monitor?.weather.visibilityKm ?? 4.8).toFixed(1)}{' '}
                  <em className="text-[11px] not-italic font-normal text-sky-200/75">km</em>
                </strong>
              </div>
              <div className="m17-stat-box">
                <span>降雨强度</span>
                <strong className="text-white">
                  {(monitor?.weather.rainfallMmH ?? 0).toFixed(1)}{' '}
                  <em className="text-[11px] not-italic font-normal text-sky-200/75">mm/h</em>
                </strong>
              </div>
              <div className="m17-stat-box">
                <span>平均风速</span>
                <strong className="text-white">
                  {(monitor?.weather.windSpeedMs ?? 3.2).toFixed(1)}{' '}
                  <em className="text-[11px] not-italic font-normal text-sky-200/75">m/s</em>
                </strong>
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="m17-table">
                <thead>
                  <tr>
                    <th>监测断面</th>
                    <th>流量 (辆/h)</th>
                    <th>最近上报</th>
                  </tr>
                </thead>
                <tbody>
                  {points.map((pt) => (
                    <tr
                      key={pt.id}
                      className={selectedPoint?.id === pt.id ? 'active' : ''}
                      style={{ cursor: 'pointer' }}
                      onClick={() => setSelectedPointId(pt.id)}
                    >
                      <td>
                        {pt.roleLabel.replace('断面', '')} · {pt.stake}
                      </td>
                      <td>{pt.volumeVph}</td>
                      <td>{pt.reportedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="m17-foot-note">
              <span>数据来源</span>
              <span className="text-sky-100">路侧雷达、视频及气象站</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
