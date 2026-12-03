'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Layers,
  Leaf,
  Map as MapIcon,
  RotateCcw,
  Search,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import type { BlacksoilIssueDTO, BlacksoilOverviewResponse } from '../types';

interface OverviewSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  onJumpToParcel: (parcelId: string) => void;
  onJumpToIssue: (issueId: string) => void;
  showToast: (msg: string) => void;
}

function statusPillClass(status: string): string {
  if (status === '已销项') return 'm14-status-pill ok';
  if (status === '待复核') return 'm14-status-pill review';
  if (status === '整改中') return 'm14-status-pill doing';
  if (status === '待核查') return 'm14-status-pill clue';
  return 'm14-status-pill warn';
}

function AreaBarChart({
  items,
  selectedId,
  onSelect,
  onOpenParcel,
}: {
  items: Array<{ id: string; name: string; areaHa: number; intersectAreaHa: number }>;
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenParcel: (id: string) => void;
}) {
  const w = 680;
  const h = 192;
  const padL = 36;
  const padR = 16;
  const padT = 22;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const maxY = Math.max(25, Math.ceil(Math.max(...items.map((i) => i.areaHa), 20) / 5) * 5);
  const ticks = [0, 5, 10, 15, 20, 25].filter((t) => t <= maxY);
  const groupW = items.length > 0 ? plotW / items.length : plotW;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[186px] select-none">
      <defs>
        <linearGradient id="m14BarCyan" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
        <linearGradient id="m14BarAmber" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>

      {ticks.map((t) => {
        const y = padT + plotH - (t / maxY) * plotH;
        return (
          <g key={t}>
            <line
              x1={padL}
              y1={y}
              x2={w - padR}
              y2={y}
              stroke="rgba(148,197,255,0.12)"
              strokeDasharray={t === 0 ? undefined : '3 4'}
            />
            <text
              x={padL - 8}
              y={y + 4}
              textAnchor="end"
              fill="#7694b8"
              fontSize="11"
            >
              {t}
            </text>
          </g>
        );
      })}

      {items.map((item, idx) => {
        const cx = padL + idx * groupW + groupW / 2;
        const barW = Math.min(18, Math.max(10, groupW * 0.22));
        const hProt = Math.max(2, (item.areaHa / maxY) * plotH);
        const yProt = padT + plotH - hProt;
        const hInt = item.intersectAreaHa > 0 ? Math.max(4, (item.intersectAreaHa / maxY) * plotH) : 0;
        const yInt = padT + plotH - hInt;
        const isSel = item.id === selectedId;

        return (
          <g
            key={item.id}
            style={{ cursor: 'pointer' }}
            onClick={() => onSelect(item.id)}
            onDoubleClick={() => onOpenParcel(item.id)}
          >
            {isSel ? (
              <rect
                x={cx - groupW * 0.4}
                y={padT - 8}
                width={groupW * 0.8}
                height={plotH + 10}
                rx={6}
                fill="rgba(56, 189, 248, 0.08)"
                stroke="rgba(148, 197, 255, 0.42)"
                strokeDasharray="4 4"
              />
            ) : null}

            {/* 保护面积柱 */}
            <rect
              x={cx - barW - 2}
              y={yProt}
              width={barW}
              height={hProt}
              rx={3}
              fill="url(#m14BarCyan)"
            />
            <text
              x={cx - barW / 2 - 2}
              y={yProt - 5}
              textAnchor="middle"
              fill="#e2e8f0"
              fontSize="11"
              fontWeight={isSel ? 700 : 500}
            >
              {item.areaHa.toFixed(1)}
            </text>

            {/* 相交面积柱 */}
            {item.intersectAreaHa > 0 ? (
              <rect
                x={cx + 3}
                y={yInt}
                width={Math.max(8, barW * 0.72)}
                height={hInt}
                rx={2}
                fill="url(#m14BarAmber)"
              />
            ) : null}
            <text
              x={cx + 3 + Math.max(8, barW * 0.72) / 2}
              y={item.intersectAreaHa > 0 ? yInt - 5 : padT + plotH - 5}
              textAnchor="middle"
              fill={item.intersectAreaHa > 0 ? '#fbbf24' : '#7694b8'}
              fontSize="10.5"
            >
              {item.intersectAreaHa === 0 ? '0' : item.intersectAreaHa.toFixed(1)}
            </text>

            <text
              x={cx}
              y={h - 6}
              textAnchor="middle"
              fill={isSel ? '#38bdf8' : '#a3bede'}
              fontSize="11.5"
              fontWeight={isSel ? 700 : 500}
            >
              {item.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ClosureDonut({
  total,
  pendingRectify,
  rectifying,
  pendingReview,
  closed,
}: {
  total: number;
  pendingRectify: number;
  rectifying: number;
  pendingReview: number;
  closed: number;
}) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const safeTotal = Math.max(1, total);
  const segs = [
    { key: 'closed', value: closed, color: '#34d399' },
    { key: 'pendingReview', value: pendingReview, color: '#818cf8' },
    { key: 'rectifying', value: rectifying, color: '#38bdf8' },
    { key: 'pendingRectify', value: pendingRectify, color: '#fbbf24' },
  ];

  let acc = 0;
  return (
    <svg viewBox="0 0 144 144" className="w-[144px] h-[144px] mx-auto">
      <circle cx="72" cy="72" r={r} fill="none" stroke="rgba(148,197,255,0.14)" strokeWidth="14" />
      {segs.map((s) => {
        if (s.value <= 0) return null;
        const len = (s.value / safeTotal) * c;
        const dash = `${Math.max(2, len - 3)} ${c}`;
        const offset = -(acc / safeTotal) * c;
        acc += s.value;
        return (
          <circle
            key={s.key}
            cx="72"
            cy="72"
            r={r}
            fill="none"
            stroke={s.color}
            strokeWidth="14"
            strokeDasharray={dash}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 72 72)"
          />
        );
      })}
      <text x="72" y="69" textAnchor="middle" fill="#ffffff" fontSize="26" fontWeight="700">
        {total}
      </text>
      <text x="72" y="88" textAnchor="middle" fill="#a3bede" fontSize="11.5">
        已确认问题
      </text>
    </svg>
  );
}

export function OverviewSubPage({
  sectionId,
  onSectionChange,
  onJumpToParcel,
  onJumpToIssue,
  showToast,
}: OverviewSubPageProps) {
  const [month, setMonth] = useState('2026-11');
  const [unit, setUnit] = useState('all');
  const [scope, setScope] = useState('all');
  const [draftSection, setDraftSection] = useState(sectionId);
  const [draftMonth, setDraftMonth] = useState('2026-11');
  const [draftUnit, setDraftUnit] = useState('all');
  const [draftScope, setDraftScope] = useState('all');

  const [data, setData] = useState<BlacksoilOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedParcelId, setSelectedParcelId] = useState('HT-02');
  const [issueTab, setIssueTab] = useState<'confirmed' | 'overdue'>('confirmed');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      sectionId,
      month,
      unit,
      scope,
    });
    fetch(`/api/v1/m14/overview?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: BlacksoilOverviewResponse | null) => {
        if (!active || !json) return;
        setData(json);
        if (json.areaDistribution.length > 0) {
          setSelectedParcelId((prev) =>
            json.areaDistribution.some((d) => d.id === prev) ? prev : json.areaDistribution[0].id
          );
        }
        setPage(1);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sectionId, month, unit, scope]);

  const activeRows: BlacksoilIssueDTO[] = useMemo(() => {
    if (!data) return [];
    return issueTab === 'confirmed' ? data.confirmedIssues : data.overdueIssues;
  }, [data, issueTab]);

  const pageSize = 4;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const pagedRows = activeRows.slice((page - 1) * pageSize, page * pageSize);

  function handleApplyFilters() {
    onSectionChange(draftSection);
    setMonth(draftMonth);
    setUnit(draftUnit);
    setScope(draftScope);
    showToast('已按筛选条件刷新黑土地保护总览数据');
  }

  function handleResetFilters() {
    setDraftSection('sec2');
    setDraftMonth('2026-11');
    setDraftUnit('all');
    setDraftScope('all');
    onSectionChange('sec2');
    setMonth('2026-11');
    setUnit('all');
    setScope('all');
    showToast('已重置为二工区默认统计视图');
  }

  return (
    <div className="m14-root">
      {/* Top Filter Bar */}
      <div className="m14-filter-bar">
        <div className="m14-filter-group">
          <label className="m14-filter-item">
            <span>所属工区</span>
            <select
              className="m14-filter-select"
              value={draftSection}
              onChange={(e) => setDraftSection(e.target.value)}
            >
              <option value="all">全部工区</option>
              {STATIC_WORK_SECTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="m14-filter-item">
            <span>统计月份</span>
            <select
              className="m14-filter-select"
              value={draftMonth}
              onChange={(e) => setDraftMonth(e.target.value)}
            >
              <option value="2026-11">2026 年 11 月</option>
              <option value="all">全部月份</option>
            </select>
          </label>
          <label className="m14-filter-item">
            <span>责任单位</span>
            <select
              className="m14-filter-select"
              value={draftUnit}
              onChange={(e) => setDraftUnit(e.target.value)}
            >
              <option value="all">全部单位</option>
              {(data?.units ?? []).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
          <label className="m14-filter-item">
            <span>地块范围</span>
            <select
              className="m14-filter-select"
              value={draftScope}
              onChange={(e) => setDraftScope(e.target.value)}
            >
              <option value="all">全部地块</option>
              <option value="intersect">与施工范围相交</option>
              <option value="avoid">红线外避让地块</option>
            </select>
          </label>
        </div>

        <div className="m14-filter-actions">
          <button type="button" className="m14-btn-primary" onClick={handleApplyFilters}>
            <Search size={13} />
            <span>查询</span>
          </button>
          <button type="button" className="m14-btn-ghost" onClick={handleResetFilters}>
            <RotateCcw size={13} />
            <span>重置</span>
          </button>
        </div>
      </div>

      {/* Overview KPI Card */}
      <div className="m14-card">
        <div className="m14-card-header">
          <div className="m14-card-title-wrap">
            <span className="m14-accent-bar" />
            <span className="m14-card-title">黑土地保护概况</span>
            <span className="m14-card-sub">
              截至 {data?.workload.updatedLabel ?? '2026-11-25 10:00'}
            </span>
          </div>
        </div>

        <div className="m14-kpi-grid">
          <div className="m14-kpi-item">
            <span className="m14-kpi-icon">
              <MapIcon size={18} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">纳入保护地块</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{data?.kpis.parcelCount ?? 8}</strong>
                <span>块</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon green">
              <Leaf size={18} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">保护范围面积</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#34d399' }}>
                  {(data?.kpis.totalAreaHa ?? 126.4).toFixed(1)}
                </strong>
                <span>ha</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon amber">
              <Layers size={18} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">与施工范围相交</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#fbbf24' }}>
                  {(data?.kpis.intersectAreaHa ?? 8.6).toFixed(1)}
                </strong>
                <span>ha</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon">
              <FileText size={18} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">已确认问题</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#60a5fa' }}>{data?.kpis.confirmedCount ?? 10}</strong>
                <span>项</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon green">
              <CheckCircle2 size={18} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">问题销项率</span>
              <div className="m14-kpi-val">
                {(data?.kpis.confirmedCount ?? 0) === 0 ? (
                  <strong style={{ color: '#94a3b8' }}>—</strong>
                ) : (
                  <>
                    <strong style={{ color: '#4ade80' }}>{data?.kpis.closureRatePct ?? 0}</strong>
                    <span>%</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Row: Area Distribution + Issue Closure Donut */}
      <div className="m14-overview-mid">
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">地块保护面积分布</span>
            </div>
            <span className="m14-card-sub">
              {data?.filters.sectionLabel ?? '二工区'} · {data?.kpis.parcelCount ?? 8} 个地块
            </span>
          </div>

          <div className="m14-chart-legend">
            <div className="m14-legend-items">
              <span>
                <span className="m14-legend-dot" style={{ background: '#38bdf8' }} />
                保护范围面积
              </span>
              <span>
                <span className="m14-legend-dot" style={{ background: '#fbbf24' }} />
                与施工范围相交面积
              </span>
            </div>
            <span>单位：公顷</span>
          </div>

          {loading && !data ? (
            <div className="jihei-empty">正在加载地块面积分布...</div>
          ) : (
            <AreaBarChart
              items={data?.areaDistribution ?? []}
              selectedId={selectedParcelId}
              onSelect={(id) => setSelectedParcelId(id)}
              onOpenParcel={(id) => onJumpToParcel(id)}
            />
          )}
        </div>

        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">问题闭环进度</span>
            </div>
            <span className="m14-card-sub">按已确认事项统计</span>
          </div>

          <div className="m14-closure-body">
            <ClosureDonut
              total={data?.closureStats.confirmedCount ?? 10}
              pendingRectify={data?.closureStats.pendingRectify ?? 2}
              rectifying={data?.closureStats.rectifying ?? 3}
              pendingReview={data?.closureStats.pendingReview ?? 1}
              closed={data?.closureStats.closed ?? 4}
            />

            <div className="m14-closure-list">
              <div className="m14-closure-row">
                <span className="m14-closure-name">
                  <span className="m14-closure-dot" style={{ background: '#fbbf24' }} />
                  待整改
                </span>
                <span className="m14-closure-count">
                  <strong>{data?.closureStats.pendingRectify ?? 2}</strong>项
                </span>
              </div>
              <div className="m14-closure-row">
                <span className="m14-closure-name">
                  <span className="m14-closure-dot" style={{ background: '#38bdf8' }} />
                  整改中
                </span>
                <span className="m14-closure-count">
                  <strong>{data?.closureStats.rectifying ?? 3}</strong>项
                </span>
              </div>
              <div className="m14-closure-row">
                <span className="m14-closure-name">
                  <span className="m14-closure-dot" style={{ background: '#818cf8' }} />
                  待复核
                </span>
                <span className="m14-closure-count">
                  <strong>{data?.closureStats.pendingReview ?? 1}</strong>项
                </span>
              </div>
              <div className="m14-closure-row">
                <span className="m14-closure-name">
                  <span className="m14-closure-dot" style={{ background: '#34d399' }} />
                  已销项
                </span>
                <span className="m14-closure-count">
                  <strong>{data?.closureStats.closed ?? 4}</strong>项
                </span>
              </div>
            </div>

            <div className="m14-closure-sidebox">
              <div>
                <div className="m14-side-stat-label">待核查线索</div>
                <div className="m14-side-stat-val" style={{ color: '#38bdf8' }}>
                  {data?.closureStats.clueCount ?? 2}{' '}
                  <span className="text-xs font-normal text-sky-200/75">条</span>
                </div>
              </div>
              <div>
                <div className="m14-side-stat-label">超期未销项</div>
                <div className="m14-side-stat-val" style={{ color: '#fbbf24' }}>
                  {data?.closureStats.overdueCount ?? 2}{' '}
                  <span className="text-xs font-normal text-sky-200/75">项</span>
                </div>
              </div>
            </div>
          </div>

          <div className="m14-card-foot-note">
            <span>待核查线索单列。超期标记计入对应办理状态，销项率按已销项数 / 已确认问题数计算。</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Topsoil Workload + Issue Detail Table */}
      <div className="m14-overview-bot">
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">表土保护工作量</span>
            </div>
            <span className="m14-card-sub">累计完成 / 阶段计划</span>
          </div>

          <div className="flex items-center justify-between text-xs text-sky-200/70 mb-2">
            <span>统计来源 地块保护台账</span>
            <span>单位: m³</span>
          </div>

          <div className="m14-workload-list">
            <div>
              <div className="m14-progress-head">
                <span>表土剥离</span>
                <span style={{ color: '#38bdf8' }}>
                  {(data?.workload.stripPct ?? 80).toFixed(1)}%
                </span>
              </div>
              <div className="m14-progress-track">
                <div
                  className="m14-progress-fill"
                  style={{
                    width: `${Math.min(100, data?.workload.stripPct ?? 80)}%`,
                    background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
                  }}
                />
              </div>
              <div className="m14-progress-meta">
                <span>
                  累计完成{' '}
                  <strong className="text-white">
                    {(data?.workload.stripDone ?? 12000).toLocaleString()}
                  </strong>
                </span>
                <span>计划 {(data?.workload.stripPlan ?? 15000).toLocaleString()}</span>
              </div>
            </div>

            <div>
              <div className="m14-progress-head">
                <span>表土回复</span>
                <span style={{ color: '#34d399' }}>
                  {(data?.workload.backfillPct ?? 76).toFixed(1)}%
                </span>
              </div>
              <div className="m14-progress-track">
                <div
                  className="m14-progress-fill"
                  style={{
                    width: `${Math.min(100, data?.workload.backfillPct ?? 76)}%`,
                    background: 'linear-gradient(90deg, #059669, #34d399)',
                  }}
                />
              </div>
              <div className="m14-progress-meta">
                <span>
                  累计完成{' '}
                  <strong className="text-white">
                    {(data?.workload.backfillDone ?? 7600).toLocaleString()}
                  </strong>
                </span>
                <span>计划 {(data?.workload.backfillPlan ?? 10000).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="m14-card-foot-note">
            <span>统计截至 {data?.workload.updatedLabel ?? '2026-11-25 10:00'}</span>
            <button
              type="button"
              className="m14-link-btn"
              onClick={() => onJumpToParcel(selectedParcelId)}
            >
              查看地块台账 ›
            </button>
          </div>
        </div>

        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">问题办理明细</span>
            </div>
            <span className="m14-card-sub">最新办理记录</span>
          </div>

          <div className="m14-seg-tabs">
            <button
              type="button"
              className={`m14-seg-btn ${issueTab === 'confirmed' ? 'active' : ''}`}
              onClick={() => {
                setIssueTab('confirmed');
                setPage(1);
              }}
            >
              <span>已确认问题</span>
              <strong>{data?.confirmedIssues.length ?? 0}</strong>
            </button>
            <button
              type="button"
              className={`m14-seg-btn ${issueTab === 'overdue' ? 'active' : ''}`}
              onClick={() => {
                setIssueTab('overdue');
                setPage(1);
              }}
            >
              <span>超期未销项</span>
              <strong style={{ color: '#fbbf24' }}>{data?.overdueIssues.length ?? 0}</strong>
            </button>
          </div>

          <div className="m14-table-wrap">
            <table className="m14-table">
              <thead>
                <tr>
                  <th>事项编号</th>
                  <th>地块</th>
                  <th>问题事项</th>
                  <th>当前状态</th>
                  <th>最近办理</th>
                  <th>办理标记</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pagedRows.length > 0 ? (
                  pagedRows.map((row) => (
                    <tr key={row.id}>
                      <td className="font-semibold text-sky-100">{row.id}</td>
                      <td>{row.parcelId}</td>
                      <td>{row.title}</td>
                      <td>
                        <span className={statusPillClass(row.status)}>{row.status}</span>
                      </td>
                      <td>{row.latestDate}</td>
                      <td style={{ color: row.isOverdue ? '#fbbf24' : '#cbd5e1' }}>
                        {row.handleTag}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="m14-link-btn"
                          onClick={() => onJumpToIssue(row.id)}
                        >
                          查看事项 ›
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center text-sky-200/60 py-6">
                      当前筛选条件下暂无问题记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="m14-pager">
            <span>
              当前显示 {pagedRows.length} 条，共 {activeRows.length} 条
            </span>
            <div className="m14-page-btns">
              <button
                type="button"
                className="m14-page-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ‹
              </button>
              <span>
                {page} / {totalPages} 页
              </span>
              <button
                type="button"
                className="m14-page-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
