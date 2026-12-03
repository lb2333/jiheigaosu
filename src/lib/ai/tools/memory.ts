import { and, desc, eq, or } from 'drizzle-orm';
import { db } from '@/db';
import { aiMemories } from '@/db/schema';
import type { AuthSession } from '@/lib/api/auth-guard';
import type { MemorySavedCard } from '@/lib/ai/types';

export interface ActiveMemoryItem {
  id: string;
  scope: string;
  category: string;
  content: string;
}

export async function loadActiveMemoriesForContext(userId: string): Promise<ActiveMemoryItem[]> {
  try {
    const rows = await db
      .select({
        id: aiMemories.id,
        scope: aiMemories.scope,
        category: aiMemories.category,
        content: aiMemories.content,
      })
      .from(aiMemories)
      .where(
        and(
          eq(aiMemories.enabled, true),
          or(eq(aiMemories.scope, 'project'), eq(aiMemories.userId, userId))
        )
      )
      .orderBy(desc(aiMemories.updatedAt))
      .limit(10);
    return rows;
  } catch (err) {
    console.warn('[ai/memory] loadActiveMemoriesForContext warning:', err);
    return [];
  }
}

export function formatMemoriesForPrompt(memories: ActiveMemoryItem[]): string {
  if (!memories.length) return '（当前暂无启用的跨会话记忆规则）';
  const catMap: Record<string, string> = {
    preference: '个人偏好',
    standing_rule: '常驻规则',
    lesson_learned: '历史经验',
    focus_entity: '重点盯控',
  };
  return memories
    .map(
      (m, idx) =>
        `${idx + 1}. [${m.scope === 'project' ? '项目级' : '个人级'}/${catMap[m.category] ?? m.category}] ${m.content}`
    )
    .join('\n');
}

export async function runSaveAgentMemory(params: {
  content: string;
  category?: 'preference' | 'standing_rule' | 'lesson_learned' | 'focus_entity';
  scope?: 'user' | 'project';
  threadId?: string;
  session?: AuthSession;
}): Promise<MemorySavedCard> {
  const userRole = params.session?.user.role ?? 'viewer';
  const resolvedScope: 'user' | 'project' =
    params.scope === 'project' && userRole === 'admin' ? 'project' : 'user';
  const category = params.category ?? 'preference';
  const id = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  await db.insert(aiMemories).values({
    id,
    scope: resolvedScope,
    userId: params.session?.user.id ?? null,
    category,
    content: params.content.trim().slice(0, 300),
    sourceThreadId: params.threadId ?? null,
    enabled: true,
  });

  return {
    cardType: 'memory_saved',
    memoryId: id,
    scope: resolvedScope,
    category,
    content: params.content.trim().slice(0, 300),
    message: `已将此规则记入「${resolvedScope === 'project' ? '项目长期记忆' : '个人长期记忆'}」，后续跨会话分析与办理将自动遵循（可在智能体中心随时停用或删除）。`,
  };
}
