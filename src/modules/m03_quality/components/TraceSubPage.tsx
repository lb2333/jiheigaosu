'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Link2, QrCode, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { QualitySubPageProps } from './shared';

interface TraceRecord {
  traceCode: string;
  sectionId: string;
  sectionName: string;
  partName: string;
  stake: string;
  category: string;
  status: string;
  updatedAt: string;
  chain: Array<{ stage: string; actor: string; summary: string; time: string }>;
}

interface TraceResponse {
  kpis: {
    totalChains: number;
    verifiedChains: number;
    qrBindRate: string;
    avgVerifyHours: string;
  };
  records: TraceRecord[];
}

export function TraceSubPage({
  activeSectionId,
  sections,
  onSectionSelect,
  onResetGlobalSection,
  showToast,
}: QualitySubPageProps) {
  const [keyword, setKeyword] = useState('');
  const [data, setData] = useState<TraceResponse | null>(null);
  const [selectedCode, setSelectedCode] = useState('');

  const fetchTrace = useCallback(async () => {
    const qs = new URLSearchParams();
    if (activeSectionId) qs.set('sectionId', activeSectionId);
    if (keyword.trim()) qs.set('q', keyword.trim());
    const res = await fetch(`/api/v1/m03/trace?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as TraceResponse;
    setData(json);
    if (json.records.length && (!selectedCode || !json.records.some((r) => r.traceCode === selectedCode))) {
      setSelectedCode(json.records[0].traceCode);
    }
  }, [activeSectionId, keyword, selectedCode]);

  useEffect(() => {
    void fetchTrace();
  }, [fetchTrace]);

  const records = data?.records ?? [];
  const selected = records.find((r) => r.traceCode === selectedCode) ?? records[0] ?? null;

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
            <span className="m03-field-label">追溯码 / 构件</span>
            <input
              type="text"
              className="glass-select m03-select"
              style={{ minWidth: 180 }}
              placeholder="输入追溯码或构件部位"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>
        <div className="m03-filter-actions">
          <button
            type="button"
            className="m03-btn-query"
            onClick={() => {
              void fetchTrace();
              showToast('已刷新工程质量追溯链');
            }}
          >
            <Search size={14} /> <span>查询</span>
          </button>
          <button
            type="button"
            className="dock-btn m03-btn-outline"
            onClick={() => {
              setKeyword('');
              onResetGlobalSection();
              showToast('已重置质量追溯筛选条件');
            }}
          >
            <RotateCcw size={14} /> <span>重置</span>
          </button>
        </div>
      </div>

      <div className="m03-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico cyan"><Link2 size={18} /></div>
          <div>
            <div className="m03-kpi-label">已建档追溯链</div>
            <div className="m03-kpi-val cyan">{data?.kpis.totalChains ?? 10} <span>条</span></div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico green"><CheckCircle2 size={18} /></div>
          <div>
            <div className="m03-kpi-label">全链闭环核验</div>
            <div className="m03-kpi-val green">{data?.kpis.verifiedChains ?? 8} <span>条</span></div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico blue"><QrCode size={18} /></div>
          <div>
            <div className="m03-kpi-label">实体一物一码覆盖率</div>
            <div className="m03-kpi-val blue">{data?.kpis.qrBindRate ?? '99.4%'}</div>
          </div>
        </div>
        <div className="m03-kpi-card">
          <div className="m03-kpi-ico gold"><ShieldCheck size={18} /></div>
          <div>
            <div className="m03-kpi-label">平均签认归档耗时</div>
            <div className="m03-kpi-val gold">{data?.kpis.avgVerifyHours ?? '1.8 h'}</div>
          </div>
        </div>
      </div>

      <div className="m03-split-2" style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 12 }}>
        <GlassPanel title="原材 → 拌合 → 压实 → 验收追溯列表">
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>追溯编码</th>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>构件 / 批次部位</th>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>工区</th>
                  <th style={{ textAlign: 'left', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>类型</th>
                  <th style={{ textAlign: 'center', padding: '9px 10px', color: '#8bb8e8', borderBottom: '1px solid rgba(56,189,248,0.2)' }}>状态</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr
                    key={rec.traceCode}
                    style={{
                      cursor: 'pointer',
                      background: selected?.traceCode === rec.traceCode ? 'rgba(56, 189, 248, 0.14)' : undefined,
                      borderBottom: '1px solid rgba(56,189,248,0.1)',
                    }}
                    onClick={() => setSelectedCode(rec.traceCode)}
                  >
                    <td className="tabular-nums" style={{ padding: '10px', color: '#38bdf8', fontWeight: 600 }}>
                      {rec.traceCode}
                    </td>
                    <td style={{ padding: '10px', color: '#e2e8f0' }}>{rec.partName}</td>
                    <td style={{ padding: '10px', color: '#cbd5e1' }}>{rec.sectionName}</td>
                    <td style={{ padding: '10px', color: '#cbd5e1' }}>{rec.category}</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <StatusBadge text={rec.status} tone={rec.status === '全链可溯' ? 'ok' : 'warn'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

        <GlassPanel title={selected ? `追溯链路详情 · ${selected.traceCode}` : '追溯链路详情'}>
          {selected && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 13, color: '#cbd5e1' }}>
                <strong style={{ color: '#f8fafc', fontSize: 15 }}>{selected.partName}</strong>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                  {selected.sectionName} · {selected.stake} · 最近同步 {selected.updatedAt}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {selected.chain.map((node, idx) => (
                  <div
                    key={`${node.stage}-${idx}`}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: 'rgba(10, 31, 64, 0.72)',
                      borderLeft: '3px solid #38bdf8',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <strong style={{ color: '#38bdf8' }}>
                        {idx + 1}. {node.stage} · {node.actor}
                      </strong>
                      <span style={{ color: '#94a3b8' }}>{node.time}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#e2e8f0', marginTop: 4 }}>{node.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassPanel>
      </div>
    </>
  );
}
