'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Columns2,
  FileCheck2,
  GitBranch,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { TRAFFIC_DIRECTION_OPTIONS, type TrafficSchemeDTO } from '../types';

interface SchemeSubPageProps {
  sectionId: string;
  onSectionChange: (secId: string) => void;
  showToast: (msg: string) => void;
}

function DiversionLayoutSvg({ scheme }: { scheme: TrafficSchemeDTO }) {
  const isRightLaneClosed = scheme.closureType.includes('右侧行车道');
  const zones = scheme.zoneStakes;
  const stakeParts = scheme.stakeRange.split('—');
  const startStake = stakeParts[0] || 'K132+400';
  const endStake = stakeParts[1] || 'K134+200';
  const mid1 = zones[1]?.stake || 'K132+800';
  const mid2 = zones[2]?.stake || `${scheme.bottleneckStake}·瓶颈点`;
  const mid3 = zones[3]?.stake || 'K133+800';

  const coneXs = Array.from({ length: 24 }, (_, i) => 176 + i * 24);

  return (
    <svg viewBox="0 0 880 236" className="w-full h-[218px] select-none">
      <defs>
        <pattern
          id="m17WorkHatch"
          width="12"
          height="12"
          patternTransform="rotate(35 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <rect width="12" height="12" fill="rgba(180, 83, 9, 0.35)" />
          <line x1="0" y1="0" x2="0" y2="12" stroke="#d97706" strokeWidth="4" strokeOpacity="0.6" />
        </pattern>
        <marker id="m17ArrowCyan" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="#2dd4bf" />
        </marker>
        <marker id="m17ArrowGrey" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0.5 L6,3 L0,5.5 Z" fill="#94a3b8" />
        </marker>
      </defs>

      <text x="14" y="22" fill="#e2e8f0" fontSize="13" fontWeight="700">
        {scheme.direction} →
      </text>
      <text x="866" y="22" textAnchor="end" fill="#7694b8" fontSize="11.5">
        车道布设示意
      </text>

      {/* 4 Zone Badges */}
      {[
        { x: 96, label: zones[0]?.label || '上游预告区' },
        { x: 256, label: zones[1]?.label || '过渡区' },
        { x: 460, label: zones[2]?.label || '施工作业区' },
        { x: 690, label: zones[3]?.label || '下游恢复区' },
      ].map((z) => (
        <g key={z.label}>
          <rect
            x={z.x - 46}
            y="34"
            width="92"
            height="24"
            rx="4"
            fill="rgba(15, 42, 82, 0.85)"
            stroke="rgba(125, 211, 252, 0.3)"
          />
          <text x={z.x} y="50" textAnchor="middle" fill="#cbd5e1" fontSize="11.5">
            {z.label}
          </text>
          <line
            x1={z.x}
            y1="58"
            x2={z.x}
            y2="74"
            stroke="rgba(148,197,255,0.28)"
            strokeDasharray="3 3"
          />
        </g>
      ))}

      {/* Road Surface */}
      <rect x="14" y="76" width="852" height="84" rx="2" fill="rgba(30, 41, 59, 0.72)" />
      <line x1="14" y1="76" x2="866" y2="76" stroke="#94a3b8" strokeWidth="1.5" />
      <line x1="14" y1="118" x2="866" y2="118" stroke="#cbd5e1" strokeWidth="1.4" strokeDasharray="12 10" />
      <line x1="14" y1="160" x2="866" y2="160" stroke="#94a3b8" strokeWidth="1.5" />

      {/* Entrance & Exit grey lane arrows */}
      {[42, 80, 774, 824].map((ax) => (
        <g key={ax}>
          <line x1={ax} y1="97" x2={ax + 24} y2="97" stroke="#94a3b8" strokeWidth="2.4" markerEnd="url(#m17ArrowGrey)" />
          <line x1={ax} y1="139" x2={ax + 24} y2="139" stroke="#94a3b8" strokeWidth="2.4" markerEnd="url(#m17ArrowGrey)" />
        </g>
      ))}

      {/* Work zone polygon */}
      {isRightLaneClosed ? (
        <polygon
          points="168,160 286,120 620,120 756,160"
          fill="url(#m17WorkHatch)"
          stroke="#f59e0b"
          strokeWidth="1.6"
        />
      ) : (
        <rect
          x="210"
          y="148"
          width="480"
          height="14"
          fill="url(#m17WorkHatch)"
          stroke="#f59e0b"
          strokeWidth="1.4"
        />
      )}

      {/* Traffic cones */}
      {coneXs.map((cx) => {
        let cy = 156;
        if (isRightLaneClosed) {
          if (cx < 286) cy = 156 - ((cx - 168) / (286 - 168)) * 36;
          else if (cx > 620) cy = 120 + ((cx - 620) / (756 - 620)) * 36;
          else cy = 120;
        }
        return (
          <polygon
            key={cx}
            points={`${cx},${cy - 6} ${cx - 4},${cy + 2} ${cx + 4},${cy + 2}`}
            fill="#fbbf24"
          />
        );
      })}

      {/* Traffic Flow Paths */}
      {isRightLaneClosed ? (
        <>
          <path
            d="M 105 139 C 145 139, 158 97, 200 97 L 310 97"
            fill="none"
            stroke="#2dd4bf"
            strokeWidth="2.6"
            markerEnd="url(#m17ArrowCyan)"
          />
          <line x1="322" y1="97" x2="548" y2="97" stroke="#2dd4bf" strokeWidth="2.6" markerEnd="url(#m17ArrowCyan)" />
          <path
            d="M 560 97 L 642 97 C 680 97, 695 139, 738 139"
            fill="none"
            stroke="#2dd4bf"
            strokeWidth="2.6"
            markerEnd="url(#m17ArrowCyan)"
          />
        </>
      ) : (
        <>
          <line x1="110" y1="97" x2="730" y2="97" stroke="#2dd4bf" strokeWidth="2.6" markerEnd="url(#m17ArrowCyan)" />
          <line x1="110" y1="136" x2="730" y2="136" stroke="#2dd4bf" strokeWidth="2.2" markerEnd="url(#m17ArrowCyan)" />
        </>
      )}

      {/* Closure Label Badge */}
      <rect
        x="388"
        y={isRightLaneClosed ? 129 : 144}
        width="126"
        height="22"
        rx="4"
        fill="rgba(26, 20, 12, 0.88)"
        stroke="rgba(251, 191, 36, 0.55)"
      />
      <text
        x="451"
        y={isRightLaneClosed ? 144 : 159}
        textAnchor="middle"
        fill="#fde68a"
        fontSize="11.5"
        fontWeight="600"
      >
        {scheme.closureType}
      </text>

      {/* Stake Ruler */}
      <line x1="36" y1="184" x2="844" y2="184" stroke="rgba(148,197,255,0.28)" />
      {[
        { x: 48, label: startStake, highlight: false },
        { x: 245, label: mid1, highlight: false },
        { x: 451, label: mid2, highlight: true },
        { x: 645, label: mid3, highlight: false },
        { x: 830, label: endStake, highlight: false },
      ].map((st) => (
        <g key={st.label}>
          <line
            x1={st.x}
            y1="178"
            x2={st.x}
            y2="189"
            stroke={st.highlight ? '#38bdf8' : 'rgba(148,197,255,0.45)'}
          />
          <text
            x={st.x}
            y="204"
            textAnchor="middle"
            fill={st.highlight ? '#38bdf8' : '#a3bede'}
            fontSize="11.5"
            fontWeight={st.highlight ? 700 : 500}
          >
            {st.label}
          </text>
        </g>
      ))}

      {/* Legend */}
      <g transform="translate(16, 224)">
        <line x1="0" y1="0" x2="18" y2="0" stroke="#2dd4bf" strokeWidth="2.5" />
        <text x="24" y="4" fill="#94a3b8" fontSize="11">通行路径</text>
        <rect x="90" y="-5" width="16" height="10" fill="url(#m17WorkHatch)" stroke="#f59e0b" />
        <text x="112" y="4" fill="#94a3b8" fontSize="11">施工占道</text>
        <polygon points="184,-5 179,5 189,5" fill="#fbbf24" />
        <text x="195" y="4" fill="#94a3b8" fontSize="11">锥桶及隔离设施</text>
      </g>
      <text x="864" y="228" textAnchor="end" fill="#7694b8" fontSize="11">
        桩号递增方向 →
      </text>
    </svg>
  );
}

export function SchemeSubPage({
  sectionId,
  onSectionChange,
  showToast,
}: SchemeSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [direction, setDirection] = useState<'北安方向' | '明水方向'>('北安方向');
  const [draftDir, setDraftDir] = useState<'北安方向' | '明水方向'>('北安方向');
  const [stageFilter, setStageFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');

  const [schemes, setSchemes] = useState<TrafficSchemeDTO[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  const loadSchemes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        sectionId,
        direction,
        stage: stageFilter,
        approvalStatus: approvalFilter,
      });
      const res = await fetch(`/api/v1/m17/schemes?${params.toString()}`);
      if (!res.ok) return;
      const json = await res.json();
      const list: TrafficSchemeDTO[] = json.schemes ?? [];
      setSchemes(list);
      const activeRow = list.find((s) => s.executionStatus === '当前执行') ?? list[0];
      if (activeRow) setSelectedId(activeRow.id);
    } finally {
      setLoading(false);
    }
  }, [sectionId, direction, stageFilter, approvalFilter]);

  useEffect(() => {
    void loadSchemes();
  }, [loadSchemes]);

  const selectedScheme = useMemo(
    () => schemes.find((s) => s.id === selectedId) ?? schemes[0] ?? null,
    [schemes, selectedId]
  );

  async function handleActivateScheme(scheme: TrafficSchemeDTO) {
    setSwitching(true);
    try {
      const res = await fetch(`/api/v1/m17/schemes/${encodeURIComponent(scheme.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ executionStatus: '当前执行' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        showToast(json?.error || '切换当前执行方案失败');
        return;
      }
      showToast(`已切换 ${scheme.code} ${scheme.version} 为当前执行方案`);
      await loadSchemes();
    } finally {
      setSwitching(false);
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
            <span>施工阶段</span>
            <select
              className="m17-select"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">全部阶段</option>
              <option value="第二阶段主线拼宽">第二阶段·主线拼宽</option>
              <option value="第一阶段路肩施工">第一阶段·路肩施工</option>
            </select>
          </label>
          <label className="m17-filter-item">
            <span>方案状态</span>
            <select
              className="m17-select"
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value)}
            >
              <option value="all">全部状态</option>
              <option value="已批准">已批准</option>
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
              showToast('已刷新施工保通方案与导改布设');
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
              setStageFilter('all');
              setApprovalFilter('all');
              showToast('已重置保通方案默认筛选');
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
            <span className="m17-card-title">保通方案概况</span>
            <span className="m17-card-sub">截至 2026-11-25 10:00</span>
          </div>
        </div>
        <div className="m17-kpi-grid">
          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <GitBranch size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">保通范围</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>
                  {(selectedScheme?.scopeKm ?? 1.8).toFixed(1)}
                </strong>
                <span>km</span>
              </div>
            </div>
          </div>

          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <Layers size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">施工阶段</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#60a5fa' }}>
                  {selectedScheme?.stageLabel ?? '第二阶段'}
                </strong>
              </div>
            </div>
          </div>

          <div className="m17-kpi-item">
            <span className="m17-kpi-icon green">
              <Columns2 size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">{selectedScheme?.direction ?? direction}开放</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#34d399' }}>
                  {selectedScheme ? `${selectedScheme.openLanes} / ${selectedScheme.totalLanes}` : '1 / 2'}
                </strong>
                <span>车道</span>
              </div>
            </div>
          </div>

          <div className="m17-kpi-item">
            <span className="m17-kpi-icon">
              <MapPin size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">瓶颈桩号</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#38bdf8' }}>
                  {selectedScheme?.bottleneckStake ?? 'K133+200'}
                </strong>
              </div>
            </div>
          </div>

          <div className="m17-kpi-item">
            <span className="m17-kpi-icon amber">
              <FileCheck2 size={17} />
            </span>
            <div>
              <div className="m17-kpi-label">生效方案</div>
              <div className="m17-kpi-val">
                <strong style={{ color: '#fbbf24' }}>
                  {selectedScheme?.version ?? 'V3.2'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="m17-scheme-grid">
        <div className="m17-left-stack">
          <div className="m17-card">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">车道导改布设</span>
              </div>
              <span className="m17-card-sub">
                {selectedScheme
                  ? `${selectedScheme.sectionName} / ${selectedScheme.stakeRange}`
                  : '二工区 / K132+400—K134+200'}
              </span>
            </div>
            {loading && !selectedScheme ? (
              <div className="jihei-empty">正在加载车道导改布设方案...</div>
            ) : selectedScheme ? (
              <DiversionLayoutSvg scheme={selectedScheme} />
            ) : null}
          </div>

          <div className="m17-card flex-1">
            <div className="m17-card-header">
              <div className="m17-card-title-wrap">
                <span className="m17-accent-bar" />
                <span className="m17-card-title">保通方案版本</span>
              </div>
              <span className="m17-card-sub">
                {selectedScheme?.sectionName ?? '二工区'} · {selectedScheme?.direction ?? direction}
              </span>
            </div>

            <div className="overflow-auto flex-1">
              <table className="m17-table">
                <thead>
                  <tr>
                    <th>方案版本</th>
                    <th>施工阶段</th>
                    <th>占道形式</th>
                    <th>执行时间</th>
                    <th>状态</th>
                  </tr>
                </thead>
                <tbody>
                  {schemes.map((sc) => {
                    const isSel = sc.id === selectedScheme?.id;
                    const isExec = sc.executionStatus === '当前执行';
                    return (
                      <tr
                        key={sc.id}
                        className={isSel ? 'active' : ''}
                        style={{ cursor: 'pointer' }}
                        onClick={() => setSelectedId(sc.id)}
                      >
                        <td className="font-semibold text-white">
                          {sc.code} {sc.version}
                        </td>
                        <td>{sc.stageFullName}</td>
                        <td>{sc.closureType}</td>
                        <td>{sc.effectiveShort}</td>
                        <td>
                          {isExec ? (
                            <span style={{ color: '#4ade80', fontWeight: 600 }}>当前执行</span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              <span className="text-sky-200/70">已归档</span>
                              {isSel ? (
                                <button
                                  type="button"
                                  className="m17-link-btn"
                                  disabled={switching}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleActivateScheme(sc);
                                  }}
                                >
                                  设为当前执行
                                </button>
                              ) : null}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="m17-foot-note">
              <span>当前方案已批准，前期版本保留用于回溯导改阶段及车道安排。</span>
            </div>
          </div>
        </div>

        {/* Right Card: 方案详情 */}
        <div className="m17-card">
          <div className="m17-card-header">
            <div className="m17-card-title-wrap">
              <span className="m17-accent-bar" />
              <span className="m17-card-title">方案详情</span>
            </div>
            <span className="m17-pill ok">{selectedScheme?.approvalStatus ?? '已批准'}</span>
          </div>

          {selectedScheme ? (
            <div className="flex flex-col flex-1 justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <strong className="text-[17px] text-white">{selectedScheme.stageFullName}</strong>
                  <span className="m17-pill info">{selectedScheme.version}</span>
                </div>
                <div className="m17-kv-row">
                  <span>方案编号</span>
                  <strong className="font-semibold text-white">{selectedScheme.code}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>管理范围</span>
                  <strong className="font-medium text-sky-50">
                    {selectedScheme.sectionName} · {selectedScheme.direction}
                  </strong>
                </div>
                <div className="m17-kv-row">
                  <span>起讫桩号</span>
                  <strong className="font-medium text-sky-50">{selectedScheme.stakeRange}</strong>
                </div>
                <div className="m17-kv-row">
                  <span>通行安排</span>
                  <strong className="font-medium text-sky-50">
                    {selectedScheme.trafficArrangement}
                  </strong>
                </div>
                <div className="m17-kv-row">
                  <span>生效时间</span>
                  <strong className="font-medium text-sky-50">{selectedScheme.effectiveTime}</strong>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-sky-100 flex items-center gap-1.5 mb-1.5">
                  <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                  恢复通行条件
                </div>
                <p className="text-xs text-sky-100/80 leading-relaxed m-0">
                  {selectedScheme.restoreCondition}
                </p>
              </div>

              <div>
                <div className="text-xs font-semibold text-sky-100 flex items-center gap-1.5 mb-2">
                  <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                  导改现场示意
                </div>
                <div
                  className="relative rounded-md overflow-hidden border border-sky-400/25 aspect-video cursor-pointer"
                  onClick={() => setPreviewModalOpen(true)}
                >
                  <img
                    src={selectedScheme.sceneImageUrl}
                    alt={selectedScheme.sceneCaption}
                    className="w-full h-full object-cover block"
                  />
                  <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 text-[11.5px] text-white bg-gradient-to-t from-slate-950/90 to-transparent">
                    {selectedScheme.sceneCaption}
                  </div>
                </div>
              </div>

              <div className="m17-foot-note">
                <span>关联资料</span>
                <button
                  type="button"
                  className="m17-link-btn"
                  onClick={() => setPreviewModalOpen(true)}
                >
                  导改布设图 ›
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {previewModalOpen && selectedScheme ? (
        <div
          className="modal-backdrop open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewModalOpen(false);
          }}
        >
          <div className="modal-box">
            <div className="modal-header">
              <div className="panel-title-group">
                <span className="panel-accent-bar" />
                <span className="panel-title">
                  导改布设图与现场示意 · {selectedScheme.code} {selectedScheme.version}
                </span>
              </div>
              <button
                type="button"
                className="panel-toggle-btn"
                onClick={() => setPreviewModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="modal-body space-y-3">
              <DiversionLayoutSvg scheme={selectedScheme} />
              <div className="rounded-lg overflow-hidden border border-sky-400/25">
                <img
                  src={selectedScheme.sceneImageUrl}
                  alt={selectedScheme.sceneCaption}
                  className="w-full max-h-[300px] object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
