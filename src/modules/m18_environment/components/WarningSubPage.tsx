'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  CloudRain,
  Clock,
  Link2,
  RotateCcw,
  Search,
  Send,
  Wind,
} from 'lucide-react';
import type { EnvWarningDTO, EnvWarningPayload } from '../types';

export function WarningSubPage() {
  const router = useRouter();
  const [sectionId, setSectionId] = useState('all');
  const [sourceType, setSourceType] = useState('all');
  const [status, setStatus] = useState('all');
  const [statDate, setStatDate] = useState('2026-11-25');
  const [data, setData] = useState<EnvWarningPayload | null>(null);
  const [selectedId, setSelectedId] = useState('ENV-20261125-001');
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (sectionId !== 'all') qs.set('sectionId', sectionId);
    if (sourceType !== 'all') qs.set('sourceType', sourceType);
    if (status !== 'all') qs.set('status', status);
    const res = await fetch(`/api/v1/m18/warnings?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as EnvWarningPayload;
    setData(json);
    if (json.warnings.length > 0 && !json.warnings.some((w) => w.id === selectedId)) {
      setSelectedId(json.warnings[0].id);
    }
  }, [sectionId, sourceType, status, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedWarning: EnvWarningDTO | null = useMemo(() => {
    if (!data) return null;
    return (
      data.warnings.find((w) => w.id === selectedId) ??
      data.allWarnings.find((w) => w.id === selectedId) ??
      data.warnings[0] ??
      null
    );
  }, [data, selectedId]);

  const handleAction = async (action: 'dispatch_inspection' | 'resolve' | 'reopen') => {
    if (!selectedWarning || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/m18/warnings/${selectedWarning.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="m18-root">
      {/* Filter Bar */}
      <div className="m18-filter-bar">
        <div className="m18-filter-group">
          <label className="m18-filter-item">
            <span>所属工区</span>
            <select
              className="m18-filter-select"
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
            >
              <option value="all">全部工区</option>
              <option value="sec1">一工区</option>
              <option value="sec2">二工区</option>
              <option value="sec3">三工区</option>
              <option value="sec4">四工区</option>
              <option value="sec5">五工区</option>
              <option value="sec6">六工区</option>
            </select>
          </label>
          <label className="m18-filter-item">
            <span>信息来源</span>
            <select
              className="m18-filter-select"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
            >
              <option value="all">全部来源</option>
              <option value="项目阈值">项目阈值监测</option>
              <option value="气象部门">气象部门 接口演示</option>
            </select>
          </label>
          <label className="m18-filter-item">
            <span>预警状态</span>
            <select
              className="m18-filter-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">全部状态</option>
              <option value="生效中">生效中</option>
              <option value="已解除">已解除</option>
            </select>
          </label>
          <label className="m18-filter-item">
            <span>统计日期</span>
            <select
              className="m18-filter-select"
              value={statDate}
              onChange={(e) => setStatDate(e.target.value)}
            >
              <option value="2026-11-25">2026-11-25</option>
              <option value="2026-11-24">2026-11-24</option>
            </select>
          </label>
        </div>

        <div className="m18-filter-actions">
          <button type="button" className="m18-btn m18-btn-primary" onClick={() => void loadData()}>
            <Search size={14} /> 查询
          </button>
          <button
            type="button"
            className="m18-btn m18-btn-ghost"
            onClick={() => {
              setSectionId('all');
              setSourceType('all');
              setStatus('all');
              setSelectedId('ENV-20261125-001');
            }}
          >
            <RotateCcw size={14} /> 重置
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="m18-kpi-row cols-4">
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon">
            <Bell size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">本日预警记录</div>
            <div className="m18-kpi-val">
              {data?.allWarnings.length ?? 3}
              <span className="m18-kpi-unit">条</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon warn">
            <CloudRain size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">生效中</div>
            <div className="m18-kpi-val warn">
              {data?.kpis.activeTotal ?? 2}
              <span className="m18-kpi-unit">条</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon">
            <Clock size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">关联现场核查</div>
            <div className="m18-kpi-val cyan">
              2<span className="m18-kpi-unit">项</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon ok">
            <CheckCircle2 size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">已解除</div>
            <div className="m18-kpi-val ok">
              {(data?.allWarnings.filter((w) => w.status === '已解除').length ?? 1)}
              <span className="m18-kpi-unit">条</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Main */}
      <div className="m18-warning-grid">
        {/* Left: Table + Affected Sections */}
        <div className="m18-left-stack">
          <div className="m18-panel" style={{ flex: 1 }}>
            <div className="m18-panel-header">
              <span className="m18-panel-title">预警信息列表</span>
              <span className="m18-panel-meta">
                {statDate} 共 {data?.warnings.length ?? 0} 条
              </span>
            </div>

            <div className="m18-table-wrap">
              <table className="m18-table">
                <thead>
                  <tr>
                    <th>预警名称 / 编号</th>
                    <th>信息来源</th>
                    <th>影响范围</th>
                    <th>发布时间</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.warnings ?? []).map((w) => (
                    <tr
                      key={w.id}
                      className={selectedWarning?.id === w.id ? 'active' : ''}
                      onClick={() => setSelectedId(w.id)}
                    >
                      <td>
                        <div style={{ fontWeight: 700, color: '#f8fafc', display: 'flex', alignItems: 'center', gap: 6 }}>
                          {w.sourceType.includes('气象部门') ? (
                            <Wind size={14} color="#38bdf8" />
                          ) : (
                            <CloudRain size={14} color={w.status === '生效中' ? '#fbbf24' : '#94a3b8'} />
                          )}
                          {w.title}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{w.id}</div>
                      </td>
                      <td>{w.sourceType}</td>
                      <td>
                        <div>{w.sectionLabel}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{w.facilityLabel}</div>
                      </td>
                      <td>{w.publishedAt}</td>
                      <td>
                        <span className={`m18-badge ${w.status === '生效中' ? 'warn' : 'muted'}`}>
                          {w.status}
                        </span>
                      </td>
                      <td>
                        <span style={{ color: '#38bdf8', fontWeight: 600 }}>查看</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="m18-panel">
            <div className="m18-panel-header">
              <span className="m18-panel-title">生效预警影响范围</span>
              <span className="m18-panel-meta">按施工工区</span>
            </div>
            <div className="m18-sec-grid">
              {(data?.sectionImpacts ?? []).map((sec) => (
                <div
                  key={sec.sectionId}
                  className={`m18-sec-card ${sec.status !== 'normal' ? sec.status : ''}`}
                  style={{ cursor: sec.warningId ? 'pointer' : 'default' }}
                  onClick={() => sec.warningId && setSelectedId(sec.warningId)}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#f8fafc', marginBottom: 4 }}>
                    {sec.sectionName}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color:
                        sec.status === 'threshold'
                          ? '#fbbf24'
                          : sec.status === 'blue'
                            ? '#38bdf8'
                            : 'var(--text-muted)',
                    }}
                  >
                    {sec.levelLabel}
                  </div>
                </div>
              ))}
            </div>
            <div
              style={{
                marginTop: 10,
                padding: '7px 11px',
                borderRadius: 6,
                background: 'rgba(14, 52, 98, 0.35)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                fontSize: 12,
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Wind size={14} color="#38bdf8" />
              <strong style={{ color: '#38bdf8' }}>大风蓝色预警</strong>
              <span>五、六工区 13:10-18:00 解除以气象部门更新为准</span>
            </div>
          </div>
        </div>

        {/* Right: Warning Details + Timeline + Actions */}
        <div className="m18-panel">
          <div className="m18-panel-header">
            <span className="m18-panel-title">预警详情与办理记录</span>
            <span className="m18-panel-meta">{selectedWarning?.sectionLabel ?? '--'}</span>
          </div>

          {selectedWarning && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 8 }}>
                    {selectedWarning.id}
                  </span>
                  <span style={{ fontSize: 17, fontWeight: 700, color: '#f8fafc' }}>
                    {selectedWarning.title}
                  </span>
                </div>
                <span className={`m18-badge ${selectedWarning.status === '生效中' ? 'warn' : 'muted'}`}>
                  {selectedWarning.levelLabel}
                </span>
              </div>

              <div
                style={{
                  marginTop: 10,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: '6px 12px',
                  fontSize: 12,
                  color: 'var(--text-sub)',
                }}
              >
                <div>信息来源：{selectedWarning.sourceType}</div>
                <div>监测点：{selectedWarning.stationName || '--'}</div>
                <div>
                  影响设施：{selectedWarning.facilityLabel} · {selectedWarning.stake}
                </div>
                <div>有效时段：{selectedWarning.validPeriod}</div>
              </div>

              <div
                style={{
                  marginTop: 10,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 6,
                  background: 'rgba(8, 26, 54, 0.78)',
                  border: '1px solid rgba(56, 189, 248, 0.16)',
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {selectedWarning.triggerLabel}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#fbbf24', marginTop: 2 }}>
                    {selectedWarning.triggerVal}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {selectedWarning.thresholdLabel}
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginTop: 3 }}>
                    {selectedWarning.thresholdVal}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {selectedWarning.extraLabel}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#38bdf8', marginTop: 2 }}>
                    {selectedWarning.extraVal}
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: 13.5, fontWeight: 700, color: '#e2e8f0' }}>推送与处置记录</span>
                {selectedWarning.linkedInspectionId && (
                  <span className="m18-badge info">
                    关联核查 {selectedWarning.linkedInspectionId}
                  </span>
                )}
              </div>

              <div className="m18-timeline" style={{ flex: 1 }}>
                {selectedWarning.timeline.map((step, idx) => (
                  <div key={`${step.time}-${idx}`} className="m18-timeline-item">
                    <span className="m18-timeline-time">{step.time}</span>
                    <div className="m18-timeline-body">
                      <div style={{ fontWeight: 600, color: '#f1f7ff' }}>{step.title}</div>
                      <div style={{ color: 'var(--text-sub)', marginTop: 2 }}>{step.note}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  marginTop: 14,
                  paddingTop: 10,
                  borderTop: '1px solid rgba(56, 189, 248, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  解除情况：<strong style={{ color: '#fbbf24' }}>{selectedWarning.clearanceNote}</strong>
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {!selectedWarning.linkedInspectionId && (
                    <button
                      type="button"
                      disabled={busy}
                      className="m18-btn m18-btn-warn"
                      onClick={() => void handleAction('dispatch_inspection')}
                    >
                      <Send size={13} /> 派发核查
                    </button>
                  )}
                  {selectedWarning.status === '生效中' ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="m18-btn m18-btn-ok"
                      onClick={() => void handleAction('resolve')}
                    >
                      <CheckCircle2 size={13} /> 解除预警
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      className="m18-btn m18-btn-ghost"
                      onClick={() => void handleAction('reopen')}
                    >
                      重新激活
                    </button>
                  )}
                  <button
                    type="button"
                    className="m18-btn m18-btn-primary"
                    onClick={() => router.push('/environment/inspection')}
                  >
                    <Link2 size={13} /> 查看关联核查
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
