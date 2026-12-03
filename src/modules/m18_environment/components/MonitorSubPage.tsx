'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  CloudRain,
  Clock,
  Layers,
  LocateFixed,
  MapPin,
  Radio,
  RotateCcw,
  Search,
  Server,
  Wind,
} from 'lucide-react';
import { getGlobalCesiumEngine } from '@/lib/cesium/engine';
import { LEGACY_ICONS } from '@/lib/modules/platform-data';
import { usePlatformStore } from '@/lib/store/platform-store';
import type { EnvMonitorPayload, EnvStationDTO } from '../types';

const SECTION_OPTS = [
  { value: 'all', label: '全部工区' },
  { value: 'sec1', label: '一工区' },
  { value: 'sec2', label: '二工区' },
  { value: 'sec3', label: '三工区' },
  { value: 'sec4', label: '四工区' },
  { value: 'sec5', label: '五工区' },
  { value: 'sec6', label: '六工区' },
];

export function MonitorSubPage({ initialStationId }: { initialStationId?: string }) {
  const router = useRouter();
  const cesiumReady = usePlatformStore((s) => s.cesiumReady);
  const storeStationId = usePlatformStore((s) => s.selectedEnvStationId);
  const setStoreStationId = usePlatformStore((s) => s.setSelectedEnvStationId);
  const showToast = usePlatformStore((s) => s.showToast);

  const [sectionId, setSectionId] = useState('all');
  const [deviceType, setDeviceType] = useState('all');
  const [status, setStatus] = useState('all');
  const [obsDate, setObsDate] = useState('2026-11-25');
  const [data, setData] = useState<EnvMonitorPayload | null>(null);
  const [selectedId, setSelectedId] = useState(initialStationId || storeStationId || 'ENV-ST-02');
  const [useSatLayer, setUseSatLayer] = useState(true);
  const [loading, setLoading] = useState(true);
  const didInitialFlyRef = useRef(false);
  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const savedCameraRef = useRef<{
    pos: unknown;
    dir: unknown;
    up: unknown;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sectionId !== 'all') qs.set('sectionId', sectionId);
      if (deviceType !== 'all') qs.set('deviceType', deviceType);
      if (status !== 'all') qs.set('status', status);
      const res = await fetch(`/api/v1/m18/stations?${qs.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as EnvMonitorPayload;
      setData(json);
      if (json.stations.length > 0 && !json.stations.some((s) => s.id === selectedIdRef.current)) {
        const exceed = json.stations.find((s) => s.status === '超限');
        setSelectedId((exceed ?? json.stations[0]).id);
      }
    } finally {
      setLoading(false);
    }
  }, [sectionId, deviceType, status]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Receive clicks from Cesium map .env-pin overlays
  useEffect(() => {
    if (storeStationId && storeStationId !== selectedId) {
      setSelectedId(storeStationId);
    }
  }, [storeStationId, selectedId]);

  const selectedStation: EnvStationDTO | null = useMemo(() => {
    if (!data) return null;
    return (
      data.stations.find((s) => s.id === selectedId) ??
      data.allStations.find((s) => s.id === selectedId) ??
      data.stations[0] ??
      data.allStations[0] ??
      null
    );
  }, [data, selectedId]);

  // Keep bottom 6-element weather bar anchored to weather station ENV-ST-05 when viewing rain gauge
  const meteoStation: EnvStationDTO | null = useMemo(() => {
    if (!data) return null;
    if (selectedStation?.deviceType === '气象站' && selectedStation.tempC !== null) {
      return selectedStation;
    }
    return data.allStations.find((s) => s.id === 'ENV-ST-05') ?? data.allStations[0] ?? null;
  }, [data, selectedStation]);

  const flyToMonitorOverview = useCallback((duration = 0.75) => {
    const ces = getGlobalCesiumEngine();
    const Cesium = typeof window !== 'undefined' ? window.Cesium : null;
    if (!ces.ready || !ces.viewer || !Cesium) return;
    ces.setResolutionMode('interactive');
    ces.setRenderActive(true);
    const vpHeight = mapViewportRef.current?.clientHeight || 520;
    const range = Math.max(460000, Math.round(480000 * (520 / Math.max(260, vpHeight))));
    const center = Cesium.Cartesian3.fromDegrees(126.11, 47.84, 220);
    ces.viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(center, 1200), {
      offset: new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(6),
        Cesium.Math.toRadians(-88),
        range
      ),
      duration,
    });
  }, []);

  // Preserve and restore prior module camera view when leaving MonitorSubPage
  useEffect(() => {
    const ces = getGlobalCesiumEngine();
    if (cesiumReady && ces.ready && ces.viewer && !savedCameraRef.current) {
      const cam = ces.viewer.camera;
      savedCameraRef.current = {
        pos: cam.positionWC.clone(),
        dir: cam.directionWC.clone(),
        up: cam.upWC.clone(),
      };
    }
    return () => {
      const engine = getGlobalCesiumEngine();
      const prev = savedCameraRef.current;
      if (engine.ready && engine.viewer && prev) {
        try {
          if (typeof engine.viewer.camera.cancelFlight === 'function') {
            engine.viewer.camera.cancelFlight();
          }
          engine.viewer.camera.setView({
            destination: prev.pos,
            orientation: { direction: prev.dir, up: prev.up },
          });
        } catch {
          // ignore
        }
      }
      savedCameraRef.current = null;
      didInitialFlyRef.current = false;
    };
  }, [cesiumReady]);

  // Sync live Cesium 3D globe, station ground beacons, and projected HTML station overlays
  useEffect(() => {
    const ces = getGlobalCesiumEngine();
    const Cesium = typeof window !== 'undefined' ? window.Cesium : null;
    if (!cesiumReady || !ces.ready || !Cesium) return;

    ces.setShowcaseBackdropMode(false);
    ces.applyLayers({
      satellite: false,
      uav: useSatLayer,
      bim: false,
      models: true,
      pois: false,
      sections: true,
      route: true,
      designMode: false,
      activeSectionId: sectionId !== 'all' ? sectionId : null,
    });

    const visibleStations = data?.stations.length ? data.stations : data?.allStations ?? [];
    ces.syncHtmlOverlays({
      showRoute: true,
      showSections: false,
      showPois: false,
      showEnvDevices: true,
      envPinFullName: true,
      activeSectionId: sectionId !== 'all' ? sectionId : null,
      activeEnvStationId: selectedStation?.id ?? null,
      envStations: visibleStations,
      icons: LEGACY_ICONS,
      showViewpoint: false,
    });

    ces.clearModuleEntities('environment');
    visibleStations.forEach((st) => {
      const hex = st.status === '超限' ? '#fbbf24' : st.status === '离线' ? '#94a3b8' : '#2dd4bf';
      const isSelected = selectedStation?.id === st.id;
      ces.trackModuleEntity('environment', {
        position: Cesium.Cartesian3.fromDegrees(st.lon, st.lat, 120),
        point: {
          pixelSize: isSelected ? 13 : 9,
          color: Cesium.Color.fromCssColorString(hex),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        ellipse:
          st.status === '超限' || isSelected
            ? {
                semiMinorAxis: isSelected ? 1800 : 1200,
                semiMajorAxis: isSelected ? 1800 : 1200,
                material: Cesium.Color.fromCssColorString(hex).withAlpha(0.24),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString(hex).withAlpha(0.9),
                height: 20,
              }
            : undefined,
      });
    });

    if (!didInitialFlyRef.current) {
      didInitialFlyRef.current = true;
      flyToMonitorOverview(0);
    }

    return () => {
      ces.clearModuleEntities('environment');
    };
  }, [cesiumReady, data, flyToMonitorOverview, sectionId, selectedStation, useSatLayer]);

  const flyToStation = (st: EnvStationDTO) => {
    setSelectedId(st.id);
    setStoreStationId(st.id);
    const ces = getGlobalCesiumEngine();
    const Cesium = typeof window !== 'undefined' ? window.Cesium : null;
    if (ces.ready && ces.viewer && Cesium) {
      ces.viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(st.lon, st.lat - 0.11, 22000),
        orientation: {
          heading: Cesium.Math.toRadians(6),
          pitch: Cesium.Math.toRadians(-52),
          roll: 0,
        },
        duration: 0.9,
      });
    }
  };

  const chartSvg = useMemo(() => {
    if (!selectedStation) return null;
    const pts = selectedStation.rain6hSeries;
    const width = 325;
    const height = 136;
    const padL = 28;
    const padR = 14;
    const padT = 18;
    const padB = 24;
    const maxY = 30;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const thresholdY = padT + innerH * (1 - selectedStation.thresholdMmH / maxY);

    const coords = pts.map((pt, idx) => {
      const x = padL + (pts.length > 1 ? (idx / (pts.length - 1)) * innerW : 0);
      const y = padT + innerH * (1 - Math.min(maxY, pt.rainMm) / maxY);
      return { ...pt, x, y };
    });

    const linePath = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1]?.x.toFixed(1) ?? padL} ${(padT + innerH).toFixed(1)} L ${coords[0]?.x.toFixed(1) ?? padL} ${(padT + innerH).toFixed(1)} Z`;

    return { width, height, padL, padR, padT, padB, innerH, thresholdY, coords, linePath, areaPath };
  }, [selectedStation]);

  const handleReset = () => {
    setSectionId('all');
    setDeviceType('all');
    setStatus('all');
    setObsDate('2026-11-25');
    setSelectedId('ENV-ST-02');
    setStoreStationId('ENV-ST-02');
    flyToMonitorOverview(0.75);
  };

  const statusBadgeClass = (st: string) =>
    st === '超限' ? 'warn' : st === '离线' ? 'muted' : 'online';

  return (
    <div className="m18-monitor-shell">
      {/* Opaque Top Band: Filter Bar + 5 KPIs */}
      <div className="m18-top-band">
        <div className="m18-filter-bar">
          <div className="m18-filter-group">
            <label className="m18-filter-item">
              <span>所属工区</span>
              <select
                className="m18-filter-select"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
              >
                {SECTION_OPTS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="m18-filter-item">
              <span>监测设备</span>
              <select
                className="m18-filter-select"
                value={deviceType}
                onChange={(e) => setDeviceType(e.target.value)}
              >
                <option value="all">全部设备</option>
                <option value="气象站">气象站</option>
                <option value="雨量站">雨量站</option>
              </select>
            </label>
            <label className="m18-filter-item">
              <span>设备状态</span>
              <select
                className="m18-filter-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">全部状态</option>
                <option value="在线">在线</option>
                <option value="超限">超限</option>
                <option value="离线">离线</option>
              </select>
            </label>
            <label className="m18-filter-item">
              <span>观测日期</span>
              <select
                className="m18-filter-select"
                value={obsDate}
                onChange={(e) => setObsDate(e.target.value)}
              >
                <option value="2026-11-25">2026-11-25</option>
                <option value="2026-11-24">2026-11-24</option>
              </select>
            </label>
          </div>

          <div className="m18-filter-actions">
            <button type="button" className="m18-btn m18-btn-primary" onClick={() => void loadData()}>
              <Search size={14} />
              查询
            </button>
            <button type="button" className="m18-btn m18-btn-ghost" onClick={handleReset}>
              <RotateCcw size={14} />
              重置
            </button>
          </div>
        </div>

        <div className="m18-kpi-row cols-5">
          <div className="m18-kpi-card">
            <div className="m18-kpi-icon">
              <Radio size={18} />
            </div>
            <div className="m18-kpi-body">
              <div className="m18-kpi-label">沿线监测点</div>
              <div className="m18-kpi-val">
                {data?.kpis.totalStations ?? 5}
                <span className="m18-kpi-unit">个</span>
              </div>
              <div className="m18-kpi-sub">气象站 3 座 · 雨量站 2 座</div>
            </div>
          </div>

          <div className="m18-kpi-card">
            <div className="m18-kpi-icon ok">
              <Server size={18} />
            </div>
            <div className="m18-kpi-body">
              <div className="m18-kpi-label">在线设备</div>
              <div className="m18-kpi-val cyan">
                {data?.kpis.onlineStations ?? 4}
                <span className="m18-kpi-unit">台</span>
              </div>
              <div className="m18-kpi-sub">在线率 80% 实时回传</div>
            </div>
          </div>

          <div className="m18-kpi-card">
            <div className="m18-kpi-icon">
              <Clock size={18} />
            </div>
            <div className="m18-kpi-body">
              <div className="m18-kpi-label">离线设备</div>
              <div className="m18-kpi-val">
                {data?.kpis.offlineStations ?? 1}
                <span className="m18-kpi-unit">台</span>
              </div>
              <div className="m18-kpi-sub">四工区高边坡雨量站</div>
            </div>
          </div>

          <div className="m18-kpi-card">
            <div className="m18-kpi-icon warn">
              <Bell size={18} />
            </div>
            <div className="m18-kpi-body">
              <div className="m18-kpi-label">超限测点</div>
              <div className="m18-kpi-val warn">
                {data?.kpis.exceedStationName === '暂无超限测点' ? 0 : 1}
                <span className="m18-kpi-unit">个</span>
              </div>
              <div className="m18-kpi-sub">{data?.kpis.exceedStationName ?? '桥梁雨量站'}</div>
            </div>
          </div>

          <div className="m18-kpi-card">
            <div className="m18-kpi-icon">
              <CloudRain size={18} />
            </div>
            <div className="m18-kpi-body">
              <div className="m18-kpi-label">最大小时雨量</div>
              <div className="m18-kpi-val cyan">
                {(data?.kpis.maxHourRainMm ?? 26).toFixed(1)}
                <span className="m18-kpi-unit">mm</span>
              </div>
              <div className="m18-kpi-sub">{data?.kpis.maxHourRainStation ?? '二工区 · 桥梁示例A'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 3-Column Body with Live Transparent Cesium Cutout in Center */}
      <div className="m18-body-grid">
        {/* Opaque Left Band */}
        <div className="m18-left-band">
          <div className="m18-panel" style={{ flex: '0 0 auto' }}>
            <div className="m18-panel-header">
              <span className="m18-panel-title">沿线测点</span>
              <span className="m18-panel-meta">{data?.stations.length ?? 0} 个</span>
            </div>
            <div className="m18-station-list">
              {(data?.stations ?? []).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`m18-station-item ${selectedStation?.id === st.id ? 'active' : ''}`}
                  onClick={() => flyToStation(st)}
                >
                  <div>
                    <div className="m18-station-item-name">{st.name}</div>
                    <div className="m18-station-item-sub">
                      {st.sectionName} · {st.stake}
                    </div>
                  </div>
                  <span className={`m18-badge ${statusBadgeClass(st.status)}`}>
                    {st.status === '超限' ? '雨量超限' : st.status}
                  </span>
                </button>
              ))}
              {!loading && (data?.stations.length ?? 0) === 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '12px 0' }}>
                  当前筛选条件下无匹配测点
                </div>
              )}
            </div>
          </div>

          <div className="m18-panel" style={{ flex: 1 }}>
            <div className="m18-panel-header">
              <span className="m18-panel-title">工区小时雨量对比</span>
              <span className="m18-panel-meta">14:00 · mm</span>
            </div>
            <div className="m18-rain-bars">
              {(data?.sectionRainComparison ?? []).map((row) => {
                const ratio = row.hourRainMm !== null ? Math.min(100, Math.max(4, (row.hourRainMm / 26) * 100)) : 0;
                const isExceed = row.status === '超限';
                return (
                  <div key={row.sectionId} className="m18-rain-row">
                    <span style={{ color: 'var(--text-sub)' }}>{row.sectionName}</span>
                    <div className="m18-rain-track">
                      {row.hourRainMm !== null && (
                        <div
                          className={`m18-rain-fill ${isExceed ? 'exceed' : ''}`}
                          style={{ width: `${ratio}%` }}
                        />
                      )}
                    </div>
                    <span
                      style={{
                        textAlign: 'right',
                        fontWeight: isExceed ? 700 : 500,
                        color: isExceed ? '#fbbf24' : row.hourRainMm === null ? '#64748b' : '#cbd5e1',
                      }}
                    >
                      {row.hourRainMm !== null ? row.hourRainMm.toFixed(1) : row.note}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Column: Top Header + Transparent Cesium 3D Map Window + Bottom 6-Element Strip */}
        <div className="m18-center-col">
          <div className="m18-center-top-cap">
            <div className="m18-panel-header" style={{ marginBottom: 0 }}>
              <span className="m18-panel-title">全线监测点分布 · Cesium 三维实景</span>
              <span className="m18-panel-meta">截至 2026-11-25 14:30</span>
            </div>
          </div>

          <div ref={mapViewportRef} className="m18-map-viewport">
            <div className="m18-map-legend" style={{ pointerEvents: 'auto' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Wind size={13} color="#38bdf8" /> 气象站
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CloudRain size={13} color="#fbbf24" /> 雨量站
              </span>
            </div>

            <div className="m18-map-tools">
              <button
                type="button"
                className={`m18-map-tool-btn ${useSatLayer ? 'active' : ''}`}
                onClick={() => {
                  const next = !useSatLayer;
                  setUseSatLayer(next);
                  showToast(next ? '已切换 Cesium 卫星影像底图' : '已切换 Cesium 深色工程底图');
                }}
              >
                <Layers size={12} /> 卫星影像
              </button>
              <button
                type="button"
                className="m18-map-tool-btn"
                onClick={() => {
                  flyToMonitorOverview(0.75);
                  showToast('已恢复 G1211 全线监测网俯瞰视角');
                }}
              >
                <LocateFixed size={12} /> 全线视角
              </button>
            </div>
          </div>

          <div className="m18-center-bottom-cap">
            <div className="m18-center-bottom-inner">
              <div className="m18-weather-strip">
                <div>
                  <div className="m18-weather-cell-label">气象六要素 · 14:00</div>
                  <div className="m18-weather-cell-val" style={{ fontSize: 13 }}>
                    {meteoStation ? `${meteoStation.sectionName} · ${meteoStation.name}` : '六工区 · 北安端气象站'}
                  </div>
                </div>
                <div>
                  <div className="m18-weather-cell-label">气温</div>
                  <div className="m18-weather-cell-val">
                    {meteoStation?.tempC !== null && meteoStation?.tempC !== undefined
                      ? `${meteoStation.tempC.toFixed(1)} ℃`
                      : '-0.8 ℃'}
                  </div>
                </div>
                <div>
                  <div className="m18-weather-cell-label">相对湿度</div>
                  <div className="m18-weather-cell-val">{meteoStation?.humidityPct ?? 68} %</div>
                </div>
                <div>
                  <div className="m18-weather-cell-label">气压</div>
                  <div className="m18-weather-cell-val">{meteoStation?.pressureHpa ?? 1011} hPa</div>
                </div>
                <div>
                  <div className="m18-weather-cell-label">风向 / 风速</div>
                  <div className="m18-weather-cell-val">
                    {meteoStation?.windDir ?? '东北'} {meteoStation?.windSpeedMs ?? 5.6} m/s
                  </div>
                </div>
                <div>
                  <div className="m18-weather-cell-label">小时雨量</div>
                  <div className="m18-weather-cell-val">
                    {meteoStation?.hourRainMm !== null && meteoStation?.hourRainMm !== undefined
                      ? `${meteoStation.hourRainMm.toFixed(1)} mm`
                      : '0.0 mm'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 7,
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                }}
              >
                <span>● 在线 &nbsp;&nbsp; 🟠 超限 &nbsp;&nbsp; ● 离线</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Layers size={13} /> Cesium 三维实景引擎叠加全线监测网（支持缩放、拖拽与测点点击）
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Opaque Right Band */}
        <div className="m18-right-band">
          <div className="m18-panel" style={{ flex: 1 }}>
            <div className="m18-panel-header">
              <span className="m18-panel-title">测点详情</span>
              <span className="m18-panel-meta">{selectedStation?.sectionName ?? '--'}</span>
            </div>

            {selectedStation ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CloudRain size={17} color={selectedStation.status === '超限' ? '#fbbf24' : '#38bdf8'} />
                    <span style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc' }}>
                      {selectedStation.name}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className={`m18-badge ${selectedStation.status === '离线' ? 'muted' : 'online'}`}>
                      {selectedStation.status === '离线' ? '离线' : '在线'}
                    </span>
                    {selectedStation.status === '超限' && (
                      <span className="m18-badge warn">雨量超限</span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    fontSize: 12,
                    color: 'var(--text-sub)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={12} color="#38bdf8" />
                    {selectedStation.facilityName} | {selectedStation.stake} | {selectedStation.sensorKind}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Clock size={12} color="#38bdf8" />
                    最近观测 {selectedStation.reportedAt}
                  </span>
                </div>

                <div className="m18-detail-metrics">
                  <div className="m18-metric-box">
                    <div className="m18-metric-box-label">近1小时雨量</div>
                    <div
                      className="m18-metric-box-val"
                      style={{ color: selectedStation.status === '超限' ? '#fbbf24' : '#38bdf8' }}
                    >
                      {selectedStation.hourRainMm !== null ? selectedStation.hourRainMm.toFixed(1) : '--'}
                      <span className="m18-kpi-unit" style={{ marginLeft: 4 }}>
                        mm
                      </span>
                    </div>
                  </div>
                  <div className="m18-metric-box">
                    <div className="m18-metric-box-label">当日累计雨量</div>
                    <div className="m18-metric-box-val" style={{ color: '#38bdf8' }}>
                      {selectedStation.dayRainMm !== null ? selectedStation.dayRainMm.toFixed(1) : '--'}
                      <span className="m18-kpi-unit" style={{ marginLeft: 4 }}>
                        mm
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6h Rain SVG Line Chart */}
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>近6小时雨量</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>单位: mm</span>
                  </div>

                  {chartSvg && (
                    <svg
                      viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`}
                      style={{ width: '100%', height: 155, display: 'block' }}
                    >
                      <defs>
                        <linearGradient id="m18RainFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>

                      {[0, 10, 20, 30].map((val) => {
                        const y = chartSvg.padT + chartSvg.innerH * (1 - val / 30);
                        return (
                          <g key={val}>
                            <line
                              x1={chartSvg.padL}
                              y1={y}
                              x2={chartSvg.width - chartSvg.padR}
                              y2={y}
                              stroke="rgba(148,163,184,0.14)"
                            />
                            <text x="4" y={y + 3} fill="#64748b" fontSize="9.5">
                              {val}
                            </text>
                          </g>
                        );
                      })}

                      <line
                        x1={chartSvg.padL}
                        y1={chartSvg.thresholdY}
                        x2={chartSvg.width - chartSvg.padR}
                        y2={chartSvg.thresholdY}
                        stroke="#f59e0b"
                        strokeDasharray="4 3"
                        strokeWidth="1.2"
                      />

                      <path d={chartSvg.areaPath} fill="url(#m18RainFill)" />
                      <path d={chartSvg.linePath} fill="none" stroke="#38bdf8" strokeWidth="2" />

                      {chartSvg.coords.map((pt, i) => {
                        const isPeak = pt.rainMm >= selectedStation.thresholdMmH;
                        return (
                          <g key={pt.time}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isPeak ? 4.2 : 2.8}
                              fill={isPeak ? '#fbbf24' : '#38bdf8'}
                            />
                            {isPeak && (
                              <text x={pt.x - 18} y={pt.y - 8} fill="#fbbf24" fontSize="10" fontWeight="700">
                                {pt.rainMm.toFixed(1)}
                              </text>
                            )}
                            <text
                              x={pt.x - (i === chartSvg.coords.length - 1 ? 22 : 12)}
                              y={chartSvg.height - 5}
                              fill="#94a3b8"
                              fontSize="9.5"
                            >
                              {pt.time}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      gap: 16,
                      fontSize: 11,
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span style={{ color: '#38bdf8' }}>── 小时雨量</span>
                    <span style={{ color: '#fbbf24' }}>- - 演示阈值 {selectedStation.thresholdMmH} mm / 1h</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="m18-alert-banner"
                  onClick={() => router.push('/environment/weather?tab=warnings')}
                >
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Bell size={14} /> 强降雨超限提醒
                    </div>
                    <div style={{ fontSize: 11.5, color: '#cbd5e1', marginTop: 2 }}>
                      14:00 {selectedStation.name}实测小时雨量 {selectedStation.hourRainMm ?? 26} mm，点击查看灾害天气预警。
                    </div>
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 700 }}>&gt;</span>
                </button>
              </>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>加载测点中…</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
