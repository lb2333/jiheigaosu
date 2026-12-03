import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import {
  focusItems,
  materialReports,
  progressReports,
  qualityIssues,
  safetyHazards,
} from '@/db/schema';
import { writeAuditLog } from '@/lib/api/audit';
import type { AuthSession } from '@/lib/api/auth-guard';
import { getSectionLabel, makeEvidence } from '@/lib/ai/tools/helpers';
import type { TodoPushedCard, WorkflowGuideCard } from '@/lib/ai/types';

export type WorkflowGuideType =
  | 'hazard_rectify'
  | 'progress_report'
  | 'material_report'
  | 'quality_review';

export async function runBuildWorkflowGuide(params: {
  workflowType: WorkflowGuideType;
  sectionId?: string;
}): Promise<WorkflowGuideCard> {
  const secId = params.sectionId && params.sectionId !== 'all' ? params.sectionId : 'all';

  if (params.workflowType === 'hazard_rectify') {
    const hazards =
      secId === 'all'
        ? await db.select().from(safetyHazards).orderBy(asc(safetyHazards.sortOrder))
        : await db.select().from(safetyHazards).where(eq(safetyHazards.sectionId, secId));
    const pending = hazards.filter((h) => h.status !== '已销项').slice(0, 5);

    return {
      cardType: 'workflow_guide',
      workflowType: 'hazard_rectify',
      workflowTitle: '安全隐患整改闭环办理引导',
      summary: `当前共有 ${hazards.filter((h) => h.status !== '已销项').length} 条未销项安全隐患，按「核查派发 → 现场整改上传 → 监理复查销项」3 步完成闭环。`,
      steps: [
        { step: 1, title: '核对隐患台账与责任单位', desc: '进入「安全管理 → 隐患台账」，筛选「待派发/整改中/超期」单据并确认整改要求与截止时限。' },
        { step: 2, title: '提交整改前后对比与说明', desc: '由施工工区责任人上传整改后实景照片与措施说明，流转至「待复查」状态。' },
        { step: 3, title: '监理复查与自动销项', desc: '监理工程师进入「安全管理 → 整改复查」确认合格后点击销项，平台自动更新隐患闭环率。' },
      ],
      pendingItems: pending.map((h) => ({
        id: h.id,
        title: `${h.location} · ${h.description}`,
        sectionName: getSectionLabel(h.sectionId),
        status: h.overdue ? `${h.status}(超期)` : h.status,
        dueDate: h.dueDate,
      })),
      jumpHref: '/safety/ledger',
      jumpLabel: '立即前往隐患台账办理',
      canPushTodo: true,
      _evidence: makeEvidence({
        sources: ['safety_hazards'],
        recordCount: hazards.length,
      }),
    };
  }

  if (params.workflowType === 'progress_report') {
    const reports =
      secId === 'all'
        ? await db.select().from(progressReports)
        : await db.select().from(progressReports).where(eq(progressReports.sectionId, secId));

    return {
      cardType: 'workflow_guide',
      workflowType: 'progress_report',
      workflowTitle: '工程进度报表上传与核对引导',
      summary: `已检索 ${reports.length} 份进度归档报表。按以下 3 步完成本期工程量月报/旬报上传与汇总校准。`,
      steps: [
        { step: 1, title: '选择统计周期与合同工区', desc: '进入「进度管理 → 进度报表」，切换目标年月（如 2026年11月）与对应工区。' },
        { step: 2, title: '填写本期完成工程量与文号', desc: '点击「上传/补录报表」，核对路基、桥梁、路面分项数量与关联文号，确保与实物台账一致。' },
        { step: 3, title: '提交归档并联动总览看板', desc: '提交后自动归档至 PostgreSQL 进度报表库，并同步刷新进度趋势图与首页管理概览。' },
      ],
      pendingItems: reports.slice(0, 5).map((r) => ({
        id: r.id,
        title: `${r.reportName}（${r.docCode}）`,
        sectionName: r.sectionName,
        status: r.status,
        dueDate: r.dueDate,
      })),
      jumpHref: '/progress/report',
      jumpLabel: '前往进度报表上传页',
      canPushTodo: true,
      _evidence: makeEvidence({
        sources: ['progress_reports'],
        recordCount: reports.length,
      }),
    };
  }

  if (params.workflowType === 'material_report') {
    const reports =
      secId === 'all'
        ? await db.select().from(materialReports).orderBy(asc(materialReports.sortOrder))
        : await db.select().from(materialReports).where(eq(materialReports.sectionId, secId));
    const pending = reports.filter((r) => r.confirmStatus === '待确认');

    return {
      cardType: 'workflow_guide',
      workflowType: 'material_report',
      workflowTitle: '备料日报上传与确认引导',
      summary: `当前共有 ${pending.length} 份备料日报处于「待确认」状态，请按 3 步核对现场盘点与进场批次。`,
      steps: [
        { step: 1, title: '校验固定模板与截止时间', desc: '进入「全周期备料管理 → 报表管理」，使用「备料固定模板 V1.0」核对当期进场与盘存数量。' },
        { step: 2, title: '核查复检与隔离批次扣除', desc: '确保复检中与不合格隔离量未混入可用量，必要时联动「检验与现场关联」查看批次明细。' },
        { step: 3, title: '确认发布台账与看板公告', desc: '点击「确认报表」完成版本归档，同步消除备料台账待确认提醒。' },
      ],
      pendingItems: (pending.length ? pending : reports).slice(0, 5).map((r) => ({
        id: r.code,
        title: `${r.fileName}（${r.version}）`,
        sectionName: getSectionLabel(r.sectionId),
        status: r.confirmStatus,
        dueDate: r.reportDate,
      })),
      jumpHref: '/lifecycle/material-report',
      jumpLabel: '前往备料报表管理',
      canPushTodo: true,
      _evidence: makeEvidence({
        sources: ['material_reports'],
        recordCount: reports.length,
      }),
    };
  }

  // quality_review
  const issues =
    secId === 'all'
      ? await db.select().from(qualityIssues).orderBy(asc(qualityIssues.sortOrder))
      : await db.select().from(qualityIssues).where(eq(qualityIssues.sectionId, secId));
  const open = issues.filter((i) => !i.status.includes('闭环') && !i.status.includes('完成'));

  return {
    cardType: 'workflow_guide',
    workflowType: 'quality_review',
    workflowTitle: '质量预警整改与复检闭环引导',
    summary: `当前共有 ${open.length} 项未闭环质量预警，需完成「异常核因 → 工艺参数/材料整改 → 复检销项」3 步闭环。`,
    steps: [
      { step: 1, title: '定位质量预警源头台账', desc: '进入「质量管理 → 质量预警」，查看拌合站偏差、试验不合格或梁场异常记录。' },
      { step: 2, title: '上传整改措施与复检试验报告', desc: '补充原因说明与整改举措，确保关联试验室哈希报告或拌合校准记录齐全。' },
      { step: 3, title: '完成闭环销项与质量追溯归档', desc: '审核确认后状态变更为已闭环，并计入「质量追溯」全周期档案。' },
    ],
    pendingItems: (open.length ? open : issues).slice(0, 5).map((q) => ({
      id: q.id,
      title: `${q.issueType} · ${q.title}`,
      sectionName: q.section,
      status: q.status,
      dueDate: q.deadline,
    })),
    jumpHref: '/quality/issues',
    jumpLabel: '前往质量预警处理',
    canPushTodo: true,
    _evidence: makeEvidence({
      sources: ['quality_issues'],
      recordCount: issues.length,
    }),
  };
}

export async function runPushTodoTask(params: {
  title: string;
  sectionName: string;
  dueDate: string;
  category: 'nodes' | 'issues' | 'collab';
  statusTone?: 'warn' | 'info';
  session?: AuthSession;
}): Promise<TodoPushedCard> {
  const categoryTitleMap = {
    nodes: '本月关键节点',
    issues: '待协同问题',
    collab: '跨工区协同事项',
  } as const;
  const prefixMap = {
    nodes: '关键节点',
    issues: '待协同',
    collab: '协同事项',
  } as const;

  const [inserted] = await db
    .insert(focusItems)
    .values({
      category: params.category,
      categoryTitle: categoryTitleMap[params.category],
      summaryPrefix: prefixMap[params.category],
      unit: '项',
      icon: params.category === 'nodes' ? 'flag' : 'alert',
      title: params.title,
      sectionName: params.sectionName,
      dueDate: params.dueDate,
      status: 'AI推送待办',
      statusTone: params.statusTone ?? 'warn',
      sortOrder: 99,
    })
    .returning();

  await writeAuditLog({
    moduleId: 'ai',
    action: 'AI推送重点待办',
    target: `${params.sectionName} · ${params.title}`,
    detail: {
      todoId: inserted?.id,
      category: params.category,
      dueDate: params.dueDate,
    },
    session: params.session,
    swallowError: true,
  });

  return {
    cardType: 'todo_pushed',
    status: 'executed',
    todoId: inserted?.id,
    title: params.title,
    sectionName: params.sectionName,
    dueDate: params.dueDate,
    message: `已将待办「${params.title}」推送至平台「重点关注」台账（ID #${inserted?.id ?? 'new'}）并记录审计日志。`,
    jumpHref: '/home/overview',
    jumpLabel: '前往首页重点关注查看',
    _evidence: makeEvidence({
      sources: ['focus_items', 'audit_logs'],
      recordCount: 1,
    }),
  };
}
