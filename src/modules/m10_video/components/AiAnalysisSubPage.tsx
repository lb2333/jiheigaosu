'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Cpu, Eye, RotateCcw, Search, ShieldAlert } from 'lucide-react';
import { VideoCanvas } from './VideoCanvas';

interface AiAlertItem {
  id: string;
  sectionId: string;
  location: string;
  shortLoc: string;
  cameraId: string;
  cameraName: string;
  sceneType: string;
  algorithm: string;
  event: string;
  alertTime: string;
  confidencePct: number;
  status: string;
  linkedHazardId: string;
  snapshotLabel: string;
}

interface AiAnalysisPayload {
  kpis: {
    totalAlerts: number;
    pendingReview: number;
    confirmedCount: number;
    enabledAlgorithms: number;
  };
  algoStats: Array<{ name: string; count: number }>;
  items: AiAlertItem[];
}

export function AiAnalysisSubPage({
  activeSectionId,
  showToast,
}: {
  activeSectionId: string | null;
  showToast: (msg: string) => void;
}) {
  const router = useRouter();
  const [algorithm, setAlgorithm] = useState('all');
  const [status, setStatus] = useState('all');
  const [data, setData] = useState<AiAnalysisPayload | null>(null);
  const [selectedId, setSelectedId] = useState('');

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (activeSectionId) qs.set('sectionId', activeSectionId);
    if (algorithm !== 'all') qs.set('algorithm', algorithm);
    if (status !== 'all') qs.set('status', status);
    const res = await fetch(`/api/v1/m10/ai-analysis?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as AiAnalysisPayload;
    setData(json);
    if (json.items.length && (!selectedId || !json.items.some((i) => i.id === selectedId))) {
      setSelectedId(json.items[0].id);
    }
  }, [activeSectionId, algorithm, status, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selected = data?.items.find((i) => i.id === selectedId) ?? data?.items[0] ?? null;

  return (
    <div className="m10-page" style={{ height: '100%', paddingBottom: 16 }}>
      <div className="glass-panel m10-filter-bar">
        <div className="m10-filter-fields">
          <label className="m10-field">
            <span className="m10-field-label">识别算法</span>
            <select
              className="glass-select m10-select wide"
              value={algorithm}
              onChange={(e) => setAlgorithm(e.target.value)}
            >
              <option value="all">全部算法 (6类)</option>
              <option value="安全帽">安全帽佩戴识别</option>
              <option value="人员">人员闯入识别</option>
              <option value="反光衣">反光衣穿戴识别</option>
              <option value="烟雾">烟雾明火识别</option>
              <option value="越界">临边越界识别</option>
            </select>
          </label>
          <label className="m10-field">
            <span className="m10-field-label">核实状态</span>
            <select
              className="glass-select m10-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">全部状态</option>
              <option value="待核实">待核实</option>
              <option value="已确认">已确认</option>
            </select>
          </label>
        </div>
        <div className="m10-filter-actions">
          <button
            type="button"
            className="m10-btn-query"
            onClick={() => {
              void loadData();
              showToast('已刷新视频智能判读抓拍队列');
            }}
          >
            <Search size={13} /> 查询
          </button>
          <button
            type="button"
            className="m10-btn-outline"
            onClick={() => {
              setAlgorithm('all');
              setStatus('all');
            }}
          >
            <RotateCcw size={13} /> 重置
          </button>
        </div>
      </div>

      <div className="m10-kpi-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="m10-kpi-card">
          <div className="m10-kpi-ico"><Cpu size={16} /></div>
          <div>
            <div className="m10-kpi-lbl">在线智能识别算法</div>
            <div className="m10-kpi-num">{data?.kpis.enabledAlgorithms ?? 6} <span>类</span></div>
          </div>
        </div>
        <div className="m10-kpi-card">
          <div className="m10-kpi-ico"><Eye size={16} /></div>
          <div>
            <div className="m10-kpi-lbl">AI 抓拍识别事件</div>
            <div className="m10-kpi-num">{data?.kpis.totalAlerts ?? 0} <span>条</span></div>
          </div>
        </div>
        <div className="m10-kpi-card">
          <div className="m10-kpi-ico warn"><AlertTriangle size={16} /></div>
          <div>
            <div className="m10-kpi-lbl">待人工核实</div>
            <div className="m10-kpi-num warn">{data?.kpis.pendingReview ?? 0} <span>条</span></div>
          </div>
        </div>
        <div className="m10-kpi-card">
          <div className="m10-kpi-ico ok"><ShieldAlert size={16} /></div>
          <div>
            <div className="m10-kpi-lbl">已转安全闭环</div>
            <div className="m10-kpi-num ok">{data?.kpis.confirmedCount ?? 0} <span>条</span></div>
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.22fr 1fr',
          gap: 12,
          flex: 1,
          minHeight: 0,
        }}
      >
        <div
          className="glass-panel"
          style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}
        >
          <div className="m10-panel-header">
            <span className="m10-panel-title">智能判读识别事件队列</span>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>共 {data?.items.length ?? 0} 条</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(data?.items ?? []).map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  border: `1px solid ${selected?.id === item.id ? 'rgba(56, 189, 248, 0.8)' : 'rgba(56, 189, 248, 0.2)'}`,
                  background: selected?.id === item.id ? 'rgba(18, 60, 118, 0.7)' : 'rgba(9, 28, 58, 0.65)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: '#f8fafc' }}>
                    {item.algorithm} · {item.event}
                  </div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 3 }}>
                    {item.location} · 摄像机 {item.cameraName} · {item.alertTime}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>
                    置信度 {item.confidencePct.toFixed(1)}%
                  </div>
                  <div style={{ fontSize: 11, color: item.status === '待核实' ? '#fbbf24' : '#34d399', marginTop: 2 }}>
                    {item.status}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="glass-panel"
          style={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}
        >
          <div className="m10-panel-header">
            <span className="m10-panel-title">抓拍帧智能框选核验</span>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>{selected?.cameraId ?? '--'}</span>
          </div>
          {selected && (
            <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
              <div style={{ position: 'relative', height: 240, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(56, 189, 248, 0.28)' }}>
                <VideoCanvas
                  width={560}
                  height={240}
                  sceneType={selected.sceneType}
                  status="在线"
                  showAlarmBox
                  alarmBoxLabel={`${selected.algorithm} ${selected.confidencePct.toFixed(1)}%`}
                />
              </div>
              <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.7 }}>
                <div>抓拍时间：{selected.alertTime}</div>
                <div>点位信息：{selected.location}（{selected.cameraName}）</div>
                <div>关联安全台账：{selected.linkedHazardId || '已同步推送至安全管理预警队列'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 'auto' }}>
                <button
                  type="button"
                  className="m10-btn-query"
                  onClick={() => router.push('/safety/ai_alert')}
                >
                  进入安全AI预警闭环 &gt;
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
