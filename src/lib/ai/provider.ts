import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';

export interface AiModelOption {
  id: string;
  name: string;
  label: string;
  tag: string;
  providerType: 'remote' | 'local';
}

export const AI_MODEL_CATALOG: AiModelOption[] = [
  {
    id: 'qwen4-max',
    name: 'qwen4-max',
    label: 'Qwen4 Max（深度研判）',
    tag: '旗舰推理',
    providerType: 'remote',
  },
  {
    id: 'deepseek-v4.1-flash-1017',
    name: 'deepseek-v4.1-flash-1017',
    label: 'DeepSeek V4.1 Flash（高速推理）',
    tag: '高速备选',
    providerType: 'remote',
  },
  {
    id: 'qwen3.8-flash',
    name: 'qwen3.8-flash',
    label: 'Qwen3.8 Flash（敏捷响应）',
    tag: '轻量敏捷',
    providerType: 'remote',
  },
  {
    id: 'local-db',
    name: 'local-db',
    label: '本地 PostgreSQL 全业务引擎',
    tag: '离线兜底',
    providerType: 'local',
  },
];

export interface ResolvedModelCandidate {
  id: string;
  label: string;
  mode: 'openai-compatible' | 'gateway';
  model: LanguageModel | string;
}

export interface ResolvedAiProvider {
  mode: 'openai-compatible' | 'gateway' | 'local-db-fallback';
  activeModelId: string;
  modelLabel: string;
  hasRemoteProvider: boolean;
  candidates: ResolvedModelCandidate[];
}

export function findModelOption(modelId?: string | null): AiModelOption | undefined {
  if (!modelId) return undefined;
  return AI_MODEL_CATALOG.find((m) => m.id === modelId.trim());
}

export function resolveAiProvider(requestedModelId?: string | null): ResolvedAiProvider {
  const compatBase = process.env.AI_OPENAI_COMPAT_BASE_URL?.trim();
  const compatKey = process.env.AI_OPENAI_COMPAT_API_KEY?.trim();
  const gatewayKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const envDefaultModel = process.env.AI_MODEL_ID?.trim() || 'qwen4-max';

  const hasRemoteProvider = Boolean((compatBase && compatKey) || gatewayKey);
  const requested = requestedModelId?.trim();

  if (requested === 'local-db' || !hasRemoteProvider) {
    return {
      mode: 'local-db-fallback',
      activeModelId: 'local-db',
      modelLabel: hasRemoteProvider
        ? '本地 PostgreSQL 全业务引擎（用户切换）'
        : '本地 PostgreSQL 全业务引擎（实时查库）',
      hasRemoteProvider,
      candidates: [],
    };
  }

  const remoteIds = AI_MODEL_CATALOG.filter((m) => m.providerType === 'remote').map((m) => m.id);
  const primaryId = requested || envDefaultModel;

  // Build ordered failover chain: requested -> remaining catalog models
  const orderedIds: string[] = [primaryId];
  if (envDefaultModel && !orderedIds.includes(envDefaultModel)) {
    orderedIds.push(envDefaultModel);
  }
  for (const id of remoteIds) {
    if (!orderedIds.includes(id)) orderedIds.push(id);
  }

  const candidates: ResolvedModelCandidate[] = [];

  if (compatBase && compatKey) {
    const compatProvider = createOpenAICompatible({
      name: 'jihei-intranet-llm',
      baseURL: compatBase,
      apiKey: compatKey,
    });

    for (const id of orderedIds) {
      const opt = findModelOption(id);
      candidates.push({
        id,
        label: opt?.label ?? `内网模型 (${id})`,
        mode: 'openai-compatible',
        model: compatProvider(id),
      });
    }

    return {
      mode: 'openai-compatible',
      activeModelId: primaryId,
      modelLabel: candidates[0]?.label ?? `内网模型 (${primaryId})`,
      hasRemoteProvider: true,
      candidates,
    };
  }

  // Gateway fallback when AI_GATEWAY_API_KEY is configured
  for (const id of orderedIds) {
    const gatewayModel = id.includes('/') ? id : `openai/${id}`;
    const opt = findModelOption(id);
    candidates.push({
      id,
      label: opt?.label ?? `AI Gateway (${id})`,
      mode: 'gateway',
      model: gatewayModel,
    });
  }

  return {
    mode: 'gateway',
    activeModelId: primaryId,
    modelLabel: candidates[0]?.label ?? `AI Gateway (${primaryId})`,
    hasRemoteProvider: true,
    candidates,
  };
}
