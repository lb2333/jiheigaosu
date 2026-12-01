import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { asc } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { db } from '@/db';
import {
  qualityBeamRecords,
  qualityLabRecords,
  qualityMixingRecords,
  qualityPavementRecords,
} from '@/db/schema/domains/m03';

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId')?.trim() || '';
  const q = sp.get('q')?.trim().toLowerCase() || '';

  const [mixRows, beamRows, pavRows, labRows] = await Promise.all([
    db.select().from(qualityMixingRecords).orderBy(asc(qualityMixingRecords.sortOrder)),
    db.select().from(qualityBeamRecords).orderBy(asc(qualityBeamRecords.sortOrder)),
    db.select().from(qualityPavementRecords).orderBy(asc(qualityPavementRecords.sortOrder)),
    db.select().from(qualityLabRecords).orderBy(asc(qualityLabRecords.sortOrder)),
  ]);

  const records = [
    ...mixRows.slice(0, 4).map((m, idx) => ({
      traceCode: `ZS-MIX-${String(idx + 1).padStart(3, '0')}`,
      sectionId: m.sectionId,
      sectionName: m.section,
      partName: `${m.station} · ${m.mixCode}`,
      stake: `批次 ${m.id}`,
      category: '拌合生产批次',
      status: m.judge === '正常' ? '全链可溯' : '预警待核验',
      updatedAt: m.producedAt,
      chain: [
        { stage: '原材进场', actor: '物资/试验室', summary: `水泥/骨料自检合格 · ${labRows[idx]?.hash || 'HASH-98A2'}`, time: '07:20' },
        { stage: '拌合配比', actor: m.station, summary: `拌合 ${m.volume} t / 温控 ${m.temp} / 偏差 ${m.deviation}`, time: m.producedAt },
        { stage: '质检核验', actor: '质检工程师', summary: m.judge === '正常' ? '级配油石比双控合格' : m.alertTitle, time: '14:15' },
      ],
    })),
    ...beamRows.slice(0, 3).map((b, idx) => ({
      traceCode: `ZS-BEAM-${String(idx + 1).padStart(3, '0')}`,
      sectionId: b.sectionId,
      sectionName: b.yard,
      partName: `${b.beamType} · ${b.pedestal}`,
      stake: b.id,
      category: '预制梁全周期',
      status: b.statusState === '正常' ? '全链可溯' : '工序闭环中',
      updatedAt: b.castDate,
      chain: [
        { stage: '钢筋胎架', actor: b.yard, summary: `模板尺寸与保护层报验完成`, time: `${b.castDate} 08:30` },
        { stage: '智能养生/张拉', actor: '智慧梁场系统', summary: `蒸养 ${b.temp}/${b.humidity} · 伸长率 ${b.elongation}`, time: b.curing },
        { stage: '压浆与检验', actor: '监理旁站', summary: `压浆压力 ${b.groutPressure} · ${b.inspect}`, time: b.grout },
      ],
    })),
    ...pavRows.slice(0, 3).map((p, idx) => ({
      traceCode: `ZS-PAV-${String(idx + 1).padStart(3, '0')}`,
      sectionId: p.sectionId,
      sectionName: p.section,
      partName: `${p.layer} (${p.dir})`,
      stake: p.stake,
      category: '路面摊铺碾压',
      status: p.verified ? '全链可溯' : '待核验',
      updatedAt: p.recordedAt,
      chain: [
        { stage: '混合料出厂', actor: `${p.section}拌合站`, summary: `到场摊铺温度 ${p.temp}℃`, time: p.recordedAt },
        { stage: '无人压实', actor: '3D摊铺压实模块', summary: `碾压 ${p.passes} 遍 · 压实度 ${p.compaction}%`, time: p.recordedAt },
        { stage: '芯样复核', actor: '中心试验室', summary: `实测厚度 ${p.thickness}cm (设计 ${p.designThick}cm)`, time: '16:10' },
      ],
    })),
  ];

  const filtered = records.filter((item) => {
    if (sectionId && sectionId !== 'all' && item.sectionId !== sectionId) return false;
    if (q) {
      const hay = `${item.traceCode} ${item.partName} ${item.stake} ${item.sectionName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json(
    {
      kpis: {
        totalChains: records.length,
        verifiedChains: records.filter((r) => r.status === '全链可溯').length,
        qrBindRate: '99.4%',
        avgVerifyHours: '1.8 h',
      },
      records: filtered,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
