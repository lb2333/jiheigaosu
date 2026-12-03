import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { aiKnowledgeChunks, aiKnowledgeDocs } from '@/db/schema';
import { makeEvidence } from '@/lib/ai/tools/helpers';
import type { KnowledgeCitationCard, KnowledgeCitationItem } from '@/lib/ai/types';

const DOMAIN_STOP_WORDS = new Set([
  '的',
  '了',
  '和',
  '与',
  '及',
  '在',
  '对',
  '请',
  '查询',
  '检索',
  '规范',
  '标准',
  '要求',
  '规定',
  '怎么',
  '如何',
  '什么',
  '一下',
  '相关',
  '对照',
  '查看',
  '帮我',
]);

const HIGH_SIGNAL_TERMS = [
  '强降雨',
  '降雨',
  '暴雨',
  '大风',
  '风速',
  '积水',
  '排水',
  '应急预案',
  '预案',
  '情报板',
  'vms',
  '限速',
  '智慧提速',
  '施工保通',
  '保通',
  '导改',
  '无人机',
  '机巢',
  '航线',
  '空地联动',
  '球机',
  '抓拍',
  '视频ai',
  '梁场',
  '预制梁',
  '箱梁',
  '张拉',
  '压浆',
  '蒸汽养生',
  '养护',
  '架桥机',
  '架梁',
  '吊装',
  '龙门吊',
  '拌合站',
  '混凝土',
  'c50',
  '冬施',
  '冬季',
  '温度',
  '配合比',
  '安全隐患',
  '隐患',
  '超期',
  '销项',
  '监理',
  '高处作业',
  '安全帽',
  '备料',
  '料场',
  '碎石',
  '水泥',
  '沥青',
  '缺口',
  '隔离',
  '复检',
  '黑土地',
  '黑土',
  '表土剥离',
  '防尘网',
  '遥感',
  '桥梁',
  '边坡',
  '质量',
  '安全',
  '天气',
];

function extractSearchTerms(query: string): string[] {
  const lower = query.toLowerCase().trim();
  const terms = new Set<string>();

  for (const term of HIGH_SIGNAL_TERMS) {
    if (lower.includes(term)) {
      terms.add(term);
    }
  }

  // Split by whitespace / punctuation for alphanumeric tokens & short Chinese phrases
  const rawTokens = lower
    .split(/[\s,，。、；;：:？?！!（）()【】\[\]\/\\\-_]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !DOMAIN_STOP_WORDS.has(t));

  for (const tok of rawTokens) {
    terms.add(tok);
    // Also add 2-char Chinese bigrams for better recall on long phrases
    if (/^[\u4e00-\u9fa5]{4,}$/.test(tok)) {
      for (let i = 0; i <= tok.length - 2; i += 2) {
        const bi = tok.slice(i, i + 2);
        if (!DOMAIN_STOP_WORDS.has(bi)) terms.add(bi);
      }
    }
  }

  return Array.from(terms).slice(0, 18);
}

export async function runSearchKnowledgeBase(params: {
  query: string;
  category?: string;
  limit?: number;
}): Promise<KnowledgeCitationCard> {
  const query = params.query.trim();
  const limit = Math.min(Math.max(params.limit ?? 4, 1), 8);
  const terms = extractSearchTerms(query);

  const docs =
    params.category && params.category !== 'all'
      ? await db
          .select()
          .from(aiKnowledgeDocs)
          .where(eq(aiKnowledgeDocs.category, params.category))
      : await db.select().from(aiKnowledgeDocs);

  if (!docs.length) {
    return {
      cardType: 'knowledge_citation',
      query,
      totalHits: 0,
      summary: '知识库当前暂无匹配的规范或应急预案文档，请在「智能体中心 → 工程规范知识库」上传补充。',
      citations: [],
      _evidence: makeEvidence({
        sources: ['ai_knowledge_docs', 'ai_knowledge_chunks'],
        recordCount: 0,
        coverage: 'partial',
        missingNote: '未命中对应分类文档',
      }),
    };
  }

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const allChunks = await db
    .select()
    .from(aiKnowledgeChunks)
    .orderBy(asc(aiKnowledgeChunks.sortOrder));

  const scored: KnowledgeCitationItem[] = [];

  for (const chunk of allChunks) {
    const doc = docMap.get(chunk.docId);
    if (!doc) continue;

    const hayTitle = `${doc.title} ${doc.docCode} ${doc.category}`.toLowerCase();
    const hayHeading = `${chunk.sectionRef} ${chunk.heading}`.toLowerCase();
    const hayContent = chunk.content.toLowerCase();
    const hayKeywords = (chunk.keywords ?? []).map((k) => k.toLowerCase());

    let score = 0;
    for (const term of terms) {
      if (hayKeywords.some((k) => k === term || k.includes(term) || term.includes(k))) {
        score += 5;
      }
      if (hayHeading.includes(term)) score += 4;
      if (hayTitle.includes(term)) score += 3;
      if (hayContent.includes(term)) score += 2;
    }

    if (query.length >= 2 && hayContent.includes(query.toLowerCase())) {
      score += 6;
    }

    if (score > 0) {
      scored.push({
        chunkId: chunk.id,
        docId: doc.id,
        docTitle: doc.title,
        docCode: doc.docCode,
        category: doc.category,
        sectionRef: chunk.sectionRef,
        heading: chunk.heading,
        excerpt: chunk.content,
        score,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  return {
    cardType: 'knowledge_citation',
    query,
    totalHits: scored.length,
    summary:
      top.length > 0
        ? `从工程规范与应急预案知识库命中 ${scored.length} 条相关条款，优先引用 ${top
            .slice(0, 2)
            .map((c) => `《${c.docTitle}》${c.sectionRef}`)
            .join('、')}。`
        : `未在当前知识库中直接命中「${query}」对应的明文条款，请补充关键词或在「智能体中心 → 工程规范知识库」上传对应专项方案。`,
    citations: top,
    _evidence: makeEvidence({
      sources: ['ai_knowledge_docs', 'ai_knowledge_chunks'],
      recordCount: top.length,
      coverage: top.length > 0 ? 'connected' : 'partial',
      missingNote: top.length === 0 ? '当前内置知识库未覆盖该细分条款' : undefined,
    }),
  };
}

export interface ParsedKnowledgeChunk {
  sectionRef: string;
  heading: string;
  content: string;
  keywords: string[];
}

/**
 * Splits raw engineering spec / emergency plan text (plain text or Markdown)
 * into clause-level chunks with inferred section numbers and keywords.
 */
export function splitKnowledgeTextIntoChunks(rawText: string, docTitle: string): ParsedKnowledgeChunk[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Split by Markdown headings or Chinese clause markers (第X条 / 1. / 一、)
  const blocks = normalized
    .split(/\n(?=(?:#{1,3}\s+|第[0-9一二三四五六七八九十百.]+条|(?:\d+\.)+\s*[^\n]{2,30}\n))/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 12);

  const chunksSource = blocks.length > 0 ? blocks : normalized.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);

  return chunksSource.slice(0, 40).map((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const firstLine = lines[0] ?? '';
    const clauseMatch = firstLine.match(/^(?:#{1,3}\s*)?(第[0-9一二三四五六七八九十百.]+条)\s*[:：\-—]?\s*(.*)$/);
    const mdMatch = firstLine.match(/^#{1,3}\s+(.+)$/);

    let sectionRef = `第${idx + 1}条`;
    let heading = `${docTitle} 要点 ${idx + 1}`;
    let content = block;

    if (clauseMatch) {
      sectionRef = clauseMatch[1];
      heading = clauseMatch[2]?.trim() || sectionRef;
      content = lines.length > 1 ? lines.slice(1).join('\n') : block;
    } else if (mdMatch) {
      sectionRef = `第${idx + 1}节`;
      heading = mdMatch[1].trim().slice(0, 48);
      content = lines.length > 1 ? lines.slice(1).join('\n') : heading;
    } else if (lines.length > 1 && firstLine.length <= 36) {
      heading = firstLine;
      content = lines.slice(1).join('\n');
    }

    const keywords = extractSearchTerms(`${heading} ${content}`).slice(0, 10);
    return {
      sectionRef,
      heading,
      content: content.slice(0, 1200),
      keywords,
    };
  });
}
