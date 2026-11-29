'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Flag,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { BlacksoilEvidenceItem, BlacksoilIssueStatus } from '@/db/schema/domains/m14';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import {
  ISSUE_STATUS_OPTIONS,
  type BlacksoilIssueDTO,
  type BlacksoilIssuesResponse,
} from '../types';
import { EvidenceModal, IssueTransitionModal } from './BlacksoilModals';

interface InspectionSubPageProps {
  sectionId: string;
  initialIssueId?: string;
  onSectionChange: (secId: string) => void;
  onJumpToParcel: (parcelId: string) => void;
  showToast: (msg: string) => void;
}

function statusPillClass(status: string): string {
  if (status === '已销项') return 'm14-status-pill ok';
  if (status === '待复核') return 'm14-status-pill review';
  if (status === '整改中') return 'm14-status-pill doing';
  if (status === '待核查') return 'm14-status-pill clue';
  return 'm14-status-pill warn';
}

export function InspectionSubPage({
  sectionId,
  initialIssueId,
  onSectionChange,
  onJumpToParcel,
  showToast,
}: InspectionSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [statusFilter, setStatusFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('2026-11');
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftUnit, setDraftUnit] = useState('all');
  const [draftMonth, setDraftMonth] = useState('2026-11');

  const [data, setData] = useState<BlacksoilIssuesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [kindTab, setKindTab] = useState<'confirmed' | 'clue'>('confirmed');
  const [selectedId, setSelectedId] = useState(initialIssueId ?? 'HT-ZG-026');
  const [page, setPage] = useState(1);

  const [evidenceModal, setEvidenceModal] = useState<{
    title: string;
    evidence?: BlacksoilEvidenceItem;
    imageUrl?: string;
    caption?: string;
  } | null>(null);

  const [transitionTarget, setTransitionTarget] = useState<BlacksoilIssueStatus | null>(null);
  const [transitionSubmitting, setTransitionSubmitting] = useState(false);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  const loadIssues = useCallback(
    async (preferId?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          sectionId,
          status: statusFilter,
          unit: unitFilter,
          month: monthFilter,
        });
        const res = await fetch(`/api/v1/m14/issues?${params.toString()}`);
        if (!res.ok) return;
        const json: BlacksoilIssuesResponse = await res.json();
        setData(json);

        const targetId = preferId ?? selectedId;
        const match = json.issues.find((i) => i.id === targetId);
        if (match) {
          setKindTab(match.kind);
          setSelectedId(match.id);
        } else if (json.issues.length > 0) {
          const firstConfirmed = json.issues.find((i) => i.kind === 'confirmed') ?? json.issues[0];
          setKindTab(firstConfirmed.kind);
          setSelectedId(firstConfirmed.id);
        }
      } finally {
        setLoading(false);
      }
    },
    [sectionId, statusFilter, unitFilter, monthFilter, selectedId]
  );

  useEffect(() => {
    void loadIssues(initialIssueId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId, statusFilter, unitFilter, monthFilter, initialIssueId]);

  const confirmedList = useMemo(
    () => (data?.issues ?? []).filter((i) => i.kind === 'confirmed'),
    [data]
  );
  const clueList = useMemo(
    () => (data?.issues ?? []).filter((i) => i.kind === 'clue'),
    [data]
  );

  const tabList = kindTab === 'confirmed' ? confirmedList : clueList;
  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(tabList.length / pageSize));
  const pagedList = tabList.slice((page - 1) * pageSize, page * pageSize);

  const selectedIssue: BlacksoilIssueDTO | null = useMemo(
    () =>
      tabList.find((i) => i.id === selectedId) ??
      data?.issues.find((i) => i.id === selectedId) ??
      tabList[0] ??
      null,
    [tabList, data, selectedId]
  );

  const linkedParcel = useMemo(
    () => (data?.parcels ?? []).find((p) => p.id === selectedIssue?.parcelId) ?? null,
    [data, selectedIssue]
  );

  function handleQuery() {
    if (draftSection !== sectionId) {
      onSectionChange(draftSection);
    }
    setStatusFilter(draftStatus);
    setUnitFilter(draftUnit);
    setMonthFilter(draftMonth);
    setPage(1);
    showToast('已按条件更新核查整改台账');
  }

  function handleReset() {
    setDraftSection('sec2');
    onSectionChange('sec2');
    setDraftStatus('all');
    setDraftUnit('all');
    setDraftMonth('2026-11');
    setStatusFilter('all');
    setUnitFilter('all');
    setMonthFilter('2026-11');
    setKindTab('confirmed');
    setPage(1);
    showToast('已重置核查整改筛选条件');
  }

  async function handleTransitionSubmit(payload: {
    status: BlacksoilIssueStatus;
    note: string;
    reviewOpinion: string;
  }) {
    if (!selectedIssue) return;
    setTransitionSubmitting(true);
    setTransitionError(null);
    try {
      const res = await fetch(`/api/v1/m14/issues/${encodeURIComponent(selectedIssue.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          kind: 'confirmed',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setTransitionError(json?.error || `更新失败 (${res.status})`);
        return;
      }
      setTransitionTarget(null);
      showToast(`事项 ${selectedIssue.id} 已更新为「${payload.status}」`);
      await loadIssues(selectedIssue.id);
    } catch {
      setTransitionError('网络异常，状态更新失败');
    } finally {
      setTransitionSubmitting(false);
    }
  }

  const nextAction: { label: string; target: BlacksoilIssueStatus } | null = useMemo(() => {
    if (!selectedIssue) return null;
    if (selectedIssue.status === '待核查') return { label: '确认转整改问题', target: '待整改' };
    if (selectedIssue.status === '待整改') return { label: '开始现场整改', target: '整改中' };
    if (selectedIssue.status === '整改中') return { label: '提交整改待复核', target: '待复核' };
    if (selectedIssue.status === '待复核') return { label: '复核通过并销项', target: '已销项' };
    return null;
  }, [selectedIssue]);

  return (
    <div className="m14-root">
      {/* Filter Bar */}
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
            <span>办理状态</span>
            <select
              className="m14-filter-select"
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
            >
              <option value="all">全部状态</option>
              {ISSUE_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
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
        </div>

        <div className="m14-filter-actions">
          <button type="button" className="m14-btn-primary" onClick={handleQuery}>
            <Search size={13} />
            <span>查询</span>
          </button>
          <button type="button" className="m14-btn-ghost" onClick={handleReset}>
            <RotateCcw size={13} />
            <span>重置</span>
          </button>
        </div>
      </div>

      {/* KPI Card */}
      <div className="m14-card">
        <div className="m14-card-header">
          <div className="m14-card-title-wrap">
            <span className="m14-accent-bar" />
            <span className="m14-card-title">问题核查与办理概况</span>
            <span className="m14-card-sub">截至 2026-11-25 10:00</span>
          </div>
        </div>

        <div className="m14-kpi-grid">
          <div className="m14-kpi-item">
            <span className="m14-kpi-icon">
              <Search size={17} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">待核查线索</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{data?.kpis.clueCount ?? 2}</strong>
                <span>条</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon amber">
              <Flag size={17} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">待整改问题</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{data?.kpis.pendingRectify ?? 2}</strong>
                <span>项</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon">
              <Activity size={17} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">整改中</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{data?.kpis.rectifying ?? 3}</strong>
                <span>项</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon amber">
              <Clock size={17} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">待复核</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{data?.kpis.pendingReview ?? 1}</strong>
                <span>项</span>
              </div>
            </div>
          </div>

          <div className="m14-kpi-item">
            <span className="m14-kpi-icon green">
              <ShieldCheck size={17} />
            </span>
            <div className="m14-kpi-meta">
              <span className="m14-kpi-label">已销项</span>
              <div className="m14-kpi-val">
                <strong style={{ color: '#4ade80' }}>{data?.kpis.closed ?? 4}</strong>
                <span>项</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3-Column Workbench */}
      <div className="m14-inspect-grid">
        {/* Left: 核查整改台账 */}
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">核查整改台账</span>
            </div>
            <span className="m14-card-sub">
              {STATIC_WORK_SECTIONS.find((s) => s.id === sectionId)?.name ?? '全部工区'}
            </span>
          </div>

          <div className="m14-seg-tabs">
            <button
              type="button"
              className={`m14-seg-btn ${kindTab === 'confirmed' ? 'active' : ''}`}
              onClick={() => {
                setKindTab('confirmed');
                setPage(1);
                if (confirmedList[0]) setSelectedId(confirmedList[0].id);
              }}
            >
              <span>确认问题</span>
              <strong>{confirmedList.length}</strong>
            </button>
            <button
              type="button"
              className={`m14-seg-btn ${kindTab === 'clue' ? 'active' : ''}`}
              onClick={() => {
                setKindTab('clue');
                setPage(1);
                if (clueList[0]) setSelectedId(clueList[0].id);
              }}
            >
              <span>待核查线索</span>
              <strong>{clueList.length}</strong>
            </button>
          </div>

          <div className="m14-issue-list">
            {loading && !data ? (
              <div className="jihei-empty">正在加载台账...</div>
            ) : pagedList.length > 0 ? (
              pagedList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`m14-issue-card ${selectedIssue?.id === item.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[13px] font-semibold text-white leading-snug">
                      {item.title}
                    </span>
                    <span className={statusPillClass(item.status)}>{item.status}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-sky-200/75 mt-1.5">
                    <span>
                      {item.id} · {item.parcelId}
                    </span>
                    <span style={{ color: item.isOverdue ? '#fb923c' : '#94a3b8' }}>
                      {item.isOverdue ? '超期' : item.latestDate}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <div className="jihei-empty">当前条件暂无台账记录</div>
            )}
          </div>

          <div className="m14-pager">
            <span>
              共 {tabList.length} 条 · 显示 {pagedList.length ? `${(page - 1) * pageSize + 1}-${(page - 1) * pageSize + pagedList.length}` : '0'} 条
            </span>
            <div className="m14-page-btns">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`m14-page-btn ${p === page ? 'active' : ''}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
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

        {/* Middle: 事项详情与影像证据 */}
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">事项详情与影像证据</span>
            </div>
            <span className="m14-card-sub">{selectedIssue?.id ?? '—'}</span>
          </div>

          {selectedIssue ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[17px] font-bold text-white m-0">{selectedIssue.title}</h3>
                <span className={statusPillClass(selectedIssue.status)}>{selectedIssue.status}</span>
              </div>
              <div className="text-xs text-sky-200/80 mt-1">
                {selectedIssue.sectionName} · {selectedIssue.parcelId}
                <span className="mx-2 text-sky-400/40">|</span>
                {selectedIssue.locationLabel}
                <span className="mx-2 text-sky-400/40">|</span>
                责任单位 {selectedIssue.responsibleUnit}
              </div>

              <div className="m14-photo-compare-grid">
                <div
                  className="m14-photo-box"
                  onClick={() =>
                    setEvidenceModal({
                      title: `${selectedIssue.id} · 核查原图`,
                      imageUrl: selectedIssue.beforePhotoUrl,
                      caption: `${selectedIssue.beforePhotoCaption}（${selectedIssue.beforePhotoTime}）`,
                    })
                  }
                >
                  <img src={selectedIssue.beforePhotoUrl} alt="核查原图" />
                  <span className="m14-photo-tag">核查原图</span>
                  <div className="m14-photo-footer">
                    <span>{selectedIssue.beforePhotoCaption}</span>
                    <span>{selectedIssue.beforePhotoTime}</span>
                  </div>
                </div>

                <div
                  className="m14-photo-box"
                  onClick={() =>
                    setEvidenceModal({
                      title: `${selectedIssue.id} · 整改后留影`,
                      imageUrl: selectedIssue.afterPhotoUrl,
                      caption: `${selectedIssue.afterPhotoCaption}（${selectedIssue.afterPhotoTime}）`,
                    })
                  }
                >
                  <img src={selectedIssue.afterPhotoUrl} alt="整改后" />
                  <span className="m14-photo-tag">整改后</span>
                  <div className="m14-photo-footer">
                    <span>{selectedIssue.afterPhotoCaption}</span>
                    <span>{selectedIssue.afterPhotoTime}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-sky-100 flex items-center gap-1.5">
                  <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                  证据档案
                </span>
                <span className="text-sky-200/70">
                  {selectedIssue.evidences.length} 份资料 · 现场照片为 AI 生成示例
                </span>
              </div>

              <div className="m14-table-wrap">
                <table className="m14-table">
                  <thead>
                    <tr>
                      <th>证据环节</th>
                      <th>资料编号</th>
                      <th>来源 / 上传单位</th>
                      <th>采集日期 / 时间</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedIssue.evidences.map((ev) => (
                      <tr key={ev.docCode}>
                        <td>{ev.stage}</td>
                        <td className="font-semibold text-sky-100">{ev.docCode}</td>
                        <td>{ev.uploader}</td>
                        <td>{ev.capturedAt}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="m14-link-btn"
                            onClick={() =>
                              setEvidenceModal({
                                title: `${ev.stage} · ${ev.docCode}`,
                                evidence: ev,
                              })
                            }
                          >
                            {ev.actionLabel}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="m14-card-foot-note">
                <span>
                  所属地块 <strong className="text-white">{selectedIssue.parcelId}</strong>
                  {linkedParcel
                    ? ` · 保护面积 ${linkedParcel.areaHa.toFixed(1)} ha · 施工相交面积 ${linkedParcel.intersectAreaHa.toFixed(1)} ha`
                    : ''}
                </span>
                <button
                  type="button"
                  className="m14-link-btn"
                  onClick={() => onJumpToParcel(selectedIssue.parcelId)}
                >
                  查看地块档案 ›
                </button>
              </div>
            </>
          ) : (
            <div className="jihei-empty flex-1 flex items-center justify-center">
              请选择左侧核查整改事项
            </div>
          )}
        </div>

        {/* Right: 办理过程与复核 */}
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">办理过程与复核</span>
            </div>
            <span className="m14-card-sub">
              {selectedIssue?.timeline.length ?? 0} 项记录
            </span>
          </div>

          {selectedIssue ? (
            <>
              <div className="flex items-center justify-between text-xs text-sky-200/80 mb-3">
                <span>整改期限</span>
                <strong className="text-sky-50">{selectedIssue.deadline}</strong>
              </div>

              <div className="m14-timeline">
                {selectedIssue.timeline.map((step, idx) => (
                  <div key={`${step.title}-${idx}`} className="m14-tl-item">
                    <span className={`m14-tl-dot ${step.done ? 'done' : ''}`}>
                      <Check size={11} />
                    </span>
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-white">
                        <span>{step.title}</span>
                        <span className="text-[11.5px] font-normal text-sky-200/75">
                          {step.time}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-sky-300/85 mt-0.5">{step.actor}</div>
                      <p className="text-[11.5px] text-sky-100/75 mt-0.5 mb-0 leading-relaxed">
                        {step.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="m14-review-box">
                <div className="m14-review-box-title">复核意见</div>
                <p>
                  {selectedIssue.reviewOpinion ||
                    '当前事项正在整改推进中，待现场复核完成后签认销项意见。'}
                </p>
              </div>

              {nextAction ? (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    className="m14-btn-primary w-full justify-center"
                    onClick={() => {
                      setTransitionError(null);
                      setTransitionTarget(nextAction.target);
                    }}
                  >
                    <span>{nextAction.label}</span>
                  </button>
                </div>
              ) : null}

              <div className="m14-card-foot-note">
                <span>复核记录 {selectedIssue.reviewCode || '待生成'}</span>
                <button
                  type="button"
                  className="m14-link-btn"
                  onClick={() =>
                    setEvidenceModal({
                      title: `复核档案调阅 · ${selectedIssue.id}`,
                      evidence:
                        selectedIssue.evidences[selectedIssue.evidences.length - 1] ?? {
                          stage: '复核记录',
                          docCode: selectedIssue.reviewCode || selectedIssue.id,
                          uploader: '驻地监理组',
                          capturedAt: selectedIssue.reviewDate || selectedIssue.latestDate,
                          actionLabel: '查看记录 ›',
                          summary: selectedIssue.reviewOpinion,
                        },
                    })
                  }
                >
                  调阅档案 ›
                </button>
              </div>
            </>
          ) : (
            <div className="jihei-empty flex-1 flex items-center justify-center">暂无办理记录</div>
          )}
        </div>
      </div>

      {evidenceModal ? (
        <EvidenceModal
          title={evidenceModal.title}
          evidence={evidenceModal.evidence}
          imageUrl={evidenceModal.imageUrl}
          caption={evidenceModal.caption}
          onClose={() => setEvidenceModal(null)}
        />
      ) : null}

      {transitionTarget && selectedIssue ? (
        <IssueTransitionModal
          issue={selectedIssue}
          targetStatus={transitionTarget}
          submitting={transitionSubmitting}
          errorMsg={transitionError}
          onSubmit={handleTransitionSubmit}
          onClose={() => setTransitionTarget(null)}
        />
      ) : null}
    </div>
  );
}
