'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, FileSearch, Link2, Plane, RefreshCw, Search, Video } from 'lucide-react';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { QualitySubPageProps } from './shared';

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
  linkedBatchCode: string;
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
  mediaType: string;
  fileName: string;
  previewImg: string;
  usageTags: string[];
  clarityStatus: string;
  linkedQualityBatch: string;
}

interface SharedQualityMediaResponse {
  dedupPolicy: string;
  summary: {
    totalCameras: number;
    onlineCameras: number;
    totalUavAssets: number;
    clarityPassRate: number;
  };
  cameras: SharedCameraItem[];
  uavAssets: SharedUavAsset[];
}

export function QualityVideoSubPage({ activeSectionId, showToast }: QualitySubPageProps) {
  const router = useRouter();
  const [batchKeyword, setBatchKeyword] = useState('');
  const [data, setData] = useState<SharedQualityMediaResponse | null>(null);
  const [selectedCamId, setSelectedCamId] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ usage: 'quality' });
      if (activeSectionId) qs.set('sectionId', activeSectionId);
      if (batchKeyword.trim()) qs.set('batchCode', batchKeyword.trim());
      const res = await fetch(`/api/v1/media/shared?${qs.toString()}`);
      if (!res.ok) return;
      const json = (await res.json()) as SharedQualityMediaResponse;
      setData(json);
      if (json.cameras.length && !json.cameras.some((c) => c.id === selectedCamId)) {
        setSelectedCamId(json.cameras[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [activeSectionId, batchKeyword, selectedCamId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedCam =
    data?.cameras.find((c) => c.id === selectedCamId) ?? data?.cameras[0] ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-sky-400/25 bg-[#092149]/80">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Video size={15} className="text-cyan-300" />
          <span className="font-bold text-white">试验室 / 拌合站 / 梁场视频监控（质量取证与问题复核）</span>
          <DataOriginBadge
            kind="live"
            label="同一视频源按质量用途筛选"
            detail="与进度、安全不重复取证"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={batchKeyword}
              onChange={(e) => setBatchKeyword(e.target.value)}
              placeholder="按批次号/场站检索（如 BH- / ZL-）"
              className="h-8 pl-2.5 pr-7 rounded-md bg-[#06183a] border border-sky-400/40 text-xs text-white outline-none focus:border-cyan-300 w-56"
            />
            <Search size={13} className="absolute right-2 top-2 text-sky-300" />
          </div>
          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              void loadData();
              showToast('已刷新质量用途视频与无人机取证列表');
            }}
          >
            <RefreshCw size={12} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <GlassPanel
          title="场站固定视频点位（质量用途筛选）"
          subtitle={`在线 ${data?.summary.onlineCameras ?? 0} / ${data?.summary.totalCameras ?? 0} 路`}
          className="lg:col-span-7"
          bodyClassName="space-y-2 max-h-[430px] overflow-y-auto"
        >
          {loading ? (
            <div className="text-xs text-sky-200/75 py-8 text-center">正在加载质量监控视频...</div>
          ) : (data?.cameras ?? []).length === 0 ? (
            <div className="text-xs text-sky-200/75 py-8 text-center">当前筛选条件下暂无质量场站视频</div>
          ) : (
            (data?.cameras ?? []).map((cam) => (
              <div
                key={cam.id}
                onClick={() => setSelectedCamId(cam.id)}
                className={`p-3 rounded-lg border cursor-pointer transition ${
                  cam.id === selectedCam?.id
                    ? 'border-cyan-300/80 bg-sky-500/20'
                    : 'border-sky-400/25 bg-[#071a3b]/70 hover:border-sky-300/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <Camera size={14} className="text-cyan-300" />
                    <span>{cam.name}</span>
                    <span className="text-[11px] font-mono text-sky-300">({cam.id})</span>
                  </span>
                  <StatusBadge
                    text={cam.status}
                    tone={cam.status === '在线' ? 'ok' : cam.status === '图像异常' ? 'warn' : 'danger'}
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-sky-200/85">
                  <span>
                    {cam.sectionName} · {cam.stake} · {cam.siteType}
                  </span>
                  <span>
                    关联检验批次：<strong className="font-mono text-cyan-200">{cam.linkedBatchCode || '场站全时段留痕'}</strong>
                  </span>
                </div>
              </div>
            ))
          )}
        </GlassPanel>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <GlassPanel title="点位关联批次与追溯入口">
            {selectedCam ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-lg bg-[#061838]/90 border border-sky-400/25 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{selectedCam.name}</span>
                    <span className="font-mono text-[11px] text-cyan-300">{selectedCam.resolution}</span>
                  </div>
                  <div className="text-sky-200/85">位置：{selectedCam.location}（{selectedCam.stake}）</div>
                  <div className="text-sky-200/85">
                    关联批次：<strong className="font-mono text-amber-200">{selectedCam.linkedBatchCode || '待绑定检验批'}</strong>
                  </div>
                  <div className="text-sky-300/75">最近有效时间：{selectedCam.lastTime}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="dock-btn primary"
                    onClick={() => router.push('/quality/trace')}
                  >
                    <Link2 size={13} />
                    <span>跳转质量追溯核对</span>
                  </button>
                  <button
                    type="button"
                    className="dock-btn"
                    onClick={() => router.push('/quality/issues')}
                  >
                    <FileSearch size={13} />
                    <span>查看质量预警台账</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-sky-200/75 py-4 text-center">请选择左侧视频点位</div>
            )}
          </GlassPanel>

          <GlassPanel
            title="同源无人机质量复核影像"
            subtitle={`${data?.summary.totalUavAssets ?? 0} 份`}
            bodyClassName="space-y-2 max-h-[210px] overflow-y-auto"
          >
            {(data?.uavAssets ?? []).map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-sky-400/20 bg-[#07193a]/70 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-white truncate">
                    <Plane size={13} className="text-cyan-300 shrink-0" />
                    <span className="truncate">{u.location}</span>
                  </div>
                  <div className="text-[11px] text-sky-300/80 mt-0.5 font-mono">
                    批次 {u.linkedQualityBatch || '现场巡检'} · {u.capturedAt}
                  </div>
                </div>
                <StatusBadge text={u.clarityStatus} tone={u.clarityStatus === '清晰' ? 'ok' : 'warn'} />
              </div>
            ))}
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
