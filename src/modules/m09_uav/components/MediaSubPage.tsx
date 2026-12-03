'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface MediaAssetRow {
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
  clarityStatus: '清晰' | '局部模糊待补拍';
  coveragePct: number;
  completenessStatus: '完整' | '缺漏待补采';
  linkedHazardId: string;
}

export function MediaSubPage({
  activeSectionId,
  showToast,
}: {
  activeSectionId: string | null;
  showToast: (msg: string) => void;
}) {
  const [mediaType, setMediaType] = useState('全部');
  const [items, setItems] = useState<MediaAssetRow[]>([]);
  const [kpis, setKpis] = useState({ total: 0, clearCount: 0, completeCount: 0, avgCoverage: 0 });
  const [selectedId, setSelectedId] = useState('');

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams({
      sectionId: activeSectionId ?? 'all',
      mediaType,
    });
    const res = await fetch(`/api/v1/m09/media?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      items?: MediaAssetRow[];
      kpis?: { total: number; clearCount: number; completeCount: number; avgCoverage: number };
    };
    const list = json.items ?? [];
    setItems(list);
    if (json.kpis) setKpis(json.kpis);
    if (list.length && !list.some((x) => x.id === selectedId)) {
      setSelectedId(list[0].id);
    }
  }, [activeSectionId, mediaType, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sel = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  async function markChecked(item: MediaAssetRow) {
    const res = await fetch('/api/v1/m09/media', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: item.id,
        clarityStatus: '清晰',
        completenessStatus: '完整',
        coveragePct: Math.max(item.coveragePct, 98.0),
      }),
    });
    if (!res.ok) {
      showToast(res.status === 403 ? '当前角色无权更新影像核验状态' : '更新失败');
      return;
    }
    showToast(`已完成 ${item.fileName} 清晰度与完整性复核`);
    await loadData();
  }

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <ImageIcon size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">无人机影像成果库</span>
          <DataOriginBadge
            kind="live"
            label="按任务/时间/位置/设备归集"
            detail="清晰度 · 覆盖范围 · 完整性检查"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {['全部', '照片', '视频', '航迹'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setMediaType(t)}
              className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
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
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="px-4 py-2.5 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">成果归集总数</div>
          <div className="text-lg font-bold text-white mt-0.5 tabular-nums">{kpis.total} 份</div>
        </div>
        <div className="px-4 py-2.5 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">清晰度合格</div>
          <div className="text-lg font-bold text-emerald-300 mt-0.5 tabular-nums">
            {kpis.clearCount} / {kpis.total}
          </div>
        </div>
        <div className="px-4 py-2.5 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">平均路线覆盖率</div>
          <div className="text-lg font-bold text-cyan-300 mt-0.5 tabular-nums">{kpis.avgCoverage}%</div>
        </div>
        <div className="px-4 py-2.5 rounded-xl border border-sky-400/25 bg-[#092149]/80">
          <div className="text-[11px] text-sky-300">完整归档件数</div>
          <div className="text-lg font-bold text-sky-100 mt-0.5 tabular-nums">
            {kpis.completeCount} / {kpis.total}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel title="成果清单与三项质量检查" className="lg:col-span-7" bodyClassName="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => setSelectedId(item.id)}
              className={`p-3 rounded-lg border cursor-pointer text-xs transition ${
                item.id === sel?.id
                  ? 'border-cyan-300/80 bg-sky-500/20'
                  : 'border-sky-400/25 bg-[#071a3b]/75 hover:border-sky-300/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-white">
                  {item.location} · <span className="font-mono text-cyan-300">{item.fileName}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <StatusBadge text={item.clarityStatus} tone={item.clarityStatus === '清晰' ? 'ok' : 'warn'} />
                  <StatusBadge
                    text={item.completenessStatus}
                    tone={item.completenessStatus === '完整' ? 'ok' : 'danger'}
                  />
                </div>
              </div>
              <div className="text-[11px] text-sky-200/80 mt-1 flex flex-wrap justify-between gap-2">
                <span>
                  {item.sectionName} · {item.stake} · 任务 {item.taskId}
                </span>
                <span>覆盖率 {item.coveragePct}% · {item.capturedAt}</span>
              </div>
            </div>
          ))}
        </GlassPanel>

        <GlassPanel title="影像预览与复核确认" className="lg:col-span-5">
          {sel ? (
            <div className="space-y-3 text-xs">
              <div className="relative h-52 rounded-lg overflow-hidden border border-sky-400/30">
                <img
                  src={sel.previewImg}
                  alt={sel.fileName}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute bottom-0 inset-x-0 px-3 py-1.5 bg-slate-950/80 flex justify-between text-[11px]">
                  <span className="font-mono text-cyan-200">{sel.id}</span>
                  <span>{sel.mediaType} · {sel.capturedAt}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {sel.usageTags.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-[11px] text-cyan-200"
                    >
                      用途：{t === 'progress' ? '进度' : t === 'quality' ? '质量' : '安全'}
                    </span>
                  ))}
                </div>
                {sel.clarityStatus !== '清晰' || sel.completenessStatus !== '完整' ? (
                  <button
                    type="button"
                    className="dock-btn primary"
                    onClick={() => void markChecked(sel)}
                  >
                    <CheckCircle2 size={13} />
                    <span>补采确认合格</span>
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </GlassPanel>
      </div>
    </div>
  );
}
