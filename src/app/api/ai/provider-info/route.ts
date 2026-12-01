import { NextResponse } from 'next/server';
import { AI_MODEL_CATALOG, resolveAiProvider } from '@/lib/ai/provider';
import { requireSession } from '@/lib/api/auth-guard';

export async function GET() {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const resolved = resolveAiProvider();
  return NextResponse.json({
    mode: resolved.mode,
    defaultModelId: resolved.activeModelId,
    modelLabel: resolved.modelLabel,
    hasRemoteProvider: resolved.hasRemoteProvider,
    models: AI_MODEL_CATALOG,
  });
}
