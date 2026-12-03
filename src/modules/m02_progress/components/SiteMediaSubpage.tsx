'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, CheckCircle2, Compass, Film, Plane, RefreshCw, ShieldAlert } from 'lucide-react';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePlatformStore } from '@/lib/store/platform-store';

interface SharedCameraItem {
  id: string;
  sectionId: string;
  sectionName: string;
  name: string;
  stake: string;
  location: string;
  siteType: string;
  purpose: string;
  status: string;
  lastTime: string;
  resolution: string;
  linkedObjectCode: string;
  usageTags: string[];
}

interface SharedUavAsset {
  id: string;
  taskId: string;
  sectionId: string;
  sectionName: string;
  stake: string;
  location: string;
  capturedAt: string;
  mediaType: '照片' | '视频' | '航迹';
  fileName: string;
  previewImg: string;
  usageTags: string[];
  clarityStatus: string;
  coveragePct: number;
  completenessStatus: string;
  linkedProgressNode: string;
}

interface SharedMediaResponse {
  dedupPolicy: string;
  summary: {
    totalCameras: number;
    onlineCameras: number;
    totalUavAssets: number;
    clarityPassRate: number;
    completeCount: number;
    avgCoveragePct: number;
  };
  cameras: SharedCameraItem[];
  uavAssets: SharedUavAsset[];
}

export function SiteMediaSubpage() {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const [mediaType, setMediaType] = useState<'全部' | '照片' | '视频' | '航迹'>('全部');
  const [data, setData] = useState<SharedMediaResponse | null>(null);
  const [selectedUavId, setSelectedUavId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ usage: 'progress' });
      if (activeSectionId) qs.set('sectionId', activeSectionId);
      if (mediaType !== '全部') qs.set('mediaType', mediaType);
      const res = await fetch(`/api/v1/media/shared?${qs.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as SharedMediaResponse;
      setData(json);
      if (json.uavAssets.length && !json.uavAssets.some((a) => a.id === selectedUavId)) {
        setSelectedUavId(json.uavAssets[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [activeSectionId, mediaType, selectedUavId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedUav =
    data?.uavAssets.find((a) => a.id === selectedUavId) ?? data?.uavAssets[0] ?? null;

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
            <Film size={16} className="text-cyan-300" />
            <span>02 进度管理 · 现场影像进度</span>
          </span>
          <span className="text-xs text-sky-200/80">
            按工区、桩号与时间归集无人机巡航及固定视频，作为形象进度与关键节点佐证
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DataOriginBadge
            kind="live"
            label="一源多用 · 进度用途筛选"
            detail="与质量/安全模块不重复取证"
          />
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/progress/bim')}
          >
            对照 BIM 模拟
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/progress/plan')}
          >
            对照计划节点
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">进度用途固定视频点位</div>
          <div className="text-xl font-bold text-white mt-1 tabular-nums">
            {data?.summary.onlineCameras ?? 0} / {data?.summary.totalCameras ?? 0}
            <span className="text-xs font-normal text-emerald-300 ml-1.5">在线</span>
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">无人机巡航影像与航迹</div>
          <div className="text-xl font-bold text-cyan-300 mt-1 tabular-nums">
            {data?.summary.totalUavAssets ?? 0} 份
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">影像清晰度达标率</div>
          <div className="text-xl font-bold text-emerald-300 mt-1 tabular-nums">
            {data?.summary.clarityPassRate ?? 100}%
          </div>
        </div>
        <div className="px-4 py-3 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">平均路线覆盖率 / 完整件</div>
          <div className="text-xl font-bold text-sky-100 mt-1 tabular-nums">
            {data?.summary.avgCoveragePct ?? 0}% · {data?.summary.completeCount ?? 0} 份完整
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        {/* Left: UAV Media & Track Archive */}
        <GlassPanel
          title="无人机巡航形象进度与三项核查"
          subtitle="清晰度 / 覆盖范围 / 完整性"
          className="lg:col-span-7 flex flex-col min-h-0"
          bodyClassName="flex flex-col gap-2.5 overflow-y-auto"
          headerRight={
            <div className="flex items-center gap-1.5">
              {(['全部', '照片', '视频', '航迹'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMediaType(t)}
                  className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                    mediaType === t
                      ? 'border-cyan-300 bg-cyan-500/30 text-white font-semibold'
                      : 'border-sky-400/30 text-sky-200'
                  }`}
                >
                  {t}
                </button>
              ))}
              <button type="button" className="dock-btn" onClick={() => void loadData()}>
                <RefreshCw size={12} />
              </button>
            </div>
          }
        >
          {loading ? (
            <div className="text-xs text-sky-200/75 py-8 text-center">正在加载共享影像库...</div>
          ) : (
            <div className="space-y-2">
              {(data?.uavAssets ?? []).map((item) => {
                const active = item.id === selectedUav?.id;
                const clearOk = item.clarityStatus === '清晰';
                const compOk = item.completenessStatus === '完整';
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedUavId(item.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition ${
                      active
                        ? 'border-cyan-300/75 bg-sky-500/20'
                        : 'border-sky-400/25 bg-[#071a3b]/70 hover:border-sky-300/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Plane size={14} className="text-cyan-300 shrink-0" />
                        <span className="font-semibold text-white text-xs">{item.location}</span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/70 text-sky-200 font-mono">
                          {item.stake}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge
                          text={item.clarityStatus}
                          tone={clearOk ? 'ok' : 'warn'}
                        />
                        <StatusBadge
                          text={`覆盖 ${item.coveragePct}%`}
                          tone={item.coveragePct >= 95 ? 'ok' : 'warn'}
                        />
                        <StatusBadge
                          text={item.completenessStatus}
                          tone={compOk ? 'ok' : 'danger'}
                        />
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-sky-200/85">
                      <span>
                        关联节点：<strong className="text-cyan-200">{item.linkedProgressNode || '沿线施工形象核查'}</strong>
                      </span>
                      <span className="font-mono text-sky-300/80">
                        {item.sectionName} · {item.mediaType} · {item.capturedAt}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassPanel>

        {/* Right: Preview + Shared Fixed Cameras */}
        <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
          <GlassPanel title="形象佐证预览与节点对照" className="shrink-0">
            {selectedUav ? (
              <div className="space-y-2.5 text-xs">
                <div className="relative h-44 rounded-lg overflow-hidden border border-sky-400/30">
                  <img
                    src={selectedUav.previewImg}
                    alt={selectedUav.location}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-slate-950/80 flex items-center justify-between text-[11px]">
                    <span className="font-mono text-cyan-200">{selectedUav.fileName}</span>
                    <span className="text-sky-200">采集 {selectedUav.capturedAt}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                  <div className="p-2 rounded bg-[#071b3c]/75 border border-sky-400/20">
                    <span className="text-sky-300">佐证进度节点：</span>
                    <div className="font-semibold text-white mt-0.5">
                      {selectedUav.linkedProgressNode || '日常巡航形象'}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-[#071b3c]/75 border border-sky-400/20">
                    <span className="text-sky-300">复用主线标签（不重复取证）：</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {selectedUav.usageTags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[10px] text-cyan-200"
                        >
                          {t === 'progress' ? '进度佐证' : t === 'quality' ? '质量核验' : '安全巡检'}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-sky-200/75 py-6 text-center">暂无选中影像</div>
            )}
          </GlassPanel>

          <GlassPanel
            title="同源固定视频监测点（进度用途筛选）"
            className="flex-1 min-h-0 flex flex-col"
            bodyClassName="overflow-y-auto space-y-1.5"
          >
            {(data?.cameras ?? []).map((cam) => (
              <div
                key={cam.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-sky-400/20 bg-[#07193a]/70 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-white truncate">
                    <Camera size={13} className="text-cyan-300 shrink-0" />
                    <span className="truncate">{cam.name}</span>
                  </div>
                  <div className="text-[11px] text-sky-300/80 mt-0.5">
                    {cam.sectionName} · {cam.stake} · {cam.siteType}（{cam.linkedObjectCode || cam.id}）
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge
                    text={cam.status}
                    tone={cam.status === '在线' ? 'ok' : cam.status === '图像异常' ? 'warn' : 'danger'}
                  />
                </div>
              </div>
            ))}
          </GlassPanel>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950/60 border border-sky-400/20 text-[11px] text-sky-300/85">
        <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
        <span>{data?.dedupPolicy || '同一视频/无人机源按用途标签筛选，跨进度/质量/安全主线不重复取证'}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-sky-300">
          <Compass size={12} />
          <span>支持直接对照进度报表与 BIM 节点</span>
        </span>
        {loading ? <ShieldAlert size={12} className="text-amber-300" /> : null}
      </div>
    </div>
  );
}
