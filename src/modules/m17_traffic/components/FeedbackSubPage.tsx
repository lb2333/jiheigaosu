'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Clock,
  MonitorCheck,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficStrategyDTO } from '../types';

interface FeedbackSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

export function FeedbackSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: FeedbackSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [strategies, setStrategies] = useState<TrafficStrategyDTO[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState('VSL-02-03');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  const loadStrategies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ sectionId, direction });
      const res = await fetch(`/api/v1/m17/strategies?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      const list: TrafficStrategyDTO[] = json.strategies ?? [];
      setStrategies(list);
      if (list[0]) {
        const active = list.find((s) => s.id === selectedBatchId) ?? list[0];
        setSelectedBatchId(active.id);
        if (!active.devices.some((d) => d.deviceId === selectedDeviceId)) {
          setSelectedDeviceId(active.devices[active.devices.length - 1]?.deviceId ?? '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [sectionId, direction, selectedBatchId, selectedDeviceId]);

  useEffect(() => {
    void loadStrategies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionId, direction]);

  const activeStrategy = useMemo(
    () => strategies.find((s) => s.id === selectedBatchId) ?? strategies[0] ?? null,
    [strategies, selectedBatchId]
  );

  const devices = activeStrategy?.devices ?? [];
  const selectedDevice = useMemo(
    () =>
      devices.find((d) => d.deviceId === selectedDeviceId) ??
      devices[devices.length - 1] ??
      null,
    [devices, selectedDeviceId]
  );

  const confirmedCount = devices.filter((d) => d.resultStatus === '已确认').length;
  const pendingCount = devices.length - confirmedCount;
  const pendingDevice = devices.find((d) => d.resultStatus === '待回读');

  async function handleConfirmReadback(deviceId: string) {
    if (!activeStrategy) return;
    setConfirming(true);
    try {
      const res = await fetch(`/api/v1/m17/strategies/${encodeURIComponent(activeStrategy.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm_readback', deviceId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast(json?.error || '确认设备回读失败');
        return;
      }
      showToast(`已完成设备 ${deviceId} 现场回读确认`);
      await loadStrategies();
    } finally {
      setConfirming(false);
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
            <span>执行批次</span>
            <select
              className="m17-select"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
            >
              {strategies.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.id}
                </option>
              ))}
            </select>
          </label>
          <label className="m17-filter-item">
            <span>评估范围</span>
            <select
              className="m17-select"
              defaultValue={activeStrategy?.evalScope ?? '同向·相近流量'}
            >
              <option value="同向·相近流量">同向·相近流量</option>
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
              showToast('已刷新策略下发与执行评估');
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
              showToast('已重置执行反馈筛选条件');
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
            <span className="m17-card-title">措施执行与改善情况</span>
            <span className="m17-card-sub">截至 2026-11-25 10:00</span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Send size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">本批次目标设备</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{devices.length || 3}</strong>
                <span>台</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <ShieldCheck size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">设备已接收</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>{devices.length || 3}</strong>
                <span>台</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <MonitorCheck size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">已确认显示</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#4ade80' }}>{confirmedCount}</strong>
                <span>台</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <Clock size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">待现场确认</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>{pendingCount}</strong>
                <span>台</span>
              </div>
            </div>
          </div>
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <ArrowRightLeft size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">排队长度缩短</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#34d399' }}>
                  {activeStrategy?.queueReductionM ?? 140}
                </strong>
                <span>m</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column */}
      <div className="m17-feedback-grid">
        {/* Left: 策略下发与设备反馈 */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">策略下发与设备反馈</span>
            </div>
            <span className="m17-card-sub">
              {activeStrategy?.sectionName ?? '二工区'} · {activeStrategy?.direction ?? direction}
            </span>
          </div>

          {loading && !activeStrategy ? (
            <div className="jihei-empty">正在加载设备回读台账...</div>
          ) : activeStrategy ? (
            <>
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span>
                  <strong className="text-[15px] text-white mr-2">{activeStrategy.id}</strong>
                  <span className="text-sky-200/80">分段调速与诱导</span>
                </span>
                <span className="text-sky-200/80">方案 {activeStrategy.schemeCode}</span>
              </div>

              {/* 4-Step Flow Rail */}
              <div className="grid grid-cols-4 gap-2 mb-3">
                {[
                  { label: '方案已审核', tone: 'border-sky-400/35 text-sky-100' },
                  {
                    label: `${activeStrategy.publishedAt.slice(11)} 已下发`,
                    tone: 'border-sky-400/35 text-sky-100',
                  },
                  {
                    label: `设备接收 ${devices.length}/${devices.length}`,
                    tone: 'border-sky-400/45 text-sky-200',
                  },
                  {
                    label: `现场回读 ${confirmedCount}/${devices.length}`,
                    tone:
                      confirmedCount === devices.length
                        ? 'border-emerald-400/50 text-emerald-300'
                        : 'border-amber-400/50 text-amber-300',
                  },
                ].map((step) => (
                  <div
                    key={step.label}
                    className={`text-center py-1.5 px-2 rounded text-[11.5px] bg-slate-900/75 border ${step.tone}`}
                  >
                    {step.label}
                  </div>
                ))}
              </div>

              {/* Device Table */}
              <div className="overflow-auto mb-3">
                <table className="m17-table">
                  <thead>
                    <tr>
                      <th>设备编号</th>
                      <th>布设区段</th>
                      <th>指令值 (km/h)</th>
                      <th>接收时间</th>
                      <th>回读时间</th>
                      <th>执行结果</th>
                    </tr>
                  </thead>
                  <tbody>
                    {devices.map((dev) => {
                      const isSel = selectedDevice?.deviceId === dev.deviceId;
                      return (
                        <tr
                          key={dev.deviceId}
                          className={isSel ? 'active' : ''}
                          style={{ cursor: 'pointer' }}
                          onClick={() => setSelectedDeviceId(dev.deviceId)}
                        >
                          <td className="font-semibold text-white">{dev.deviceId}</td>
                          <td>{dev.zoneName}</td>
                          <td style={{ color: '#38bdf8', fontWeight: 700 }}>{dev.commandKmh}</td>
                          <td>{dev.receivedAt}</td>
                          <td>{dev.readbackAt}</td>
                          <td>
                            <span
                              className={`m17-pill ${
                                dev.resultStatus === '已确认' ? 'ok' : 'warn'
                              }`}
                            >
                              {dev.resultStatus}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Selected Device LED Sign Preview */}
              {selectedDevice ? (
                <div className="pt-2 border-t border-sky-300/15">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-sky-100 flex items-center gap-1.5">
                      <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                      选中设备现场回读
                    </span>
                    <span className="text-sky-200/75">
                      {selectedDevice.deviceId} · {selectedDevice.deviceType}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                    <div className="m17-led-panel">
                      <div className="m17-led-sign">{selectedDevice.commandKmh}</div>
                      <div className="m17-led-text">
                        {selectedDevice.boardMessage.split(' ').map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </div>
                    </div>

                    <div className="text-xs">
                      <div className="m17-kv-row">
                        <span>设备位置</span>
                        <strong className="text-white">{selectedDevice.stake}</strong>
                      </div>
                      <div className="m17-kv-row">
                        <span>指令 / 回读</span>
                        <strong className="text-white">
                          {selectedDevice.commandKmh} /{' '}
                          {selectedDevice.readbackKmh ?? '待回读'} km/h
                        </strong>
                      </div>
                      <div className="m17-kv-row">
                        <span>回读记录</span>
                        <span className="inline-flex items-center gap-2">
                          <strong className="text-white">{selectedDevice.readbackAt}</strong>
                          {selectedDevice.resultStatus === '已确认' ? (
                            <span className="m17-pill ok">显示一致</span>
                          ) : (
                            <button
                              type="button"
                              className="m17-btn-primary"
                              disabled={confirming}
                              onClick={() => void handleConfirmReadback(selectedDevice.deviceId)}
                            >
                              {confirming ? '确认中...' : '确认回读'}
                            </button>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="m17-foot-note">
                <span>
                  <strong className="text-amber-300 mr-1.5">
                    {pendingDevice ? '待确认设备' : '全量回读状态'}
                  </strong>
                  {pendingDevice
                    ? `${pendingDevice.zoneName} ${pendingDevice.deviceId} 已接收 ${pendingDevice.commandKmh} km/h 指令，等待现场板面回读。`
                    : '本批次所有门架情报板与可变限速标志均已完成现场显示回读。'}
                </span>
              </div>
            </>
          ) : null}
        </div>

        {/* Right: 实施前后交通指标对比 */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">实施前后交通指标对比</span>
            </div>
            <span className="m17-card-sub">同方向 · 同区段</span>
          </div>

          {activeStrategy ? (
            <div className="flex flex-col flex-1 justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <strong className="text-sm text-white">{activeStrategy.stakeRange}</strong>
                  <span className="text-sky-200/75">采样窗口 5 分钟 · 流量条件相近</span>
                </div>

                <div className="flex items-center gap-4 text-xs text-sky-200/80 mb-3">
                  <span>
                    <span className="inline-block w-3 h-1 rounded bg-sky-500 align-middle mr-1.5" />
                    实施前 {activeStrategy.beforeWindow}
                  </span>
                  <span>
                    <span className="inline-block w-3 h-1 rounded bg-teal-400 align-middle mr-1.5" />
                    实施后 {activeStrategy.afterWindow}
                  </span>
                </div>

                <div className="space-y-4">
                  {activeStrategy.evaluationMetrics.map((m) => {
                    const maxVal = Math.max(m.beforeVal, m.afterVal, 1) * 1.18;
                    const beforePct = Math.round((m.beforeVal / maxVal) * 100);
                    const afterPct = Math.round((m.afterVal / maxVal) * 100);
                    return (
                      <div
                        key={m.label}
                        className="grid grid-cols-[100px_minmax(0,1fr)_68px] items-center gap-3"
                      >
                        <div>
                          <div className="text-[12.5px] font-semibold text-white">{m.label}</div>
                          <div className="text-[11px] text-sky-200/70">{m.unit}</div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-slate-900/90 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-sky-600"
                                style={{ width: `${beforePct}%` }}
                              />
                            </div>
                            <span className="text-xs text-sky-200/85 w-10 text-right tabular-nums">
                              {m.beforeVal}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-slate-900/90 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-teal-400"
                                style={{ width: `${afterPct}%` }}
                              />
                            </div>
                            <span className="text-xs text-white font-semibold w-10 text-right tabular-nums">
                              {m.afterVal}
                            </span>
                          </div>
                        </div>

                        <div className="text-right font-bold text-sm text-emerald-400 tabular-nums">
                          {m.changeText}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="m17-green-box">
                <h4>效果复核</h4>
                <p>{activeStrategy.evaluationSummary}</p>
              </div>

              <div className="m17-foot-note">
                <span>数据来源</span>
                <span>区段雷达、视频排队识别及设备回读记录</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
