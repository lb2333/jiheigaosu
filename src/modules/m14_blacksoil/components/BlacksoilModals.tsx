'use client';

import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { BlacksoilComplianceStatus, BlacksoilEvidenceItem, BlacksoilIssueStatus } from '@/db/schema/domains/m14';
import {
  COMPLIANCE_STATUS_OPTIONS,
  type BlacksoilIssueDTO,
  type BlacksoilParcelDTO,
} from '../types';

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="modal-backdrop open"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box">
        <div className="modal-header">
          <div className="panel-title-group">
            <span className="panel-accent-bar" />
            <span className="panel-title">{title}</span>
          </div>
          <button
            type="button"
            className="panel-toggle-btn"
            onClick={onClose}
            aria-label="关闭弹窗"
          >
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export interface ParcelReviewPayload {
  complianceStatus: BlacksoilComplianceStatus;
  topsoilCompliant: boolean;
  topsoilThicknessCm: number;
  reviewNote: string;
}

export function ParcelDetailModal({
  parcel,
  submitting,
  errorMsg,
  onSubmitReview,
  onClose,
}: {
  parcel: BlacksoilParcelDTO;
  submitting: boolean;
  errorMsg: string | null;
  onSubmitReview: (parcelId: string, payload: ParcelReviewPayload) => Promise<void>;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<BlacksoilComplianceStatus>(parcel.complianceStatus);
  const [thicknessCm, setThicknessCm] = useState<number>(parcel.topsoilThicknessCm ?? 35);
  const [reviewNote, setReviewNote] = useState<string>(parcel.reviewNote ?? '');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSubmitReview(parcel.id, {
      complianceStatus: status,
      topsoilCompliant: status === '已达标',
      topsoilThicknessCm: Number.isFinite(thicknessCm) ? thicknessCm : 35,
      reviewNote: reviewNote.trim(),
    });
  }

  return (
    <ModalShell title={`黑土地地块档案与合规核验 · ${parcel.id}`} onClose={onClose}>
      <div className="detail-grid">
        <div className="detail-stat-card">
          <span>所属工区 / 桩号</span>
          <strong>
            {parcel.sectionName} · {parcel.stake}
          </strong>
        </div>
        <div className="detail-stat-card">
          <span>保护面积 / 相交</span>
          <strong>
            {parcel.areaHa} ha / {parcel.intersectAreaHa} ha
          </strong>
        </div>
        <div className="detail-stat-card">
          <span>责任单位</span>
          <strong>{parcel.responsibleUnit}</strong>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 mt-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block text-xs text-sky-200/85">
            <span>合规核验状态</span>
            <select
              className="m14-filter-select w-full mt-1"
              value={status}
              onChange={(e) => setStatus(e.target.value as BlacksoilComplianceStatus)}
            >
              {COMPLIANCE_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-sky-200/85">
            <span>表土剥离厚度实测（cm）</span>
            <input
              type="number"
              min={0}
              max={120}
              className="m14-filter-select w-full mt-1"
              value={thicknessCm}
              onChange={(e) => setThicknessCm(Number(e.target.value))}
            />
          </label>
        </div>

        <label className="block text-xs text-sky-200/85">
          <span>现场核验备注</span>
          <textarea
            rows={2}
            className="w-full mt-1 rounded-md border border-sky-400/35 bg-slate-950/75 px-3 py-2 text-xs text-sky-50 outline-none focus:border-cyan-400"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="填写界桩检查、防尘网覆盖及表土厚度实测说明..."
          />
        </label>

        {errorMsg ? <p className="text-xs text-rose-300">{errorMsg}</p> : null}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="m14-btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="m14-btn-primary" disabled={submitting}>
            {submitting ? '保存中...' : '保存合规核验结果'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RegisterClueModal({
  parcel,
  parcels,
  submitting,
  errorMsg,
  onSubmit,
  onClose,
}: {
  parcel: BlacksoilParcelDTO | null;
  parcels: BlacksoilParcelDTO[];
  submitting: boolean;
  errorMsg: string | null;
  onSubmit: (payload: {
    parcelId: string;
    title: string;
    locationLabel: string;
    note: string;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [parcelId, setParcelId] = useState(parcel?.id ?? parcels[0]?.id ?? 'HT-02');
  const [title, setTitle] = useState('遥感变化斑块现场核查线索');
  const [locationLabel, setLocationLabel] = useState(
    parcel ? `${parcel.stake} 施工相交边缘` : '黑土地保护边界'
  );
  const [note, setNote] = useState('两期遥感卷帘对比显示地表色调变化，建议现场踏勘确认表土防护情况。');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit({
      parcelId,
      title: title.trim(),
      locationLabel: locationLabel.trim(),
      note: note.trim(),
    });
  }

  return (
    <ModalShell title="登记黑土地核查线索" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="block text-xs text-sky-200/85">
            <span>关联地块</span>
            <select
              className="m14-filter-select w-full mt-1"
              value={parcelId}
              onChange={(e) => setParcelId(e.target.value)}
            >
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-sky-200/85">
            <span>发现部位 / 桩号</span>
            <input
              type="text"
              className="m14-filter-select w-full mt-1"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
            />
          </label>
        </div>
        <label className="block text-xs text-sky-200/85">
          <span>线索摘要标题</span>
          <input
            type="text"
            required
            className="m14-filter-select w-full mt-1"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="block text-xs text-sky-200/85">
          <span>线索情况描述</span>
          <textarea
            rows={3}
            className="w-full mt-1 rounded-md border border-sky-400/35 bg-slate-950/75 px-3 py-2 text-xs text-sky-50 outline-none focus:border-cyan-400"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {errorMsg ? <p className="text-xs text-rose-300">{errorMsg}</p> : null}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="m14-btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="m14-btn-primary" disabled={submitting}>
            {submitting ? '提交中...' : '提交核查线索'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function RelatedDocsModal({
  parcel,
  onClose,
}: {
  parcel: BlacksoilParcelDTO;
  onClose: () => void;
}) {
  return (
    <ModalShell title={`地块关联资料清单 · ${parcel.id}`} onClose={onClose}>
      <p className="text-xs text-sky-200/80 mb-3">
        以下资料归档于 {parcel.sectionName}（{parcel.stake}），数据来源：{parcel.dataSource}。
      </p>
      <table className="m14-table">
        <thead>
          <tr>
            <th>资料名称</th>
            <th>地块编号</th>
            <th>责任单位</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          {(parcel.relatedDocs ?? ['用地范围图', '表土保护方案']).map((doc) => (
            <tr key={doc}>
              <td>{doc}</td>
              <td>{parcel.id}</td>
              <td>{parcel.responsibleUnit}</td>
              <td>
                <span className="m14-status-pill ok">已归档</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ModalShell>
  );
}

export function EvidenceModal({
  title,
  evidence,
  imageUrl,
  caption,
  onClose,
}: {
  title: string;
  evidence?: BlacksoilEvidenceItem | null;
  imageUrl?: string;
  caption?: string;
  onClose: () => void;
}) {
  const src = evidence?.imageUrl || imageUrl;
  return (
    <ModalShell title={title} onClose={onClose}>
      {src ? (
        <div className="rounded-lg overflow-hidden border border-sky-400/30 bg-slate-950 mb-3">
          <img
            src={src}
            alt={caption || evidence?.stage || '证据影像'}
            className="w-full max-h-[380px] object-contain"
          />
        </div>
      ) : null}
      <div className="text-xs text-sky-100/90 space-y-1.5">
        {evidence ? (
          <>
            <p>
              <strong>档案编号：</strong>
              {evidence.docCode}（{evidence.stage}）
            </p>
            <p>
              <strong>上传单位：</strong>
              {evidence.uploader} · <strong>采集时间：</strong>
              {evidence.capturedAt}
            </p>
            {evidence.summary ? (
              <p>
                <strong>档案说明：</strong>
                {evidence.summary}
              </p>
            ) : null}
          </>
        ) : (
          <p>{caption}</p>
        )}
      </div>
    </ModalShell>
  );
}

export function IssueTransitionModal({
  issue,
  targetStatus,
  submitting,
  errorMsg,
  onSubmit,
  onClose,
}: {
  issue: BlacksoilIssueDTO;
  targetStatus: BlacksoilIssueStatus;
  submitting: boolean;
  errorMsg: string | null;
  onSubmit: (payload: { status: BlacksoilIssueStatus; note: string; reviewOpinion: string }) => Promise<void>;
  onClose: () => void;
}) {
  const [note, setNote] = useState(
    targetStatus === '已销项'
      ? '现场复核覆盖范围及压实边缘，符合表土保护要求，同意销项。'
      : targetStatus === '待复核'
        ? '施工单位已完成现场整改并上传同机位照片，申请监理复核。'
        : `已安排 ${issue.responsibleUnit} 按要求开展现场整改处置。`
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSubmit({
      status: targetStatus,
      note: note.trim(),
      reviewOpinion: note.trim(),
    });
  }

  return (
    <ModalShell title={`${issue.id} · 状态流转至「${targetStatus}」`} onClose={onClose}>
      <p className="text-xs text-sky-200/80 mb-3">
        事项：{issue.title}（{issue.parcelId} · {issue.sectionName}）
      </p>
      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="block text-xs text-sky-200/85">
          <span>办理 / 复核意见</span>
          <textarea
            rows={3}
            required
            className="w-full mt-1 rounded-md border border-sky-400/35 bg-slate-950/75 px-3 py-2 text-xs text-sky-50 outline-none focus:border-cyan-400"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {errorMsg ? <p className="text-xs text-rose-300">{errorMsg}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="m14-btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="m14-btn-primary" disabled={submitting}>
            {submitting ? '提交中...' : `确认更新为${targetStatus}`}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
