'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { UavTaskDTO } from '../types';

const PREFLIGHT_ITEMS = [
  '设备机体与桨叶外观核对',
  '电池电量及备电健康核对 (>=90%)',
  '4G/5G 图传与遥控链路检查',
  '实时风速降雨气象适飞条件核对',
  '起降场地净空与现场安全条件检查',
  '飞手操作资质与安全交底核验',
  '空域报备与有效飞行授权核对',
  '任务航线高程障碍物审核通过',
  '失联自动返航(RTH)应急策略确认',
];

export function PreflightSubPage({
  activeSectionId,
  showToast,
}: {
  activeSectionId: string | null;
  showToast: (msg: string) => void;
}) {
  const [tasks, setTasks] = useState<UavTaskDTO[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PREFLIGHT_ITEMS.map((k) => [k, true]))
  );
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = useCallback(async () => {
    const qs = new URLSearchParams({
      sectionId: activeSectionId ?? 'all',
      pageSize: '20',
    });
    const res = await fetch(`/api/v1/m09/tasks?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as { allTasks?: UavTaskDTO[] };
    const list = json.allTasks ?? [];
    setTasks(list);
    if (list.length && !list.some((t) => t.id === selectedId)) {
      setSelectedId(list[0].id);
    }
  }, [activeSectionId, selectedId]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const selTask = tasks.find((t) => t.id === selectedId) ?? tasks[0] ?? null;
  const allPassed = PREFLIGHT_ITEMS.every((k) => checkedMap[k]);

  async function handleConfirmPreflight() {
    if (!selTask || !allPassed) {
      showToast('请先完成全部 9 项飞前安全核对');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/v1/m09/tasks/${encodeURIComponent(selTask.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preflight' }),
      });
      if (!res.ok) {
        showToast(res.status === 403 ? '当前角色无权签发飞前放行' : '飞前核验提交失败');
        return;
      }
      showToast(`任务 ${selTask.id} 飞前 9 项核对通过并已签发放行`);
      await loadTasks();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex items-center gap-2 text-xs">
          <ClipboardCheck size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">飞前检查与起飞授权核验</span>
          <span className="text-sky-200/80">
            核对设备、电池、通信、气象、现场条件、人员资质、有效授权、航线审核及应急策略
          </span>
        </div>
        {selTask ? (
          <StatusBadge
            text={selTask.preflightPassed ? '已放行起飞' : '待飞前核验'}
            tone={selTask.preflightPassed ? 'ok' : 'warn'}
          />
        ) : null}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel title="待检与在途飞行任务" className="lg:col-span-5" bodyClassName="space-y-2">
          {tasks.map((t) => (
            <div
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`p-3 rounded-lg border cursor-pointer text-xs transition ${
                t.id === selTask?.id
                  ? 'border-cyan-300/80 bg-sky-500/20'
                  : 'border-sky-400/25 bg-[#071a3b]/75 hover:border-sky-300/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{t.name}</span>
                <StatusBadge
                  text={t.preflightPassed ? '核验通过' : '待核对'}
                  tone={t.preflightPassed ? 'ok' : 'warn'}
                />
              </div>
              <div className="text-[11px] text-sky-200/80 mt-1">
                {t.id} · {t.uav} · {t.hangar} · 航线 {t.routeCode}
              </div>
            </div>
          ))}
        </GlassPanel>

        <GlassPanel
          title={selTask ? `飞前 9 项强制检查单 · ${selTask.name}` : '飞前检查单'}
          className="lg:col-span-7"
          bodyClassName="space-y-2.5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {PREFLIGHT_ITEMS.map((item, idx) => (
              <label
                key={item}
                className="flex items-center gap-2.5 p-2.5 rounded-lg border border-sky-400/25 bg-[#071a3b]/75 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(checkedMap[item])}
                  onChange={(e) =>
                    setCheckedMap((prev) => ({ ...prev, [item]: e.target.checked }))
                  }
                />
                <span className="text-cyan-300 font-mono">{idx + 1}.</span>
                <span className="text-white">{item}</span>
              </label>
            ))}
          </div>
          <div className="pt-2 border-t border-sky-400/20 flex items-center justify-between text-xs">
            <span className="text-sky-200/85 inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-300" />
              <span>全部 9 项核验通过后方可授权起飞执行</span>
            </span>
            <button
              type="button"
              disabled={submitting || !selTask}
              onClick={() => void handleConfirmPreflight()}
              className="dock-btn primary"
            >
              <CheckCircle2 size={13} />
              <span>{submitting ? '提交中...' : '签署飞前检查通过'}</span>
            </button>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
