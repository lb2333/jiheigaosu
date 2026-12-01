'use client';

import { Cpu } from 'lucide-react';
import type { AiModelOption } from '@/lib/ai/provider';

export const AI_MODEL_STORAGE_KEY = 'jihei_ai_model_id';

export function ModelSelector({
  models,
  value,
  onChange,
  compact = false,
}: {
  models: AiModelOption[];
  value: string;
  onChange: (modelId: string) => void;
  compact?: boolean;
}) {
  const list: AiModelOption[] =
    models.length > 0
      ? models
      : [
          {
            id: 'qwen4-max',
            name: 'qwen4-max',
            label: 'Qwen4 Max（深度研判）',
            tag: '旗舰',
            providerType: 'remote',
          },
          {
            id: 'deepseek-v4.1-flash-1017',
            name: 'deepseek-v4.1-flash-1017',
            label: 'DeepSeek V4.1 Flash（高速推理）',
            tag: '高速',
            providerType: 'remote',
          },
          {
            id: 'qwen3.8-flash',
            name: 'qwen3.8-flash',
            label: 'Qwen3.8 Flash（敏捷响应）',
            tag: '敏捷',
            providerType: 'remote',
          },
          {
            id: 'local-db',
            name: 'local-db',
            label: '本地 PostgreSQL 全业务引擎',
            tag: '兜底',
            providerType: 'local',
          },
        ];

  return (
    <label className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-[#071c42]/90 px-2.5 py-1 text-xs text-sky-100">
      <Cpu size={compact ? 12 : 14} className="text-cyan-300 shrink-0" />
      {!compact && <span className="text-sky-300/90 shrink-0">模型引擎</span>}
      <select
        aria-label="选择 AI 模型"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(AI_MODEL_STORAGE_KEY, next);
          }
          onChange(next);
        }}
        className="bg-transparent text-cyan-200 font-medium outline-none cursor-pointer pr-1 max-w-[205px]"
      >
        {list.map((m) => (
          <option key={m.id} value={m.id} className="bg-[#071c42] text-sky-100">
            {m.name === 'local-db' ? m.label : `${m.name} · ${m.tag}`}
          </option>
        ))}
      </select>
    </label>
  );
}
