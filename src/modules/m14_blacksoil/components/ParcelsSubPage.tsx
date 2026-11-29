'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import { Link2, Minus, Plus, RotateCcw, Search } from 'lucide-react';
import { SplitImageCompare } from '@/components/ui/SplitImageCompare';
import { STATIC_WORK_SECTIONS } from '@/lib/modules/platform-data';
import { generateEpochImageryDataUrls, type ImageryDataMap } from '../imagery';
import {
  CORRIDOR_CENTERLINE,
  CORRIDOR_POLYGON,
  EPOCH_META,
  MAX_ZOOM,
  MIN_ZOOM,
  WORLD_H,
  WORLD_W,
  type BlacksoilParcelDTO,
  type BlacksoilParcelsResponse,
  type EpochKey,
} from '../types';
import {
  EvidenceModal,
  ParcelDetailModal,
  RegisterClueModal,
  RelatedDocsModal,
  type ParcelReviewPayload,
} from './BlacksoilModals';

interface ParcelsSubPageProps {
  sectionId: string;
  initialParcelId?: string;
  onSectionChange: (secId: string) => void;
  onJumpToIssue: (issueId: string) => void;
  showToast: (msg: string) => void;
}

const EPOCH_PAIR_OPTIONS = [
  { value: '2025/2026', left: '2025' as EpochKey, right: '2026' as EpochKey, label: '2025 / 2026' },
  { value: '2024/2026', left: '2024' as EpochKey, right: '2026' as EpochKey, label: '2024 / 2026' },
  { value: '2024/2025', left: '2024' as EpochKey, right: '2025' as EpochKey, label: '2024 / 2025' },
];

function clampPan(panX: number, panY: number, zoom: number, stageW: number, stageH: number) {
  const baseScale = Math.max(stageW / WORLD_W, stageH / WORLD_H);
  const scale = baseScale * zoom;
  const maxPanX = Math.max(120, (WORLD_W * scale - stageW) * 0.5 + 110);
  const maxPanY = Math.max(90, (WORLD_H * scale - stageH) * 0.5 + 90);
  return {
    x: Math.max(-maxPanX, Math.min(maxPanX, panX)),
    y: Math.max(-maxPanY, Math.min(maxPanY, panY)),
  };
}

function issuePillClass(status: string): string {
  if (status === '已销项') return 'm14-status-pill ok';
  if (status === '待复核') return 'm14-status-pill review';
  if (status === '整改中') return 'm14-status-pill doing';
  if (status === '待核查') return 'm14-status-pill clue';
  return 'm14-status-pill warn';
}

export function ParcelsSubPage({
  sectionId,
  initialParcelId,
  onSectionChange,
  onJumpToIssue,
  showToast,
}: ParcelsSubPageProps) {
  const [draftSection, setDraftSection] = useState(sectionId);
  const [draftParcelId, setDraftParcelId] = useState(initialParcelId ?? 'HT-02');
  const [epochPair, setEpochPair] = useState('2025/2026');
  const [imagerySource, setImagerySource] = useState('高分遥感');

  const [parcels, setParcels] = useState<BlacksoilParcelDTO[]>([]);
  const [epochs, setEpochs] = useState(EPOCH_META);
  const [corridorCenterline, setCorridorCenterline] = useState(CORRIDOR_CENTERLINE);
  const [corridorPolygon, setCorridorPolygon] = useState(CORRIDOR_POLYGON);
  const [loading, setLoading] = useState(true);

  const [selectedParcelId, setSelectedParcelId] = useState(initialParcelId ?? 'HT-02');
  const [leftEpoch, setLeftEpoch] = useState<EpochKey>('2025');
  const [rightEpoch, setRightEpoch] = useState<EpochKey>('2026');
  const [splitPct, setSplitPct] = useState(44);
  const [zoom, setZoom] = useState(1.0);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [isPanning, setIsPanning] = useState(false);

  const [layers, setLayers] = useState({
    protection: true,
    corridor: true,
    intersect: true,
  });

  const [imageryUrls, setImageryUrls] = useState<ImageryDataMap | null>(null);
  const [stageSize, setStageSize] = useState({ width: 920, height: 480 });

  const [clueModalOpen, setClueModalOpen] = useState(false);
  const [clueSubmitting, setClueSubmitting] = useState(false);
  const [clueError, setClueError] = useState<string | null>(null);

  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [photoPreview, setPhotoPreview] = useState<{ url: string; caption: string } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const viewRef = useRef({ zoom: 1.0, panX: 0, panY: 0 });
  const stageSizeRef = useRef({ width: 920, height: 480 });
  const panSessionRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    downTarget: Element | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    downTarget: null,
  });

  viewRef.current = { zoom, panX, panY };
  stageSizeRef.current = stageSize;

  useEffect(() => {
    setDraftSection(sectionId);
  }, [sectionId]);

  useEffect(() => {
    setImageryUrls(generateEpochImageryDataUrls(corridorCenterline));
  }, [corridorCenterline]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const loadParcels = useCallback(
    async (secFilter: string, preferParcelId?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (secFilter && secFilter !== 'all') {
          params.set('sectionId', secFilter);
        }
        const res = await fetch(`/api/v1/m14/parcels?${params.toString()}`);
        if (!res.ok) return;
        const data: BlacksoilParcelsResponse = await res.json();
        const list = data.parcels ?? [];
        setParcels(list);
        if (data.epochs) setEpochs(data.epochs);
        if (data.corridor?.centerline?.length) setCorridorCenterline(data.corridor.centerline);
        if (data.corridor?.polygon?.length) setCorridorPolygon(data.corridor.polygon);

        const targetId =
          preferParcelId && list.some((p) => p.id === preferParcelId)
            ? preferParcelId
            : list.some((p) => p.id === 'HT-02')
              ? 'HT-02'
              : list[0]?.id ?? '';
        if (targetId) {
          setSelectedParcelId(targetId);
          setDraftParcelId(targetId);
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadParcels(sectionId, initialParcelId);
  }, [sectionId, initialParcelId, loadParcels]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const stopAnimation = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const animateViewTo = useCallback(
    (targetZoom: number, targetPanX: number, targetPanY: number, durationMs = 300) => {
      stopAnimation();
      const startZoom = viewRef.current.zoom;
      const startPanX = viewRef.current.panX;
      const startPanY = viewRef.current.panY;
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const ease = 1 - Math.pow(1 - t, 3);
        const nextZoom = startZoom + (targetZoom - startZoom) * ease;
        const nextPanX = startPanX + (targetPanX - startPanX) * ease;
        const nextPanY = startPanY + (targetPanY - startPanY) * ease;
        const { width, height } = stageSizeRef.current;
        const clamped = clampPan(nextPanX, nextPanY, nextZoom, width, height);
        setZoom(nextZoom);
        setPanX(clamped.x);
        setPanY(clamped.y);
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
        }
      };
      animFrameRef.current = requestAnimationFrame(step);
    },
    [stopAnimation]
  );

  const focusParcel = useCallback(
    (pid: string) => {
      const target = parcels.find((p) => p.id === pid);
      if (!target) return;
      setSelectedParcelId(target.id);
      setDraftParcelId(target.id);
      const { width, height } = stageSizeRef.current;
      const targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, target.focusZoom || 1.35));
      const baseScale = Math.max(width / WORLD_W, height / WORLD_H);
      const targetScale = baseScale * targetZoom;
      const [cx, cy] = target.centerPoint;
      const clamped = clampPan(
        -(cx - WORLD_W / 2) * targetScale,
        -(cy - WORLD_H / 2) * targetScale,
        targetZoom,
        width,
        height
      );
      animateViewTo(targetZoom, clamped.x, clamped.y, 340);
    },
    [parcels, animateViewTo]
  );

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) ?? parcels[0] ?? null,
    [parcels, selectedParcelId]
  );

  const stageW = Math.max(320, stageSize.width);
  const stageH = Math.max(240, stageSize.height);
  const baseScale = Math.max(stageW / WORLD_W, stageH / WORLD_H);
  const totalScale = baseScale * zoom;

  function worldToScreen(wx: number, wy: number): [number, number] {
    return [
      stageW / 2 + (wx - WORLD_W / 2) * totalScale + panX,
      stageH / 2 + (wy - WORLD_H / 2) * totalScale + panY,
    ];
  }

  const corridorPointsAttr = corridorPolygon
    .map(([wx, wy]) => {
      const [sx, sy] = worldToScreen(wx, wy);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');

  function handleQuery() {
    if (draftSection !== sectionId) {
      onSectionChange(draftSection);
    }
    const pair = EPOCH_PAIR_OPTIONS.find((o) => o.value === epochPair) ?? EPOCH_PAIR_OPTIONS[0];
    setLeftEpoch(pair.left);
    setRightEpoch(pair.right);
    if (draftParcelId && draftParcelId !== selectedParcelId) {
      focusParcel(draftParcelId);
    }
    showToast(`已同步 ${pair.label} ${imagerySource}对比视图`);
  }

  function handleReset() {
    setDraftSection('sec2');
    onSectionChange('sec2');
    setEpochPair('2025/2026');
    setLeftEpoch('2025');
    setRightEpoch('2026');
    setImagerySource('高分遥感');
    setSplitPct(44);
    animateViewTo(1.0, 0, 0, 280);
    showToast('已复位地块与遥感对比默认视图');
  }

  function handleZoomStep(delta: number) {
    const curZoom = viewRef.current.zoom;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(curZoom + delta).toFixed(2)));
    if (nextZoom === curZoom) return;
    const factor = nextZoom / curZoom;
    const { width, height } = stageSizeRef.current;
    const clamped = clampPan(
      viewRef.current.panX * factor,
      viewRef.current.panY * factor,
      nextZoom,
      width,
      height
    );
    animateViewTo(nextZoom, clamped.x, clamped.y, 200);
  }

  function handleStagePointerDown(e: PointerEvent<HTMLDivElement>) {
    const target = e.target as Element | null;
    if (
      target?.closest(
        '.compare-divider, .compare-handle, .m14-epoch-badge-float, .m14-layer-float, .m14-map-tools'
      )
    ) {
      return;
    }
    panSessionRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: viewRef.current.panX,
      origPanY: viewRef.current.panY,
      downTarget: target,
    };
    setIsPanning(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handleStagePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!panSessionRef.current.active) return;
    const dx = e.clientX - panSessionRef.current.startX;
    const dy = e.clientY - panSessionRef.current.startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) stopAnimation();
    const { width, height } = stageSizeRef.current;
    const clamped = clampPan(
      panSessionRef.current.origPanX + dx,
      panSessionRef.current.origPanY + dy,
      viewRef.current.zoom,
      width,
      height
    );
    setPanX(clamped.x);
    setPanY(clamped.y);
  }

  function handleStagePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!panSessionRef.current.active) return;
    const moved = Math.hypot(
      e.clientX - panSessionRef.current.startX,
      e.clientY - panSessionRef.current.startY
    );
    const clickTarget = panSessionRef.current.downTarget;
    panSessionRef.current.active = false;
    panSessionRef.current.downTarget = null;
    setIsPanning(false);

    if (moved < 5 && clickTarget) {
      const hit = clickTarget.closest('[data-parcel]');
      const pid = hit?.getAttribute('data-parcel');
      if (pid) {
        setSelectedParcelId(pid);
        setDraftParcelId(pid);
        showToast(`已选中地块 ${pid}`);
      }
    }
  }

  function handleStageWheel(e: WheelEvent<HTMLDivElement>) {
    stopAnimation();
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const oldZoom = viewRef.current.zoom;
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, +(oldZoom + delta).toFixed(2)));
    if (newZoom === oldZoom) return;
    const factor = newZoom / oldZoom;
    const cxOffset = e.clientX - rect.left - rect.width / 2;
    const cyOffset = e.clientY - rect.top - rect.height / 2;
    const clamped = clampPan(
      cxOffset - (cxOffset - viewRef.current.panX) * factor,
      cyOffset - (cyOffset - viewRef.current.panY) * factor,
      newZoom,
      rect.width,
      rect.height
    );
    setZoom(newZoom);
    setPanX(clamped.x);
    setPanY(clamped.y);
  }

  async function handleCreateClue(payload: {
    parcelId: string;
    title: string;
    locationLabel: string;
    note: string;
  }) {
    setClueSubmitting(true);
    setClueError(null);
    try {
      const res = await fetch('/api/v1/m14/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, kind: 'clue' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setClueError(json?.error || `登记失败 (${res.status})`);
        return;
      }
      setClueModalOpen(false);
      showToast(`已登记核查线索 ${json.issue.id}（关联 ${payload.parcelId}）`);
      await loadParcels(sectionId, payload.parcelId);
    } catch {
      setClueError('网络异常，核查线索提交失败');
    } finally {
      setClueSubmitting(false);
    }
  }

  async function handleSubmitReview(parcelId: string, payload: ParcelReviewPayload) {
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const res = await fetch(`/api/v1/m14/parcels/${encodeURIComponent(parcelId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setReviewError(data?.error || `核验提交失败 (${res.status})`);
        return;
      }
      if (data?.parcel) {
        setParcels((prev) =>
          prev.map((p) => (p.id === data.parcel.id ? { ...p, ...data.parcel } : p))
        );
        setDetailModalOpen(false);
        showToast(`已完成地块 ${data.parcel.id} 合规核验更新`);
      }
    } catch {
      setReviewError('网络异常，核验保存失败');
    } finally {
      setReviewSubmitting(false);
    }
  }

  const fallbackImg =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
  const beforeSrc = imageryUrls ? imageryUrls[leftEpoch] : fallbackImg;
  const afterSrc = imageryUrls ? imageryUrls[rightEpoch] : fallbackImg;
  const linkedIssue = selectedParcel?.linkedIssues?.[0] ?? null;
  const sectionLabel =
    STATIC_WORK_SECTIONS.find((s) => s.id === sectionId)?.name ??
    selectedParcel?.sectionName ??
    '二工区';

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
            <span>地块编号</span>
            <select
              className="m14-filter-select"
              value={draftParcelId}
              onChange={(e) => {
                setDraftParcelId(e.target.value);
                focusParcel(e.target.value);
              }}
            >
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}
                </option>
              ))}
            </select>
          </label>
          <label className="m14-filter-item">
            <span>影像年份</span>
            <select
              className="m14-filter-select"
              value={epochPair}
              onChange={(e) => {
                setEpochPair(e.target.value);
                const opt = EPOCH_PAIR_OPTIONS.find((o) => o.value === e.target.value);
                if (opt) {
                  setLeftEpoch(opt.left);
                  setRightEpoch(opt.right);
                }
              }}
            >
              {EPOCH_PAIR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="m14-filter-item">
            <span>影像来源</span>
            <select
              className="m14-filter-select"
              value={imagerySource}
              onChange={(e) => setImagerySource(e.target.value)}
            >
              <option value="高分遥感">高分遥感</option>
              <option value="无人机正射">无人机正射</option>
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

      {/* Main Split Stage + Right Ledger */}
      <div className="m14-parcels-body">
        {/* Left: 地块影像对比 */}
        <div className="m14-card">
          <div className="m14-card-header">
            <div className="m14-card-title-wrap">
              <span className="m14-accent-bar" />
              <span className="m14-card-title">地块影像对比</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-sky-200/80">
              <span>同位置 · 同尺度</span>
              <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                <Link2 size={13} />
                同步对比
              </span>
            </div>
          </div>

          {loading && parcels.length === 0 ? (
            <div className="m14-stage flex items-center justify-center">
              <div className="jihei-empty">正在加载地块遥感对比影像与矢量边界...</div>
            </div>
          ) : (
            <div
              ref={stageRef}
              className={`m14-stage ${isPanning ? 'panning' : ''}`}
              style={
                {
                  '--m14-pan-x': `${panX.toFixed(1)}px`,
                  '--m14-pan-y': `${panY.toFixed(1)}px`,
                } as React.CSSProperties
              }
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              onWheel={handleStageWheel}
            >
              <SplitImageCompare
                beforeSrc={beforeSrc}
                afterSrc={afterSrc}
                splitPct={splitPct}
                onSplitChange={setSplitPct}
                zoom={zoom}
              />

              {/* SVG Vector Overlay */}
              <svg
                className="m14-svg-overlay"
                viewBox={`0 0 ${stageW} ${stageH}`}
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <pattern
                    id="m14IntersectHatch"
                    width="10"
                    height="10"
                    patternTransform="rotate(42 0 0)"
                    patternUnits="userSpaceOnUse"
                  >
                    <line x1="0" y1="0" x2="0" y2="10" stroke="#facc15" strokeWidth="3.2" strokeOpacity="0.62" />
                  </pattern>
                  <filter id="m14CyanGlow" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#38f2ff" floodOpacity="0.85" />
                  </filter>
                </defs>

                {layers.corridor && corridorPolygon.length > 0 ? (
                  <polygon
                    points={corridorPointsAttr}
                    fill="rgba(250, 204, 21, 0.1)"
                    stroke="#facc15"
                    strokeWidth={2}
                    strokeDasharray="8 6"
                  />
                ) : null}

                {layers.protection
                  ? parcels.map((parcel) => {
                      const isSel = selectedParcel?.id === parcel.id;
                      const ptsStr = parcel.polygonPoints
                        .map(([wx, wy]) => {
                          const [sx, sy] = worldToScreen(wx, wy);
                          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                        })
                        .join(' ');
                      return (
                        <polygon
                          key={parcel.id}
                          className="m14-parcel-poly"
                          data-parcel={parcel.id}
                          points={ptsStr}
                          fill={isSel ? 'rgba(34, 211, 238, 0.18)' : 'rgba(16, 185, 129, 0.14)'}
                          stroke={isSel ? '#38f2ff' : '#34d399'}
                          strokeWidth={isSel ? 2.6 : 1.6}
                          filter={isSel ? 'url(#m14CyanGlow)' : undefined}
                        />
                      );
                    })
                  : null}

                {layers.intersect
                  ? parcels.map((parcel) => {
                      if (!parcel.intersectPolygon?.length) return null;
                      const ptsStr = parcel.intersectPolygon
                        .map(([wx, wy]) => {
                          const [sx, sy] = worldToScreen(wx, wy);
                          return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                        })
                        .join(' ');
                      return (
                        <polygon
                          key={`int-${parcel.id}`}
                          data-parcel={parcel.id}
                          points={ptsStr}
                          fill="url(#m14IntersectHatch)"
                          stroke="#fbbf24"
                          strokeWidth={1.4}
                        />
                      );
                    })
                  : null}

                {parcels.map((parcel) => {
                  const isSel = selectedParcel?.id === parcel.id;
                  const [cx, cy] = parcel.centerPoint;
                  const [ox, oy] = parcel.labelOffset;
                  const [sx, sy] = worldToScreen(cx + ox, cy + oy);
                  const labelText = isSel ? `${parcel.id} · 选中地块` : parcel.id;
                  const pillW = isSel ? 126 : 58;
                  const pillH = 24;
                  const rx = sx - pillW / 2;
                  const ry = sy - pillH - 12;

                  return (
                    <g key={`lbl-${parcel.id}`} className="m14-parcel-label-g" data-parcel={parcel.id}>
                      <rect
                        x={rx}
                        y={ry}
                        width={pillW}
                        height={pillH}
                        rx={5}
                        fill={isSel ? 'rgba(10, 48, 96, 0.94)' : 'rgba(8, 28, 62, 0.88)'}
                        stroke={isSel ? '#38f2ff' : 'rgba(96, 210, 255, 0.65)'}
                        strokeWidth={isSel ? 1.5 : 1}
                      />
                      <text
                        x={sx}
                        y={ry + 16}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={12}
                        fontWeight={700}
                      >
                        {labelText}
                      </text>
                      <circle
                        cx={sx}
                        cy={sy}
                        r={4.2}
                        fill={isSel ? '#38f2ff' : '#34d399'}
                        stroke="#ffffff"
                        strokeWidth={1.3}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Top-left & Top-right Epoch Tags */}
              <div className="m14-epoch-badge-float left">
                <strong>{epochs[leftEpoch].year}</strong>
                <span>{epochs[leftEpoch].tag}</span>
              </div>
              <div className="m14-epoch-badge-float right">
                <strong>{epochs[rightEpoch].year}</strong>
                <span>{epochs[rightEpoch].tag}</span>
              </div>

              {/* Bottom-left Layer Overlay Box */}
              <div className="m14-layer-float">
                <div className="m14-layer-float-title">图层叠加</div>
                <label className="m14-layer-row">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={layers.protection}
                      onChange={(e) => setLayers((l) => ({ ...l, protection: e.target.checked }))}
                    />
                    <span>黑土地保护范围</span>
                  </span>
                  <span className="w-4 h-2.5 rounded-xs border border-emerald-400 bg-emerald-400/20" />
                </label>
                <label className="m14-layer-row">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={layers.corridor}
                      onChange={(e) => setLayers((l) => ({ ...l, corridor: e.target.checked }))}
                    />
                    <span>工程施工范围</span>
                  </span>
                  <span className="w-4 h-2.5 rounded-xs border border-dashed border-amber-400 bg-amber-400/15" />
                </label>
                <label className="m14-layer-row">
                  <span className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={layers.intersect}
                      onChange={(e) => setLayers((l) => ({ ...l, intersect: e.target.checked }))}
                    />
                    <span>相交区域</span>
                  </span>
                  <span
                    className="w-4 h-2.5 rounded-xs border border-amber-400"
                    style={{
                      background:
                        'repeating-linear-gradient(45deg, rgba(250,204,21,0.55) 0 2px, transparent 2px 5px)',
                    }}
                  />
                </label>
              </div>

              {/* Bottom-right Zoom & Compass */}
              <div className="m14-map-tools">
                <div className="m14-compass" title="北向示意">
                  <span>▲</span>
                  <span>N</span>
                </div>
                <div className="m14-zoom-group">
                  <button
                    type="button"
                    className="m14-zoom-btn"
                    title="放大"
                    onClick={() => handleZoomStep(0.25)}
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    type="button"
                    className="m14-zoom-btn"
                    title="缩小"
                    onClick={() => handleZoomStep(-0.25)}
                  >
                    <Minus size={13} />
                  </button>
                  <button
                    type="button"
                    className="m14-zoom-btn"
                    onClick={() => {
                      setSplitPct(44);
                      animateViewTo(1.0, 0, 0, 280);
                      showToast('已复位遥感对比视图');
                    }}
                  >
                    视图复位
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="m14-card-foot-note">
            <span>影像及范围均为演示数据，地表变化可登记为核查线索。</span>
            <button
              type="button"
              className="m14-btn-primary"
              onClick={() => {
                setClueError(null);
                setClueModalOpen(true);
              }}
            >
              <Plus size={13} />
              <span>登记核查线索</span>
            </button>
          </div>
        </div>

        {/* Right Column: 地块台账 + 关联事项与影像 */}
        <div className="m14-right-stack">
          <div className="m14-card">
            <div className="m14-card-header">
              <div className="m14-card-title-wrap">
                <span className="m14-accent-bar" />
                <span className="m14-card-title">地块台账</span>
              </div>
              <span className="m14-card-sub">{selectedParcel?.sectionName ?? sectionLabel}</span>
            </div>

            {selectedParcel ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <strong className="text-lg font-bold text-white">{selectedParcel.id}</strong>
                    <span className="m14-status-pill ok">当前选中</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-sky-200/80">
                    <span>地块类型 {selectedParcel.landType}</span>
                    <button
                      type="button"
                      className="m14-link-btn"
                      onClick={() => {
                        setReviewError(null);
                        setDetailModalOpen(true);
                      }}
                    >
                      核验
                    </button>
                  </div>
                </div>

                <div className="m14-area-pair">
                  <div className="m14-area-box">
                    <span>保护面积</span>
                    <strong style={{ color: '#38bdf8' }}>
                      {selectedParcel.areaHa.toFixed(1)}{' '}
                      <em className="text-xs not-italic font-normal text-sky-200/80">ha</em>
                    </strong>
                  </div>
                  <div className="m14-area-box">
                    <span>与施工范围相交</span>
                    <strong style={{ color: '#fbbf24' }}>
                      {selectedParcel.intersectAreaHa.toFixed(1)}{' '}
                      <em className="text-xs not-italic font-normal text-sky-200/80">ha</em>
                    </strong>
                  </div>
                </div>

                <div className="m14-kv-row">
                  <span>责任单位</span>
                  <strong className="font-medium text-sky-50">{selectedParcel.responsibleUnit}</strong>
                </div>
                <div className="m14-kv-row">
                  <span>关联资料</span>
                  <button
                    type="button"
                    className="m14-link-btn"
                    onClick={() => setDocsModalOpen(true)}
                  >
                    {(selectedParcel.relatedDocs ?? ['用地范围图', '表土保护方案']).join(' · ')}
                  </button>
                </div>

                <div className="mt-2 pt-2 border-t border-sky-300/15">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-sky-100 flex items-center gap-1.5">
                      <span className="w-0.5 h-3 bg-sky-400 rounded-full" />
                      保护措施完成量
                    </span>
                    <span className="text-sky-200/70">截至 11-25</span>
                  </div>
                  <table className="m14-table">
                    <thead>
                      <tr>
                        <th>保护措施</th>
                        <th>计划量</th>
                        <th>完成量</th>
                        <th>单位</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedParcel.measureProgress ?? []).map((m) => (
                        <tr key={m.measure}>
                          <td>{m.measure}</td>
                          <td>{m.planAmount.toLocaleString()}</td>
                          <td
                            style={{
                              color: m.doneAmount >= m.planAmount ? '#e2e8f0' : '#38bdf8',
                              fontWeight: 600,
                            }}
                          >
                            {m.doneAmount.toLocaleString()}
                          </td>
                          <td>{m.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="m14-card-foot-note">
                  <span>数据来源</span>
                  <span className="text-sky-100">{selectedParcel.dataSource}</span>
                </div>
              </>
            ) : (
              <div className="jihei-empty">暂无匹配地块</div>
            )}
          </div>

          <div className="m14-card flex-1">
            <div className="m14-card-header">
              <div className="m14-card-title-wrap">
                <span className="m14-accent-bar" />
                <span className="m14-card-title">关联事项与影像</span>
              </div>
              <span className="m14-card-sub">
                {selectedParcel?.linkedIssues?.length ?? 0} 项
              </span>
            </div>

            {linkedIssue ? (
              <>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-sky-200/80">
                    事项编号 <strong className="text-white ml-1">{linkedIssue.id}</strong>
                  </span>
                  <span className={issuePillClass(linkedIssue.status)}>{linkedIssue.status}</span>
                </div>
                <div className="text-[13.5px] font-bold text-white mb-1">{linkedIssue.title}</div>

                <div className="m14-thumb-pair">
                  <div
                    className="m14-thumb-card"
                    onClick={() =>
                      setPhotoPreview({
                        url: linkedIssue.beforePhotoUrl,
                        caption: `现场核查·${linkedIssue.beforePhotoCaption}`,
                      })
                    }
                  >
                    <img src={linkedIssue.beforePhotoUrl} alt="现场核查留影" />
                    <div className="m14-thumb-cap">现场核查 · 示例留影</div>
                  </div>
                  <div
                    className="m14-thumb-card"
                    onClick={() =>
                      setPhotoPreview({
                        url: linkedIssue.afterPhotoUrl,
                        caption: `整改复核·${linkedIssue.afterPhotoCaption}`,
                      })
                    }
                  >
                    <img src={linkedIssue.afterPhotoUrl} alt="整改复核留影" />
                    <div className="m14-thumb-cap">整改复核 · 示例留影</div>
                  </div>
                </div>

                <div className="m14-card-foot-note">
                  <span>复核日期 {linkedIssue.reviewDate || linkedIssue.latestDate}</span>
                  <button
                    type="button"
                    className="m14-link-btn"
                    onClick={() => onJumpToIssue(linkedIssue.id)}
                  >
                    查看事项与证据 ›
                  </button>
                </div>
              </>
            ) : (
              <div className="jihei-empty flex-1 flex items-center justify-center">
                该地块当前无异常整改事项，可点击左侧「+ 登记核查线索」新增
              </div>
            )}
          </div>
        </div>
      </div>

      {clueModalOpen ? (
        <RegisterClueModal
          parcel={selectedParcel}
          parcels={parcels}
          submitting={clueSubmitting}
          errorMsg={clueError}
          onSubmit={handleCreateClue}
          onClose={() => setClueModalOpen(false)}
        />
      ) : null}

      {docsModalOpen && selectedParcel ? (
        <RelatedDocsModal parcel={selectedParcel} onClose={() => setDocsModalOpen(false)} />
      ) : null}

      {detailModalOpen && selectedParcel ? (
        <ParcelDetailModal
          parcel={selectedParcel}
          submitting={reviewSubmitting}
          errorMsg={reviewError}
          onSubmitReview={handleSubmitReview}
          onClose={() => setDetailModalOpen(false)}
        />
      ) : null}

      {photoPreview ? (
        <EvidenceModal
          title="现场对比留影查看"
          imageUrl={photoPreview.url}
          caption={photoPreview.caption}
          onClose={() => setPhotoPreview(null)}
        />
      ) : null}
    </div>
  );
}
