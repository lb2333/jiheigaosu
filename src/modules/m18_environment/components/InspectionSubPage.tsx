'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileSearch,
  Image as ImageIcon,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { EnvInspectionDTO, EnvInspectionPayload } from '../types';

export function InspectionSubPage({ initialIssueId }: { initialIssueId?: string }) {
  const router = useRouter();
  const [sectionId, setSectionId] = useState('all');
  const [status, setStatus] = useState('all');
  const [checkDate, setCheckDate] = useState('2026-11-25');
  const [keyword, setKeyword] = useState('');
  const [data, setData] = useState<EnvInspectionPayload | null>(null);
  const [selectedId, setSelectedId] = useState(initialIssueId || 'HC-20261125-001');
  const [busy, setBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formSec, setFormSec] = useState('sec2');
  const [formFacility, setFormFacility] = useState('');
  const [formStake, setFormStake] = useState('K32+450');
  const [formDesc, setFormDesc] = useState('');

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (sectionId !== 'all') qs.set('sectionId', sectionId);
    if (status !== 'all') qs.set('status', status);
    if (keyword.trim()) qs.set('q', keyword.trim());
    const res = await fetch(`/api/v1/m18/inspections?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as EnvInspectionPayload;
    setData(json);
    if (json.issues.length > 0 && !json.issues.some((i) => i.id === selectedId)) {
      setSelectedId(json.issues[0].id);
    }
  }, [sectionId, status, keyword, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedIssue: EnvInspectionDTO | null = useMemo(() => {
    if (!data) return null;
    return data.issues.find((i) => i.id === selectedId) ?? data.issues[0] ?? null;
  }, [data, selectedId]);

  const badgeTone = (st: string) =>
    st === '已归档' ? 'ok' : st === '核查中' ? 'info' : 'warn';

  const handleTransition = async (
    action: 'start_check' | 'submit_rectify' | 'approve_close' | 'return_rectify'
  ) => {
    if (!selectedIssue || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/m18/inspections/${selectedIssue.id}`, {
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/v1/m18/inspections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle.trim(),
          sectionId: formSec,
          facilityName: formFacility.trim() || '沿线重点点位',
          stake: formStake.trim() || 'K32+450',
          findingDesc: formDesc.trim() || '施工现场例行排查环保与排水风险。',
          rectifyRequire: '清理排水并上报同位置前后对照影像。',
          responsibleUnit: '对应工区施工单位',
        }),
      });
      if (res.ok) {
        const created = (await res.json()) as { issue: EnvInspectionDTO };
        setModalOpen(false);
        setFormTitle('');
        setFormFacility('');
        setFormDesc('');
        setSelectedId(created.issue.id);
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
            <span>办理状态</span>
            <select
              className="m18-filter-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">全部状态</option>
              <option value="待核查">待核查</option>
              <option value="核查中">核查中</option>
              <option value="待复查">待复查</option>
              <option value="已归档">已归档</option>
            </select>
          </label>
          <label className="m18-filter-item">
            <span>核查日期</span>
            <select
              className="m18-filter-select"
              value={checkDate}
              onChange={(e) => setCheckDate(e.target.value)}
            >
              <option value="2026-11-25">2026-11-25</option>
            </select>
          </label>
          <label className="m18-filter-item">
            <span>关键字</span>
            <input
              type="text"
              className="m18-filter-input"
              placeholder="事项编号 / 工程位置"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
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
              setStatus('all');
              setKeyword('');
              setSelectedId('HC-20261125-001');
            }}
          >
            <RotateCcw size={14} /> 重置
          </button>
          <button type="button" className="m18-btn m18-btn-warn" onClick={() => setModalOpen(true)}>
            <Plus size={14} /> 发起核查
          </button>
        </div>
      </div>

      {/* 5 KPI Cards */}
      <div className="m18-kpi-row cols-5">
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon">
            <ClipboardCheck size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">今日核查事项</div>
            <div className="m18-kpi-val cyan">
              {data?.kpis.total ?? 4}
              <span className="m18-kpi-unit">件</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon">
            <MapPin size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">待核查</div>
            <div className="m18-kpi-val cyan">
              {data?.kpis.pendingCheck ?? 1}
              <span className="m18-kpi-unit">件</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon">
            <FileSearch size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">核查中</div>
            <div className="m18-kpi-val cyan">
              {data?.kpis.checking ?? 1}
              <span className="m18-kpi-unit">件</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon warn">
            <Clock size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">待复查</div>
            <div className="m18-kpi-val warn">
              {data?.kpis.pendingReview ?? 1}
              <span className="m18-kpi-unit">件</span>
            </div>
          </div>
        </div>
        <div className="m18-kpi-card">
          <div className="m18-kpi-icon ok">
            <CheckCircle2 size={18} />
          </div>
          <div className="m18-kpi-body">
            <div className="m18-kpi-label">已归档</div>
            <div className="m18-kpi-val ok">
              {data?.kpis.archived ?? 1}
              <span className="m18-kpi-unit">件</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Column Workbench */}
      <div className="m18-inspect-grid">
        {/* Left List */}
        <div className="m18-panel">
          <div className="m18-panel-header">
            <span className="m18-panel-title">核查事项</span>
            <span className="m18-panel-meta">共 {data?.issues.length ?? 0} 件</span>
          </div>
          <div className="m18-issue-list">
            {(data?.issues ?? []).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`m18-issue-card ${selectedIssue?.id === item.id ? 'active' : ''}`}
                onClick={() => setSelectedId(item.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ fontSize: 11, color: '#38bdf8', fontWeight: 600 }}>{item.id}</span>
                  <span className={`m18-badge ${badgeTone(item.status)}`}>{item.status}</span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#f8fafc', marginTop: 4 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  {item.sectionName} · {item.stake}
                </div>
                <div
                  style={{
                    marginTop: 6,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>{item.sourceSummary}</span>
                  <span>{item.updatedShort}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Center Details + Field Evidence Photos */}
        <div className="m18-panel">
          <div className="m18-panel-header">
            <span className="m18-panel-title">事项详情</span>
            <span className="m18-panel-meta">{selectedIssue?.id ?? '--'}</span>
          </div>

          {selectedIssue && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18, fontWeight: 700, color: '#f8fafc' }}>
                  {selectedIssue.title}
                </span>
                <span className={`m18-badge ${badgeTone(selectedIssue.status)}`}>
                  {selectedIssue.status}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-sub)', marginTop: 4, marginBottom: 10 }}>
                {selectedIssue.sectionName} · {selectedIssue.stationName} | {selectedIssue.facilityName} |{' '}
                {selectedIssue.stake}
              </div>

              <div className="m18-stat-strip-4">
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>近1小时雨量</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: '#fbbf24', marginTop: 2 }}>
                    {selectedIssue.metricVal}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>项目演示阈值</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', marginTop: 3 }}>
                    {selectedIssue.thresholdVal}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>当日累计雨量</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: '#38bdf8', marginTop: 2 }}>
                    {selectedIssue.dayTotalVal}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>提醒触发时间</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: '#f8fafc', marginTop: 2 }}>
                    {selectedIssue.triggerTime}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>现场核查：</span>
                  <span style={{ color: '#e2e8f0' }}>{selectedIssue.findingDesc}</span>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>整改要求：</span>
                  <span style={{ color: '#e2e8f0' }}>{selectedIssue.rectifyRequire}</span>
                </div>
                <div style={{ display: 'flex', gap: 22 }}>
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>责任单位：</span>
                    <strong style={{ color: '#f8fafc' }}>{selectedIssue.responsibleUnit}</strong>
                  </span>
                  <span>
                    <span style={{ color: 'var(--text-muted)' }}>整改期限：</span>
                    <strong style={{ color: '#fbbf24' }}>{selectedIssue.deadline}</strong>
                  </span>
                </div>
              </div>

              <div
                style={{
                  marginTop: 14,
                  marginBottom: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: '#e2e8f0',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ImageIcon size={14} color="#38bdf8" /> 现场影像证据
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>演示影像 · 原件 2 份</span>
              </div>

              <div className="m18-photo-grid">
                <div className="m18-photo-card">
                  <div className="m18-photo-img-wrap">
                    <img src={selectedIssue.beforePhotoUrl} alt="整改前现场影像" />
                    <span className="m18-photo-tag">整改前</span>
                    <span className="m18-photo-time">14:16</span>
                  </div>
                  <div style={{ padding: '8px 10px' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                      {selectedIssue.beforePhotoCaption}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {selectedIssue.beforePhotoMeta}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      {selectedIssue.beforePhotoUploader}
                    </div>
                  </div>
                </div>

                <div className="m18-photo-card">
                  <div className="m18-photo-img-wrap">
                    <img src={selectedIssue.afterPhotoUrl} alt="整改后现场影像" />
                    <span className="m18-photo-tag">整改后</span>
                    <span className="m18-photo-time">14:24</span>
                  </div>
                  <div style={{ padding: '8px 10px' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                      {selectedIssue.afterPhotoCaption}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {selectedIssue.afterPhotoMeta}
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      {selectedIssue.afterPhotoUploader}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Handling Progress + Linked Records */}
        <div className="m18-panel">
          <div className="m18-panel-header">
            <span className="m18-panel-title">办理进度</span>
            <span className="m18-panel-meta">截至 14:30</span>
          </div>

          {selectedIssue && (
            <>
              <div className="m18-timeline" style={{ flex: 1 }}>
                {selectedIssue.timeline.map((step, idx) => (
                  <div key={`${step.time}-${idx}`} className="m18-timeline-item">
                    <span
                      className="m18-timeline-time"
                      style={{ color: step.time === '待办理' ? '#fbbf24' : 'var(--text-muted)' }}
                    >
                      {step.time}
                    </span>
                    <div
                      className="m18-timeline-body"
                      style={{
                        borderColor:
                          step.tone === 'warn'
                            ? 'rgba(245, 158, 11, 0.55)'
                            : step.tone === 'ok'
                              ? 'rgba(16, 185, 129, 0.55)'
                              : 'rgba(56, 189, 248, 0.3)',
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          color: step.time === '待办理' ? '#fbbf24' : '#f1f7ff',
                        }}
                      >
                        {step.title}
                      </div>
                      <div style={{ color: 'var(--text-sub)', marginTop: 2 }}>{step.note}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Workflow transitions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {selectedIssue.status === '待核查' && (
                  <button
                    type="button"
                    disabled={busy}
                    className="m18-btn m18-btn-primary"
                    onClick={() => void handleTransition('start_check')}
                  >
                    到场核查
                  </button>
                )}
                {selectedIssue.status === '核查中' && (
                  <button
                    type="button"
                    disabled={busy}
                    className="m18-btn m18-btn-warn"
                    onClick={() => void handleTransition('submit_rectify')}
                  >
                    提交整改反馈
                  </button>
                )}
                {selectedIssue.status === '待复查' && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      className="m18-btn m18-btn-ok"
                      onClick={() => void handleTransition('approve_close')}
                    >
                      复查销项
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="m18-btn m18-btn-warn"
                      onClick={() => void handleTransition('return_rectify')}
                    >
                      退回整改
                    </button>
                  </>
                )}
              </div>

              {/* Linked Records */}
              <div
                style={{
                  marginTop: 14,
                  paddingTop: 10,
                  borderTop: '1px solid rgba(56, 189, 248, 0.16)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#cbd5e1' }}>关联记录</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--text-muted)' }}>原始提醒</span>
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#38bdf8',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                    onClick={() => router.push('/environment/weather?tab=warnings')}
                  >
                    {selectedIssue.warningId || '自主巡查无预警'}
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--text-muted)' }}>安全隐患</span>
                  <span style={{ color: '#38bdf8', fontWeight: 600 }}>
                    {selectedIssue.safetyHazardId || '待判定'}
                  </span>
                </div>

                <button
                  type="button"
                  className="m18-btn m18-btn-primary"
                  style={{ width: '100%', marginTop: 6, height: 34 }}
                  onClick={() => router.push('/safety/ledger')}
                >
                  <ShieldCheck size={14} /> 查看安全管理隐患台账
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create Inspection Modal */}
      {modalOpen && (
        <div className="m18-modal-backdrop">
          <form className="m18-modal-card" onSubmit={(e) => void handleCreate(e)}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#f8fafc', marginBottom: 12 }}>
              发起环境与排水核查事项
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                事项名称
                <input
                  required
                  className="m18-filter-input"
                  style={{ width: '100%', marginTop: 4 }}
                  placeholder="例如：二工区边坡截水沟雨后巡查"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                  所属工区
                  <select
                    className="m18-filter-select"
                    style={{ width: '100%', marginTop: 4 }}
                    value={formSec}
                    onChange={(e) => setFormSec(e.target.value)}
                  >
                    <option value="sec1">一工区</option>
                    <option value="sec2">二工区</option>
                    <option value="sec3">三工区</option>
                    <option value="sec4">四工区</option>
                    <option value="sec5">五工区</option>
                    <option value="sec6">六工区</option>
                  </select>
                </label>
                <label style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                  工程桩号
                  <input
                    className="m18-filter-input"
                    style={{ width: '100%', marginTop: 4 }}
                    value={formStake}
                    onChange={(e) => setFormStake(e.target.value)}
                  />
                </label>
              </div>
              <label style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                工程部位 / 设施名称
                <input
                  className="m18-filter-input"
                  style={{ width: '100%', marginTop: 4 }}
                  placeholder="桥梁示例A / 三工区料场"
                  value={formFacility}
                  onChange={(e) => setFormFacility(e.target.value)}
                />
              </label>
              <label style={{ fontSize: 12, color: 'var(--text-sub)' }}>
                现场核查说明
                <input
                  className="m18-filter-input"
                  style={{ width: '100%', marginTop: 4 }}
                  placeholder="简述现场排查要求"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="m18-btn m18-btn-ghost"
                onClick={() => setModalOpen(false)}
              >
                取消
              </button>
              <button type="submit" disabled={busy} className="m18-btn m18-btn-primary">
                提交派发
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
