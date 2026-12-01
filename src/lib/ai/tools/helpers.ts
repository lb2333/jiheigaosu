import { formatNowLabels } from '@/lib/api/auth-guard';
import type { AiEvidence } from '@/lib/ai/types';

export const SECTION_LABELS: Record<string, string> = {
  all: '全线六工区',
  sec1: '一工区',
  sec2: '二工区',
  sec3: '三工区',
  sec4: '四工区',
  sec5: '五工区',
  sec6: '六工区',
};

export function resolveSectionIdFromText(text?: string | null): string {
  const s = (text ?? '').trim();
  if (!s) return 'all';
  if (s === 'sec1' || s.includes('一工区') || s.includes('1工区') || s.includes('A1')) return 'sec1';
  if (s === 'sec2' || s.includes('二工区') || s.includes('2工区') || s.includes('A2')) return 'sec2';
  if (s === 'sec3' || s.includes('三工区') || s.includes('3工区') || s.includes('A3')) return 'sec3';
  if (s === 'sec4' || s.includes('四工区') || s.includes('4工区') || s.includes('A4')) return 'sec4';
  if (s === 'sec5' || s.includes('五工区') || s.includes('5工区') || s.includes('A5')) return 'sec5';
  if (s === 'sec6' || s.includes('六工区') || s.includes('6工区') || s.includes('A6')) return 'sec6';
  return 'all';
}

export function getSectionLabel(sectionId: string): string {
  return SECTION_LABELS[sectionId] ?? '全线六工区';
}

export function makeEvidence(params: {
  sources: string[];
  recordCount: number;
  period?: string;
  coverage?: 'connected' | 'partial' | 'unconnected';
  missingNote?: string;
}): AiEvidence {
  return {
    sources: params.sources,
    queriedAt: formatNowLabels().fullMinute,
    period: params.period,
    recordCount: params.recordCount,
    coverage: params.coverage ?? (params.recordCount > 0 ? 'connected' : 'partial'),
    missingNote: params.missingNote,
  };
}
