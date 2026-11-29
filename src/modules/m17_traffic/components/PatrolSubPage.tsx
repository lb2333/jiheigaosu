'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  FileText,
  Flag,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficPatrolDTO } from '../types';

interface PatrolSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

function patrolPillClass(status: string): string {
  if (status === '已办结') return 'm17-pill ok';
  if (status === '待复核') return 'm17-pill info';
  if (status === '处置中') return 'm17-pill warn';
  return 'm17-pill warn';
}

export function PatrolSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: PatrolSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [statusFilter, setStatusFilter] = useState('all');
  const [draftStatus, setDraftStatus] = useState('all');

  const [issues, setIssues] = useState<TrafficPatrolDTO[]>([]);
  const [kpis, setKpis] = useState({
    total: 6,
    pendingDisposal: 1,
    disposing: 2,
    pendingReview: 1,
    closed: 2,
  });
  const [sourceTab, setSourceTab] = useState<'all' | '现场巡查' | '视频核查'>('all');
  const [selectedId, setSelectedId] = useState('XC-1125-007');
  const [photoTab, setPhotoTab] = useState<'finding' | 'disposal' | 'review'>('review');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStake, setNewStake] = useState('K133+320');
  const [newSource, setNewSource] = useState<'现场巡查' | '视频核查'>('现场巡查');
  const [newDesc, setNewDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  const loadPatrols = useCallback(
    async (preferId?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          sectionId,
          direction,
          status: statusFilter,
        });
        const res = await fetch(`/api/v1/m17/patrols?${params.toString()}`);
        if (!res.ok) return;
        const json = await res.json();
        const list: TrafficPatrolDTO[] = json.issues ?? [];
        setIssues(list);
        if (json.kpis) setKpis(json.kpis);
        const target = preferId && list.some((i) => i.id === preferId) ? preferId : list[0]?.id;
        if (target) setSelectedId(target);
      } finally {
        setLoading(false);
      }
    },
    [sectionId, direction, statusFilter]
  );

  useEffect(() => {
    void loadPatrols();
  }, [loadPatrols]);

  const filteredList = useMemo(() => {
    if (sourceTab === 'all') return issues;
    return issues.filter((i) => i.sourceType === sourceTab);
  }, [issues, sourceTab]);

  const selectedIssue = useMemo(
    () => filteredList.find((i) => i.id === selectedId) ?? filteredList[0] ?? null,
    [filteredList, selectedId]
  );

  const activePhoto = useMemo(() => {
    if (!selectedIssue) return null;
    return (
      selectedIssue.photos.find((p) => p.tabKey === photoTab) ??
      selectedIssue.photos[selectedIssue.photos.length - 1] ??
      null
    );
  }, [selectedIssue, photoTab]);

  const nextStep: { label: string; status: '处置中' | '待复核' | '已办结' } | null =
    useMemo(() => {
      if (!selectedIssue) return null;
      if (selectedIssue.status === '待处置') return { label: '派发保通班组处置', status: '处置中' };
      if (selectedIssue.status === '处置中') return { label: '提交处置结果待复核', status: '待复核' };
      if (selectedIssue.status === '待复核') return { label: '现场复核通过并办结', status: '已办结' };
      return null;
    }, [selectedIssue]);

  async function handleAdvance() {
    if (!selectedIssue || !nextStep) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/m17/patrols/${encodeURIComponent(selectedIssue.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStep.status }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast(json?.error || '更新巡查状态失败');
        return;
      }
      showToast(`${selectedIssue.id} 已推进至「${nextStep.status}」`);
      await loadPatrols(selectedIssue.id);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreatePatrol(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/m17/patrols', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionId,
          direction,
          title: newTitle.trim(),
          stake: newStake.trim(),
          sourceType: newSource,
          findingDesc: newDesc.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast(json?.error || '登记巡查事项失败');
        return;
      }
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      showToast(`已登记保通巡查事项 ${json.issue.id}`);
      await loadPatrols(json.issue.id);
    } finally {
      setSubmitting(false);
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
            <span>巡查日期</span>
            <select className="m17-select" defaultValue="2026-11-25">
              <option value="2026-11-25">2026-11-25</option>
            </select>
          </label>
          <label className="m17-filter-item">
            <span>办理状态</span>
            <select
              className="m17-select"
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
            >
              <option value="all">全部状态</option>
              <option value="待处置">待处置</option>
              <option value="处置中">处置中</option>
              <option value="待复核">待复核</option>
              <option value="已办结">已办结</option>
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
              setStatusFilter(draftStatus);
              showToast('已刷新保通巡查与处置台账');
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
              setDraftStatus('all');
              setStatusFilter('all');
              setSourceTab('all');
              showToast('已重置巡查台账筛选');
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
            <span className="m17-card-title">施工保通巡查概况</span>
            <span className="m17-card-sub">截至 2026-11-25 10:00</span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <FileText size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">当日巡查事项</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{kpis.total}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Flag size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">待处置</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{kpis.pendingDisposal}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Activity size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">处置中</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{kpis.disposing}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Clock size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">待复核</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{kpis.pendingReview}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <ShieldCheck size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">已办结</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#4ade80' }}>{kpis.closed}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Column Workbench */}
      <div className="m17-patrol-grid">
        {/* Left List */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">巡查事项台账</span>
            </div>
            <button
              type="button"
              className="m17-link-btn inline-flex items-center gap-1"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={12} />
              <span>登记</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 mb-2.5 flex-wrap">
            {[
              { key: 'all' as const, label: `全部 ${issues.length}` },
              { key: '现场巡查' as const, label: '现场巡查' },
              { key: '视频核查' as const, label: '视频核查' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                className={`px-2.5 py-1 rounded text-xs cursor-pointer border ${
                  sourceTab === t.key
                    ? 'bg-sky-500/20 border-sky-400/65 text-white font-semibold'
                    : 'bg-slate-900/60 border-sky-300/20 text-sky-200/80'
                }`}
                onClick={() => setSourceTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 overflow-y-auto flex-1">
            {loading && !issues.length ? (
              <div className="jihei-empty">正在加载巡查事项...</div>
            ) : (
              filteredList.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={`m17-list-card ${selectedIssue?.id === it.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedId(it.id);
                    setPhotoTab(it.status === '已办结' ? 'review' : 'finding');
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-semibold text-white">{it.title}</span>
                    <span className={patrolPillClass(it.status)}>{it.status}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-sky-200/75 mt-1.5">
                    <span>
                      {it.stake} | {it.sourceType}
                    </span>
                    <span>{it.reportedAt}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="m17-foot-note">
            <span>共 {filteredList.length} 条事项</span>
            <span className="m17-pill info">1</span>
          </div>
        </div>

        {/* Center Details & Evidence Photo */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">事项详情与现场证据</span>
            </div>
            <span className="m17-card-sub">{selectedIssue?.id ?? '—'}</span>
          </div>

          {selectedIssue ? (
            <>
              <div className="flex items-center gap-2.5">
                <h3 className="text-[17px] font-bold text-white m-0">{selectedIssue.title}</h3>
                <span className={patrolPillClass(selectedIssue.status)}>{selectedIssue.status}</span>
              </div>
              <div className="text-xs text-sky-200/80 mt-1 mb-2.5">
                {selectedIssue.direction} · {selectedIssue.stake} · {selectedIssue.zoneName}
              </div>

              {activePhoto ? (
                <div className="relative rounded-lg overflow-hidden border border-sky-400/25 aspect-[16/7.6] bg-slate-950">
                  <img
                    src={activePhoto.imageUrl}
                    alt={activePhoto.caption}
                    className="w-full h-full object-cover block"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded text-[11.5px] bg-slate-950/80 border border-sky-400/35 text-emerald-300">
                    ● {activePhoto.cameraTag}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 px-3 py-2 flex items-center justify-between text-xs text-white bg-gradient-to-t from-slate-950/90 to-transparent">
                    <span>{activePhoto.caption}</span>
                    <span>{activePhoto.timestamp}</span>
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-2 mt-2.5 mb-2.5">
                {(['finding', 'disposal', 'review'] as const).map((k) => {
                  const label =
                    k === 'finding' ? '发现记录' : k === 'disposal' ? '处置记录' : '复核留影';
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`px-2.5 py-1 rounded text-xs cursor-pointer border ${
                        photoTab === k
                          ? 'bg-sky-500/25 border-sky-400 text-white font-semibold'
                          : 'bg-slate-900/65 border-sky-300/20 text-sky-200/80'
                      }`}
                      onClick={() => setPhotoTab(k)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
                <div className="m17-kv-row">
                  <span>来源类型</span>
                  <strong className="text-white">{selectedIssue.sourceType}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>责任单位</span>
                  <strong className="text-white">{selectedIssue.responsibleUnit}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>关联方案</span>
                  <strong className="text-white">{selectedIssue.schemeCode}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>办理时限</span>
                  <strong className="text-white">{selectedIssue.deadline}</strong>
                </div>
              </div>

              <div className="mt-2.5 text-xs text-sky-100/85">
                <strong className="text-sky-300 mr-2">发现情况</strong>
                <span>{selectedIssue.findingDesc}</span>
              </div>
            </>
          ) : null}
        </div>

        {/* Right Timeline & Review */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">处置过程与复核</span>
            </div>
            <span className="m17-card-sub">{selectedIssue?.timeline.length ?? 0} 条办理记录</span>
          </div>

          {selectedIssue ? (
            <>
              <div className="m17-timeline">
                {selectedIssue.timeline.map((step, idx) => (
                  <div key={`${step.title}-${idx}`} className="m17-tl-item">
                    <span className={`m17-tl-dot ${step.done ? 'done' : ''}`}>
                      <Check size={11} />
                    </span>
                    <div>
                      <div className="text-[12.5px] font-semibold text-white">
                        <span className="text-sky-300 mr-1.5">{step.time}</span>
                        {step.title}
                      </div>
                      <div className="text-[11.5px] text-sky-200/75 mt-0.5">{step.actor}</div>
                      <p className="text-[11.5px] text-sky-100/80 mt-0.5 mb-0">{step.note}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="m17-green-box">
                <h4>{selectedIssue.status === '已办结' ? '✓ 复核通过' : '当前处置跟踪'}</h4>
                <p>
                  {selectedIssue.reviewResult ||
                    '保通班组正在按现场要求实施处置，完成后将留存同点位复核影像并解除待办。'}
                </p>
              </div>

              {nextStep ? (
                <div className="mt-3">
                  <button
                    type="button"
                    className="m17-btn-primary w-full justify-center"
                    disabled={submitting}
                    onClick={() => void handleAdvance()}
                  >
                    <span>{submitting ? '提交中...' : nextStep.label}</span>
                  </button>
                </div>
              ) : null}

              <div className="m17-foot-note">
                <span>关联记录</span>
                <span className="text-sky-300 font-semibold">{selectedIssue.id} ›</span>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {createOpen ? (
        <div
          className="modal-backdrop open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreateOpen(false);
          }}
        >
          <div className="modal-box">
            <div className="modal-header">
              <div className="panel-title-group">
                <span className="panel-accent-bar" />
                <span className="panel-title">登记施工保通巡查事项</span>
              </div>
              <button
                type="button"
                className="panel-toggle-btn"
                onClick={() => setCreateOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCreatePatrol} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs text-sky-200/85">
                    <span>巡查事项标题</span>
                    <input
                      type="text"
                      required
                      className="m17-select w-full mt-1"
                      placeholder="例如：防撞桶局部偏位"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs text-sky-200/85">
                    <span>发现桩号</span>
                    <input
                      type="text"
                      required
                      className="m17-select w-full mt-1"
                      value={newStake}
                      onChange={(e) => setNewStake(e.target.value)}
                    />
                  </label>
                </div>
                <label className="block text-xs text-sky-200/85">
                  <span>来源类型</span>
                  <select
                    className="m17-select w-full mt-1"
                    value={newSource}
                    onChange={(e) => setNewSource(e.target.value as '现场巡查' | '视频核查')}
                  >
                    <option value="现场巡查">现场巡查</option>
                    <option value="视频核查">视频核查</option>
                  </select>
                </label>
                <label className="block text-xs text-sky-200/85">
                  <span>现场发现情况</span>
                  <textarea
                    rows={3}
                    required
                    className="w-full mt-1 rounded-md border border-sky-400/35 bg-slate-950/75 px-3 py-2 text-xs text-sky-50 outline-none focus:border-cyan-400"
                    placeholder="填写导改设施状态、隔离连续性或通行影响情况..."
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    className="m17-btn-ghost"
                    onClick={() => setCreateOpen(false)}
                  >
                    取消
                  </button>
                  <button type="submit" className="m17-btn-primary" disabled={submitting}>
                    {submitting ? '提交中...' : '确认登记'}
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
