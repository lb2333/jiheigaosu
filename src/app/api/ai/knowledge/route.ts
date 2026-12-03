import { NextRequest, NextResponse } from 'next/server';
import { asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { aiKnowledgeChunks, aiKnowledgeDocs } from '@/db/schema';
import { writeAuditLog } from '@/lib/api/audit';
import { requireSession, requireWriteSession } from '@/lib/api/auth-guard';
import {
  runSearchKnowledgeBase,
  splitKnowledgeTextIntoChunks,
} from '@/lib/ai/tools/knowledge';

const uploadDocSchema = z.object({
  title: z.string().min(2).max(120),
  category: z.enum(['施工规范', '应急预案', '质量标准', '安全制度', '黑土环保']),
  docCode: z.string().min(2).max(60).default('Q/JHGS-CUSTOM'),
  version: z.string().min(1).max(30).default('V1.0'),
  summary: z.string().max(300).optional(),
  content: z.string().min(15).max(30_000),
});

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireSession();
  if (errorResponse) return errorResponse;

  const query = req.nextUrl.searchParams.get('q')?.trim() || '';
  const category = req.nextUrl.searchParams.get('category')?.trim() || 'all';
  const docId = req.nextUrl.searchParams.get('docId')?.trim() || '';

  if (docId) {
    const [docRows, chunks] = await Promise.all([
      db.select().from(aiKnowledgeDocs).where(eq(aiKnowledgeDocs.id, docId)).limit(1),
      db
        .select()
        .from(aiKnowledgeChunks)
        .where(eq(aiKnowledgeChunks.docId, docId))
        .orderBy(asc(aiKnowledgeChunks.sortOrder)),
    ]);
    return NextResponse.json({ doc: docRows[0] ?? null, chunks });
  }

  const docs =
    category && category !== 'all'
      ? await db
          .select()
          .from(aiKnowledgeDocs)
          .where(eq(aiKnowledgeDocs.category, category))
          .orderBy(desc(aiKnowledgeDocs.createdAt))
      : await db.select().from(aiKnowledgeDocs).orderBy(desc(aiKnowledgeDocs.createdAt));

  const searchResult = query
    ? await runSearchKnowledgeBase({ query, category, limit: 6 })
    : null;

  return NextResponse.json({
    docs,
    searchResult,
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession(
    '权限不足：仅管理员、工程师或监理可上传工程规范或应急预案至知识库'
  );
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const parsed = uploadDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: '知识文档参数无效', detail: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const chunks = splitKnowledgeTextIntoChunks(d.content, d.title);
  if (!chunks.length) {
    return NextResponse.json({ error: '文档正文过短，无法提取有效条款切片' }, { status: 400 });
  }

  const docId = `kb-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const summary = d.summary?.trim() || chunks[0].content.slice(0, 120);

  await db.transaction(async (tx) => {
    await tx.insert(aiKnowledgeDocs).values({
      id: docId,
      title: d.title,
      category: d.category,
      docCode: d.docCode,
      version: d.version,
      summary,
      chunkCount: chunks.length,
      uploadedBy: session.user.name || session.user.email,
    });

    await tx.insert(aiKnowledgeChunks).values(
      chunks.map((ch, idx) => ({
        id: `${docId}__c${idx + 1}`,
        docId,
        sectionRef: ch.sectionRef,
        heading: ch.heading,
        content: ch.content,
        keywords: ch.keywords,
        sortOrder: idx + 1,
      }))
    );
  });

  await writeAuditLog({
    moduleId: 'ai',
    action: '上传工程规范知识文档',
    target: `${d.title} (${d.docCode})`,
    detail: { docId, category: d.category, chunkCount: chunks.length },
    session,
    swallowError: true,
  });

  return NextResponse.json({
    doc: {
      id: docId,
      title: d.title,
      category: d.category,
      docCode: d.docCode,
      version: d.version,
      summary,
      chunkCount: chunks.length,
    },
  });
}

export async function DELETE(req: NextRequest) {
  const { session, errorResponse } = await requireWriteSession(
    '权限不足：仅管理员、工程师或监理可删除知识库文档'
  );
  if (errorResponse) return errorResponse;

  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: '缺少文档 id' }, { status: 400 });
  }
  if (!id.startsWith('kb-custom-') && session.user.role !== 'admin') {
    return NextResponse.json({ error: '平台预置规范文档仅限超级管理员删除' }, { status: 403 });
  }

  await db.delete(aiKnowledgeDocs).where(eq(aiKnowledgeDocs.id, id));
  await writeAuditLog({
    moduleId: 'ai',
    action: '删除工程规范知识文档',
    target: id,
    session,
    swallowError: true,
  });

  return NextResponse.json({ deleted: id });
}
