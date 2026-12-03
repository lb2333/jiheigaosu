'use client';

import { useCallback, useEffect, useState } from 'react';
import { FlaskConical, RefreshCw, Sparkles } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface AlgoValidationItem {
  id: string;
  sceneName: string;
  modelVersion: string;
  sampleCount: number;
  precisionPct: number;
  recallPct: number;
  fieldVerifyResult: string;
  optimizationNote: string;
  retestDate: string;
  status: '已验证适用' | '优化复测中';
}

export function AlgoVerifySubPage({ showToast }: { showToast: (msg: string) => void }) {
  const [statusFilter, setStatusFilter] = useState('全部');
  const [items, setItems] = useState<AlgoValidationItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, verifiedCount: 0, retestingCount: 0 });
  const [selectedId, setSelectedId] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams({ status: statusFilter });
    const res = await fetch(`/api/v1/m09/algo-verify?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      items?: AlgoValidationItem[];
      summary?: { total: number; verifiedCount: number; retestingCount: number };
    };
    const list = json.items ?? [];
    setItems(list);
    if (json.summary) setSummary(json.summary);
    if (list.length && !list.some((x) => x.id === selectedId)) {
      setSelectedId(list[0].id);
      setNoteDraft(list[0].optimizationNote);
    }
  }, [statusFilter, selectedId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const sel = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  async function submitRetest(nextStatus: '已验证适用' | '优化复测中') {
    if (!sel) return;
    const res = await fetch('/api/v1/m09/algo-verify', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: sel.id,
        status: nextStatus,
        optimizationNote: noteDraft,
      }),
    });
    if (!res.ok) {
      showToast(res.status === 403 ? '当前角色无权更新算法验证记录' : '更新失败');
      return;
    }
    showToast(`已更新算法 ${sel.modelVersion} 现场验证与复测记录`);
    await loadData();
  }

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex items-center gap-2 text-xs">
          <FlaskConical size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">智能识别算法适用性验证</span>
          <span className="text-sky-200/80">
            记录识别场景、验证样本、模型版本、现场验证结果、优化说明及复测记录（共 {summary.total} 项）
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {['全部', '已验证适用', '优化复测中'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                statusFilter === s
                  ? 'border-cyan-300 bg-cyan-500/30 text-white font-semibold'
                  : 'border-sky-400/30 text-sky-200'
              }`}
            >
              {s}
            </button>
          ))}
          <button type="button" className="dock-btn" onClick={() => void loadData()}>
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel
          title={`算法场景验证矩阵（已验证 ${summary.verifiedCount} / 复测中 ${summary.retestingCount}）`}
          className="lg:col-span-7"
          bodyClassName="space-y-2"
        >
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setSelectedId(item.id);
                setNoteDraft(item.optimizationNote);
              }}
              className={`p-3 rounded-lg border cursor-pointer text-xs transition ${
                item.id === sel?.id
                  ? 'border-cyan-300/80 bg-sky-500/20'
                  : 'border-sky-400/25 bg-[#071a3b]/75 hover:border-sky-300/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{item.sceneName}</span>
                <StatusBadge
                  text={item.status}
                  tone={item.status === '已验证适用' ? 'ok' : 'warn'}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-sky-200/85">
                <span className="font-mono text-cyan-200">{item.modelVersion}</span>
                <span>
                  样本 {item.sampleCount} 组 · 准确率 <strong>{item.precisionPct}%</strong> · 召回率{' '}
                  <strong>{item.recallPct}%</strong>
                </span>
              </div>
              <div className="text-[11px] text-sky-300/80 mt-1">{item.fieldVerifyResult}</div>
            </div>
          ))}
        </GlassPanel>

        <GlassPanel title="现场验证结论与优化复测登记" className="lg:col-span-5">
          {sel ? (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg border border-sky-400/25 bg-[#061838]/90 space-y-1">
                <div className="font-bold text-white">{sel.sceneName}</div>
                <div className="font-mono text-cyan-300">{sel.modelVersion}</div>
                <div className="text-sky-200/85 pt-1">最近复测日期：{sel.retestDate}</div>
                <div className="text-sky-200/85">现场验证结果：{sel.fieldVerifyResult}</div>
              </div>
              <div>
                <label className="block text-sky-300 mb-1">优化说明与复测记录</label>
                <textarea
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#06183a] border border-sky-400/40 text-white outline-none focus:border-cyan-300"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="dock-btn primary"
                  onClick={() => void submitRetest('已验证适用')}
                >
                  <Sparkles size={13} />
                  <span>复测通过·标记适用</span>
                </button>
                <button
                  type="button"
                  className="dock-btn"
                  onClick={() => void submitRetest('优化复测中')}
                >
                  <span>记录并转入优化复测</span>
                </button>
              </div>
            </div>
          ) : null}
        </GlassPanel>
      </div>
    </div>
  );
}
