'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckSquare, Plus, RefreshCw, ShieldAlert } from 'lucide-react';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface ChecklistItem {
  id: string;
  category: '施工人员' | '机械设施' | '作业环境' | '施工过程';
  itemName: string;
  isMandatory: boolean;
  evidenceReq: string;
  applicableScenes: string[];
}

const CATEGORIES = ['全部', '施工人员', '机械设施', '作业环境', '施工过程'] as const;

export function ChecklistSubPage({ showToast }: { showToast: (msg: string) => void }) {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('全部');
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, mandatory: 0 });
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<'施工人员' | '机械设施' | '作业环境' | '施工过程'>('施工人员');
  const [newReq, setNewReq] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const qs = new URLSearchParams();
    if (category !== '全部') qs.set('category', category);
    const res = await fetch(`/api/v1/m09/checklists?${qs.toString()}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      items?: ChecklistItem[];
      summary?: { total: number; mandatory: number };
    };
    setItems(json.items ?? []);
    if (json.summary) setSummary(json.summary);
  }, [category]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function toggleMandatory(item: ChecklistItem) {
    const res = await fetch('/api/v1/m09/checklists', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, isMandatory: !item.isMandatory }),
    });
    if (!res.ok) {
      showToast(res.status === 403 ? '当前角色无权修改检查清单配置' : '更新失败');
      return;
    }
    showToast(`已更新 ${item.id} 必查标记`);
    await loadData();
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/v1/m09/checklists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newCat,
          itemName: newName.trim(),
          evidenceReq: newReq.trim() || '航点正射及局部清晰取证',
          isMandatory: true,
        }),
      });
      if (!res.ok) {
        showToast(res.status === 403 ? '当前角色无权新增检查项' : '新增失败');
        return;
      }
      setNewName('');
      setNewReq('');
      showToast('已新增无人机巡检检查项并持久化');
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full h-full p-4 pb-6 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/30 bg-[#081d42]/85">
        <div className="flex items-center gap-2 text-xs">
          <CheckSquare size={15} className="text-cyan-300" />
          <span className="font-bold text-white text-sm">无人机巡检检查清单</span>
          <span className="text-sky-200/80">
            按施工人员、机械设施、作业环境和施工过程组织，共 {summary.total} 项（必查 {summary.mandatory} 项）
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                category === c
                  ? 'border-cyan-300 bg-cyan-500/30 text-white font-semibold'
                  : 'border-sky-400/30 text-sky-200'
              }`}
            >
              {c}
            </button>
          ))}
          <button type="button" className="dock-btn" onClick={() => void loadData()}>
            <RefreshCw size={12} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
        <GlassPanel title="巡检检查标准清单与取证要求" className="lg:col-span-8" bodyClassName="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-lg border border-sky-400/25 bg-[#071a3b]/75 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <StatusBadge text={item.category} tone="info" />
                  <span className="font-semibold text-white">{item.itemName}</span>
                  {item.isMandatory ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[10px] text-amber-200">
                      <ShieldAlert size={10} /> 必查点
                    </span>
                  ) : null}
                </div>
                <div className="text-[11.5px] text-sky-200/80 mt-1">
                  取证要求：{item.evidenceReq} · 适用场景：{item.applicableScenes.join('、')}
                </div>
              </div>
              <button
                type="button"
                className="dock-btn"
                onClick={() => void toggleMandatory(item)}
              >
                {item.isMandatory ? '设为常规' : '设为必查'}
              </button>
            </div>
          ))}
        </GlassPanel>

        <GlassPanel title="新增检查项配置" className="lg:col-span-4">
          <form onSubmit={handleAdd} className="space-y-3 text-xs">
            <div>
              <label className="block text-sky-300 mb-1">检查维度</label>
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as ChecklistItem['category'])}
                className="glass-select w-full h-9 px-2.5"
              >
                <option value="施工人员">施工人员</option>
                <option value="机械设施">机械设施</option>
                <option value="作业环境">作业环境</option>
                <option value="施工过程">施工过程</option>
              </select>
            </div>
            <div>
              <label className="block text-sky-300 mb-1">检查项目名称</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：高墩作业平台临边封闭核查"
                className="w-full h-9 px-3 rounded-lg bg-[#06183a] border border-sky-400/40 text-white outline-none focus:border-cyan-300"
              />
            </div>
            <div>
              <label className="block text-sky-300 mb-1">取证要求说明</label>
              <textarea
                rows={3}
                value={newReq}
                onChange={(e) => setNewReq(e.target.value)}
                placeholder="例如：正射全景 + 局部特写双光留痕"
                className="w-full p-2.5 rounded-lg bg-[#06183a] border border-sky-400/40 text-white outline-none focus:border-cyan-300"
              />
            </div>
            <button type="submit" disabled={saving} className="dock-btn primary w-full justify-center">
              <Plus size={13} />
              <span>{saving ? '保存中...' : '新增并同步任务模板'}</span>
            </button>
          </form>
        </GlassPanel>
      </div>
    </div>
  );
}
