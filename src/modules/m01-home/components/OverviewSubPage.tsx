'use client';

import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  FileText,
  ChevronRight,
  Camera,
  Layers,
  ShieldCheck,
  MapPin,
  Box,
  Compass,
  Landmark,
  CloudRain,
  Wind,
} from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { usePlatformStore } from '@/lib/store/platform-store';
import { getGlobalCesiumEngine } from '@/lib/cesium/engine';
import {
  LEGACY_ICONS,
  MANAGEMENT_TAB_DEFS,
  STATIC_POI_OBJECTS,
} from '@/lib/modules/platform-data';
import { DATE_PRESETS } from '@/lib/modules/registry';
import {
  buildPoiDetailBlocks,
  buildPoiDocsBlocks,
  fmtTime,
  type ApiEnvStation,
  type ApiEnvWarning,
  type ApiPoi,
  type ApiSection,
  type FocusGroup,
} from '../types';

export interface OverviewSubPageProps {
  activeSec: ApiSection | null;
  activePoi: ApiPoi;
  focusGroups: FocusGroup[];
  envStations: ApiEnvStation[];
  envWarnings: ApiEnvWarning[];
  datePreset: (typeof DATE_PRESETS)[number];
}

export function OverviewSubPage({
  activeSec,
  activePoi,
  focusGroups,
  envStations,
  envWarnings,
  datePreset,
}: OverviewSubPageProps) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setActiveSectionId = usePlatformStore((s) => s.setActiveSectionId);
  const cesiumReady = usePlatformStore((s) => s.cesiumReady);
  const selectedPoiId = usePlatformStore((s) => s.selectedPoiId);
  const selectedEnvStationId = usePlatformStore((s) => s.selectedEnvStationId);
  const setSelectedEnvStationId = usePlatformStore((s) => s.setSelectedEnvStationId);
  const poiDetailVisible = usePlatformStore((s) => s.poiDetailVisible);
  const setPoiDetailVisible = usePlatformStore((s) => s.setPoiDetailVisible);
  const p1Layers = usePlatformStore((s) => s.p1Layers);
  const toggleP1Layer = usePlatformStore((s) => s.toggleP1Layer);
  const openModal = usePlatformStore((s) => s.openModal);
  const showToast = usePlatformStore((s) => s.showToast);

  const [mgmtTab, setMgmtTab] = useState<'progress' | 'quality' | 'safety'>('progress');
  const [p1VideoPlaying, setP1VideoPlaying] = useState(true);
  const [p1VideoSec, setP1VideoSec] = useState(12);
  const [p1VideoMuted, setP1VideoMuted] = useState(false);

  // Keep Home weather popup closed by default; opens only when user clicks an env pin on the Home map
  useEffect(() => {
    setSelectedEnvStationId(null);
  }, [setSelectedEnvStationId]);

  // Sync Cesium layers & overlays for overview
  useEffect(() => {
    const ces = getGlobalCesiumEngine();
    if (!ces.ready) return;
    ces.setShowcaseBackdropMode(false);
    ces.applyLayers({ ...p1Layers, designMode: false, activeSectionId });
    ces.syncHtmlOverlays({
      showRoute: p1Layers.route,
      showSections: p1Layers.sections,
      showPois: p1Layers.pois,
      showEnvDevices: p1Layers.envDevices,
      activeSectionId,
      activePoiId: selectedPoiId,
      activeEnvStationId: selectedEnvStationId,
      poiObjects: STATIC_POI_OBJECTS,
      envStations,
      icons: LEGACY_ICONS,
      showViewpoint: false,
    });
  }, [activeSectionId, cesiumReady, envStations, p1Layers, selectedEnvStationId, selectedPoiId]);

  // Simulation timer for live monitoring scrubber
  useEffect(() => {
    if (!p1VideoPlaying || !poiDetailVisible) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setP1VideoSec((s) => (s + 1) % 300);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [p1VideoPlaying, poiDetailVisible]);

  const deltaMap = {
    progress: datePreset.progressDelta,
    quality: datePreset.qualityDelta,
    safety: datePreset.safetyDelta,
  };
  const dateDelta = deltaMap[mgmtTab] ?? 0;
  const mgmtRows = MANAGEMENT_TAB_DEFS[mgmtTab].map((item, idx) => {
    const raw =
      activeSec
        ? (mgmtTab === 'progress'
            ? activeSec.progressMetrics[idx]
            : mgmtTab === 'quality'
              ? activeSec.qualityMetrics[idx]
              : activeSec.safetyMetrics[idx]) ?? item.pct
        : item.pct;
    return {
      ...item,
      pct: Math.max(0, Math.min(100, raw + dateDelta)),
    };
  });

  const selectedStation = useMemo(() => {
    if (!p1Layers.envDevices || !selectedEnvStationId) return null;
    return envStations.find((s) => s.id === selectedEnvStationId) ?? null;
  }, [envStations, p1Layers.envDevices, selectedEnvStationId]);

  const primaryWeatherWarning = useMemo(
    () => envWarnings.find((w) => w.status === '生效中') ?? envWarnings[0] ?? null,
    [envWarnings]
  );

  const layerItems: Array<{ key: keyof typeof p1Layers; label: string; icon: ReactNode }> = [
    { key: 'satellite', label: '高分遥感影像', icon: <Compass size={15} /> },
    { key: 'uav', label: '无人机倾斜摄影', icon: <Camera size={15} /> },
    { key: 'models', label: '三维模型', icon: <Landmark size={15} /> },
    { key: 'bim', label: 'BIM模型', icon: <Box size={15} /> },
    { key: 'pois', label: '工程点位', icon: <MapPin size={15} /> },
    { key: 'sections', label: '工区', icon: <Layers size={15} /> },
    { key: 'route', label: '路线', icon: <ShieldCheck size={15} /> },
    { key: 'envDevices', label: '环境监测设备', icon: <CloudRain size={15} /> },
  ];

  return (
    <section className="page-view active" id="page-overview">
      {p1Layers.envDevices && (
        <div className="env-legend-bar">
          <span className="env-legend-title">环境监测</span>
          <span className="env-legend-item">
            <Wind size={13} color="#38bdf8" /> 气象站
          </span>
          <span className="env-legend-item">
            <CloudRain size={13} color="#fbbf24" /> 雨量站
          </span>
        </div>
      )}

      {selectedStation && (
        <div className="env-floating-card">
          <div className="env-fc-head">
            <div className="env-fc-title">
              <CloudRain size={16} color={selectedStation.status === '超限' ? '#fbbf24' : '#38bdf8'} />
              <span>{selectedStation.name}</span>
            </div>
            <button
              type="button"
              className="panel-toggle-btn"
              title="关闭测点浮窗"
              onClick={() => setSelectedEnvStationId(null)}
            >
              ×
            </button>
          </div>
          <div className="env-fc-sub">
            {selectedStation.sectionName} · {selectedStation.facilityName} · {selectedStation.stake}
          </div>
          <div className="env-fc-badges">
            <span className="env-fc-badge online">• {selectedStation.status === '离线' ? '离线' : '在线'}</span>
            {selectedStation.status === '超限' && (
              <span className="env-fc-badge warn">雨量超限</span>
            )}
            <span style={{ marginLeft: 'auto', fontSize: 11, color: '#94a3b8' }}>最新观测</span>
          </div>
          <div className="env-fc-metrics">
            <div>
              <div className="env-fc-m-label">近1小时雨量</div>
              <div className="env-fc-m-val warn">
                {selectedStation.hourRainMm !== null ? selectedStation.hourRainMm.toFixed(1) : '--'}
                <span> mm</span>
              </div>
            </div>
            <div>
              <div className="env-fc-m-label">当日累计雨量</div>
              <div className="env-fc-m-val cyan">
                {selectedStation.dayRainMm !== null ? selectedStation.dayRainMm.toFixed(1) : '--'}
                <span> mm</span>
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: '#cbd5e1', display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <span>近 6 小时雨量</span>
            <span style={{ color: '#94a3b8' }}>mm</span>
          </div>
          <svg viewBox="0 0 240 52" style={{ width: '100%', height: 48, display: 'block', marginTop: 2 }}>
            <line x1="0" y1="42" x2="240" y2="42" stroke="rgba(148,163,184,0.22)" />
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              points={selectedStation.rain6hSeries
                .map((p, idx) => {
                  const x = 8 + (idx / Math.max(1, selectedStation.rain6hSeries.length - 1)) * 224;
                  const y = 40 - Math.min(34, (p.rainMm / 28) * 34);
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ')}
            />
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#94a3b8' }}>
            <span>09:00</span>
            <span>14:00</span>
          </div>
          <div className="env-fc-foot">
            <span>更新 {selectedStation.reportedAt}</span>
            <button
              type="button"
              className="env-fc-link"
              onClick={() => router.push('/environment/weather')}
            >
              进入环境监测 &gt;
            </button>
          </div>
        </div>
      )}

      <div className="hud-left-col">
        <GlassPanel id="panelOverviewSummary" title="项目概况" collapsible>
          <div className="info-line">
            <span id="p1ProjectScope">
              {activeSec ? `明水—北安段 · ${activeSec.name} (${activeSec.stakeRange})` : '明水—北安段建设项目'}
            </span>
          </div>
          <div className="info-line">
            <span>施工期 · 全线 146.8 km</span>
          </div>
          <div className="kpi-triple">
            <div className="kpi-cell">
              <span className="kpi-label">工区</span>
              <div>
                <span className="kpi-value">{activeSec ? activeSec.sectionsCount : 6}</span>
                <span className="kpi-unit">个</span>
              </div>
            </div>
            <div className="kpi-cell">
              <span className="kpi-label">重点工程</span>
              <div>
                <span className="kpi-value">{activeSec ? activeSec.keyWorksCount : 12}</span>
                <span className="kpi-unit">处</span>
              </div>
            </div>
            <div className="kpi-cell">
              <span className="kpi-label">场站</span>
              <div>
                <span className="kpi-value">{activeSec ? activeSec.yardsCount : 8}</span>
                <span className="kpi-unit">处</span>
              </div>
            </div>
          </div>
        </GlassPanel>

        <GlassPanel
          id="panelMgmtOverview"
          title="管理概览"
          subtitle={dateDelta !== 0 ? datePreset.date : undefined}
          collapsible
        >
          <div className="seg-tabs" id="p1MgmtTabs">
            {(['progress', 'quality', 'safety'] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`seg-tab ${mgmtTab === t ? 'active' : ''}`}
                onClick={() => setMgmtTab(t)}
              >
                {t === 'progress' ? '进度' : t === 'quality' ? '质量' : '安全'}
              </button>
            ))}
          </div>
          <div className="progress-list">
            {mgmtRows.map((item) => {
              const tier = item.pct >= 70 ? 'tier-high' : item.pct >= 40 ? 'tier-mid' : 'tier-low';
              return (
                <div key={item.key} className="progress-item">
                  <div className="progress-main">
                    <div className="progress-row-top">
                      <span className="progress-name">{item.name}</span>
                      <span className="progress-pct">{item.pct.toFixed(1)}%</span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${tier}`}
                        style={{ width: `${Math.min(100, item.pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassPanel>
      </div>

      <div className="hud-right-col">
        <GlassPanel id="panelFocus" title="重点关注" collapsible>
          <div className="focus-list">
            {focusGroups.map((g) => (
              <div
                key={g.id}
                className="focus-row"
                onClick={() =>
                  openModal(`重点关注 · ${g.title}（${g.records.length}${g.unit}）`, [
                    {
                      type: 'dataTable',
                      headers: ['事项名称', '责任工区', '计划期限', '状态'],
                      rows: g.records.map((r) => ({
                        id: String(r.id),
                        cells: [
                          { text: r.title },
                          { text: r.sectionName },
                          { text: r.dueDate },
                          { badge: { text: r.status, tone: r.statusTone } },
                        ],
                      })),
                    },
                  ])
                }
              >
                <span className="focus-left">
                  <span>{g.title}</span>
                </span>
                <span className="focus-right">
                  {g.summaryPrefix}
                  <span className="focus-count">{g.records.length}</span>
                  {g.unit}
                  <ChevronRight size={13} />
                </span>
              </div>
            ))}
            {primaryWeatherWarning && (
              <div
                className="focus-weather-card"
                onClick={() => router.push('/environment/weather')}
              >
                <div className="focus-weather-top">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#fde68a', fontWeight: 700 }}>
                    <CloudRain size={13} color="#fbbf24" /> 不利天气提醒
                  </span>
                  <span style={{ color: '#cbd5e1', fontSize: 11.5 }}>
                    {primaryWeatherWarning.sectionLabel} · {primaryWeatherWarning.facilityLabel}
                  </span>
                </div>
                <div className="focus-weather-bottom">
                  <span>
                    近1小时雨量 <strong style={{ color: '#fbbf24' }}>{primaryWeatherWarning.triggerVal}</strong>
                  </span>
                  <span style={{ color: '#38bdf8', fontWeight: 600 }}>进入环境监测 &gt;</span>
                </div>
              </div>
            )}
          </div>
        </GlassPanel>

        {poiDetailVisible ? (
          <GlassPanel
            id="panelPoiDetail"
            title="对象详情"
            subtitle={activePoi.name}
            headerRight={
              <button
                type="button"
                className="panel-toggle-btn"
                title="关闭详情卡片"
                onClick={() => {
                  setPoiDetailVisible(false);
                  showToast('已收起对象详情，点击地图任意工程点位可重新打开');
                }}
              >
                ×
              </button>
            }
          >
            <div className={`media-card ${p1VideoPlaying ? 'playing' : ''}`}>
              <img src={activePoi.imgPath} alt={activePoi.name} loading="lazy" decoding="async" />
              <div className="media-top-badges">
                <span className="live-pill">
                  <span className="live-dot" />
                  实时监控
                </span>
                <span className="cam-pill" title={activePoi.cameraName}>
                  {activePoi.cameraName}
                </span>
              </div>
              <div className="media-controls-bar">
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={() => setP1VideoPlaying((p) => !p)}
                >
                  {p1VideoPlaying ? <Pause size={13} /> : <Play size={13} />}
                </button>
                <span className="mini-time">
                  {fmtTime(p1VideoSec)} / {activePoi.duration}
                </span>
                <input
                  className="mini-scrubber"
                  type="range"
                  min={0}
                  max={300}
                  value={p1VideoSec}
                  onChange={(e) => setP1VideoSec(Number(e.target.value))}
                />
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={() => setP1VideoMuted((m) => !m)}
                >
                  {p1VideoMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                </button>
                <button
                  type="button"
                  className="mini-ctrl-btn"
                  onClick={() =>
                    openModal(`高清视频监控 · ${activePoi.cameraName}`, [
                      {
                        type: 'media',
                        src: activePoi.imgPath,
                        alt: activePoi.name,
                        liveLabel: '实时高清码流 1080P',
                        camLabel: activePoi.stake,
                      },
                    ])
                  }
                >
                  <Maximize2 size={13} />
                </button>
              </div>
            </div>

            <div className="meta-table">
              <div className="meta-row">
                <span className="meta-key">工程名称</span>
                <span className="meta-val">{activePoi.name}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">工程类型</span>
                <span className="meta-val">{activePoi.type}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">所属工区</span>
                <span className="meta-val">{activePoi.sectionName}</span>
              </div>
              <div className="meta-row">
                <span className="meta-key">当前阶段</span>
                <span className="meta-val">{activePoi.stage}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-primary-glow"
              onClick={() => openModal(`工程详情 · ${activePoi.name}`, buildPoiDetailBlocks(activePoi))}
            >
              <FileText size={15} />
              <span>查看工程详情</span>
            </button>
            <button
              type="button"
              className="link-subtle"
              onClick={() => openModal(`关联资料清单 · ${activePoi.name}`, buildPoiDocsBlocks(activePoi))}
            >
              <span>查看关联资料</span>
              <ChevronRight size={13} />
            </button>
          </GlassPanel>
        ) : null}
      </div>

      <div className="bottom-dock">
        <div className="layer-bar" id="p1LayerBar">
          {layerItems.map((it) => (
            <div
              key={it.key}
              className={`layer-toggle-item ${p1Layers[it.key] ? 'is-on' : 'is-off'}`}
              onClick={() => {
                toggleP1Layer(it.key);
                showToast(`${it.label}：${!p1Layers[it.key] ? '已开启' : '已关闭'}`);
              }}
            >
              <span className="layer-toggle-label">
                {it.icon}
                {it.label}
              </span>
              <span className={`switch ${p1Layers[it.key] ? 'on' : ''}`} />
            </div>
          ))}
        </div>

        <div className="zoom-pill">
          <button type="button" className="zoom-btn" onClick={() => getGlobalCesiumEngine().zoomIn()}>
            +
          </button>
          <button type="button" className="zoom-btn" onClick={() => getGlobalCesiumEngine().zoomOut()}>
            −
          </button>
          <button
            type="button"
            className="zoom-btn"
            onClick={() => {
              setActiveSectionId(null);
              getGlobalCesiumEngine().flyToOverview(1.2);
              showToast('已重置 Cesium 三维地图至全线俯瞰视角');
            }}
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>
    </section>
  );
}
