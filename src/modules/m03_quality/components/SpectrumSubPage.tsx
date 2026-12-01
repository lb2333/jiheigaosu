'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, RotateCcw, Search, Sparkles } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { QualitySubPageProps } from './shared';

interface SpectrumSample {
  id: string;
  sectionId: string;
  sectionName: string;
  station: string;
  batchCode: string;
  grade: string;
  sampledAt: string;
  similarityPct: number;
  carbonylIdx: number;
  sulfoxideIdx: number;
  sbsRatioPct: number;
  judge: string;
  analyzer: string;
  spectrumCurve: number[];
  baselineCurve: number[];
  note: string;
}

interface SpectrumResponse {
  wavenumbers: number[];
  kpis: {
    totalSamples: number;
    avgSimilarityPct: number;
    passCount: number;
    driftAlertCount: number;
  };
  items: SpectrumSample[];
}

export function SpectrumSubPage({
  activeSectionId,
  sections,
  onSectionSelect,
  onResetGlobalSection,
  showToast,
}: QualitySubPageProps) {
  const [resultFilter, setResultFilter] = useState('全部');
  const [data, setData] = useState<SpectrumResponse | null>(null);
  const [selectedId, setSelectedId] = useState('FTIR-20261125-01');

  const fetchSpectrum = useCallback(async () => {
    const qs = new URLSearchParams();
    if (activeSectionId) qs.set('sectionId', activeSectionId);
    if (resultFilter !== '全部') qs.set('result', resultFilter);
    const res = await fetch(`/api/v1/m03/spectrum?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as SpectrumResponse;
    setData(json);
    if (json.items.length && !json.items.some((i) => i.id === selectedId)) {
      setSelectedId(json.items[0].id);
    }
  }, [activeSectionId, resultFilter, selectedId]);

  useEffect(() => {
    void fetchSpectrum();
  }, [fetchSpectrum]);

  const items = data?.items ?? [];
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const wavenumbers = data?.wavenumbers ?? [4000, 3500, 3000, 2850, 2400, 1735, 1600, 1455, 1375, 1030, 810, 650];

  const renderPoints = (vals: number[]) =>
    vals
      .map((v, idx) => {
        const x = 36 + (idx / Math.max(1, vals.length - 1)) * 540;
        const y = 165 - Math.min(1, Math.max(0, v)) * 135;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <>
      <div className="glass-panel m03-filter-panel">
        <div className="m03-filter-fields">
          <div className="m03-field">
            <span className="m03-field-label">所属工区</span>
            <select
              className="glass-select m03-select"
              value={activeSectionId ?? ''}
              onChange={(e) => onSectionSelect(e.target.value)}
            >
              <option value="">全部工区</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="m03-field">
            <span className="m03-field-label">光谱判定</span>
            <select
              className="glass-select m03-select"
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
            >
              <option value="全部">全部样本</option>
              <option value="合格">一致(合格)</option>
              <option value="预警">特征峰漂移(预警)</option>
            </select>
          </div>
        </div>
        <div className="m03-filter-actions">
          <button
            type="button"
            className="m03-btn-query"
            onClick={() => {
              void fetchSpectrum();
              showToast('已刷新红外光谱样本分析结果');
            }}
          >
            <Search size={14} /> <span>查询</span>
          </button>
          <button
            type="button"
            className="dock-btn m03-btn-outline"
            onClick={() => {
              setResultFilter('全部');
              onResetGlobalSection();
              showToast('已重置沥青光谱检测筛选条件');
            }}
          >
            <RotateCcw size={14} /> <span>重置</span>
          </button>
        </div>
      </div>

      <div className="m03-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico cyan"><Activity size={18} /></div>
          <div>
            <div className="m03-kpi-label">本周红外快检样本</div>
            <div className="m03-kpi-val cyan">{data?.kpis.totalSamples ?? 4} <span>份</span></div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico blue"><Sparkles size={18} /></div>
          <div>
            <div className="m03-kpi-label">平均指纹谱相似度</div>
            <div className="m03-kpi-val blue">{(data?.kpis.avgSimilarityPct ?? 95.3).toFixed(1)} <span>%</span></div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico green"><CheckCircle2 size={18} /></div>
          <div>
            <div className="m03-kpi-label">配方一致批次</div>
            <div className="m03-kpi-val green">{data?.kpis.passCount ?? 3} <span>批</span></div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico gold"><AlertTriangle size={18} /></div>
          <div>
            <div className="m03-kpi-label">特征峰漂移预警</div>
            <div className="m03-kpi-val gold">{data?.kpis.driftAlertCount ?? 1} <span>批</span></div>
          </div>
        </div>
      </div>

      <div className="m03-split-2" style={{ display: 'grid', gridTemplateColumns: '1.18fr 1fr', gap: 12 }}>
        <GlassPanel title="沥青红外光谱样本台账">
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>检测编号</th>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>工区 / 站点</th>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>沥青标号</th>
                  <th style={{ textAlign: 'right', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>相似度</th>
                  <th style={{ textAlign: 'right', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>SBS掺量</th>
                  <th style={{ textAlign: 'center', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>判定</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    style={{
                      cursor: 'pointer',
                      background: selected?.id === item.id ? 'rgba(56, 189, 248, 0.14)' : undefined,
                      borderBottom: '1px solid rgba(56,189,248,0.1)',
                    }}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <td className="tabular-nums" style={{ padding: '11px 10px', color: '#38bdf8', fontWeight: 600 }}>{item.id}</td>
                    <td style={{ padding: '11px 10px', color: '#e2e8f0' }}>{item.sectionName} · {item.station}</td>
                    <td style={{ padding: '11px 10px', color: '#cbd5e1' }}>{item.grade}</td>
                    <td className="tabular-nums" style={{ padding: '11px 10px', textAlign: 'right', color: '#38bdf8', fontWeight: 700 }}>
                      {item.similarityPct.toFixed(1)}%
                    </td>
                    <td className="tabular-nums" style={{ padding: '11px 10px', textAlign: 'right', color: '#cbd5e1' }}>
                      {item.sbsRatioPct.toFixed(2)}%
                    </td>
                    <td style={{ padding: '11px 10px', textAlign: 'center' }}>
                      <StatusBadge text={item.judge} tone={item.judge.includes('合格') ? 'ok' : 'warn'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

        <GlassPanel title={selected ? `光谱曲线对比 · ${selected.id}` : '光谱曲线对比'}>
          {selected && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94a3b8' }}>
                <span>波数范围: 4000 ~ 650 cm⁻¹ · {selected.analyzer}</span>
                <span style={{ color: '#38bdf8' }}>相似度 {selected.similarityPct.toFixed(1)}%</span>
              </div>
              <svg viewBox="0 0 600 190" style={{ width: '100%', height: 185, background: 'rgba(6, 20, 44, 0.72)', borderRadius: 8 }}>
                {[0.25, 0.5, 0.75].map((yVal) => {
                  const y = 165 - yVal * 135;
                  return <line key={yVal} x1="36" y1={y} x2="576" y2={y} stroke="rgba(148,163,184,0.16)" />;
                })}
                <polyline
                  fill="none"
                  stroke="#94a3b8"
                  strokeDasharray="5 4"
                  strokeWidth="1.6"
                  points={renderPoints(selected.baselineCurve)}
                />
                <polyline
                  fill="none"
                  stroke={selected.judge.includes('合格') ? '#38bdf8' : '#fbbf24'}
                  strokeWidth="2.4"
                  points={renderPoints(selected.spectrumCurve)}
                />
                {wavenumbers.map((wn, idx) => {
                  if (idx % 2 !== 0 && idx !== wavenumbers.length - 1) return null;
                  const x = 36 + (idx / Math.max(1, wavenumbers.length - 1)) * 540;
                  return (
                    <text key={wn} x={x - 12} y="182" fill="#94a3b8" fontSize="10">
                      {wn}
                    </text>
                  );
                })}
              </svg>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: 12 }}>
                <div className="m03-mini-stat" style={{ padding: '8px 10px', borderRadius: 6, background: 'rgba(11, 34, 70, 0.72)' }}>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>羰基老化指数</div>
                  <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: 15 }}>{selected.carbonylIdx}</div>
                </div>
                <div className="m03-mini-stat" style={{ padding: '8px 10px', borderRadius: 6, background: 'rgba(11, 34, 70, 0.72)' }}>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>亚砜老化指数</div>
                  <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: 15 }}>{selected.sulfoxideIdx}</div>
                </div>
                <div className="m03-mini-stat" style={{ padding: '8px 10px', borderRadius: 6, background: 'rgba(11, 34, 70, 0.72)' }}>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>SBS 改性剂掺量</div>
                  <div style={{ color: '#38bdf8', fontWeight: 700, fontSize: 15 }}>{selected.sbsRatioPct}%</div>
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.55 }}>{selected.note}</div>
            </div>
          )}
        </GlassPanel>
      </div>
    </>
  );
}
