import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { asc } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { PRIVATE_CACHE_HEADERS } from '@/lib/api/auth-guard';
import { db } from '@/db';
import { qualityLabRecords, qualityMixingRecords } from '@/db/schema/domains/m03';

const SPECTRUM_BANDS = [4000, 3500, 3000, 2850, 2400, 1735, 1600, 1455, 1375, 1030, 810, 650];

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const sectionId = sp.get('sectionId')?.trim() || '';
  const resultFilter = sp.get('result')?.trim() || '';

  const [labRows, mixRows] = await Promise.all([
    db.select().from(qualityLabRecords).orderBy(asc(qualityLabRecords.sortOrder)),
    db.select().from(qualityMixingRecords).orderBy(asc(qualityMixingRecords.sortOrder)),
  ]);

  const asphaltSamples = [
    {
      id: 'FTIR-20261125-01',
      sectionId: 'sec2',
      sectionName: '二工区',
      station: '二工区沥青拌合站',
      batchCode: mixRows[0]?.mixCode || 'AC-20C-261125-01',
      grade: 'SBS(I-D) 改性沥青',
      sampledAt: '2026-11-25 09:42',
      similarityPct: 98.4,
      carbonylIdx: 0.018,
      sulfoxideIdx: 0.024,
      sbsRatioPct: 4.42,
      judge: '一致(合格)',
      analyzer: '傅里叶红外光谱仪 Nicolet iS20',
      spectrumCurve: [0.08, 0.11, 0.24, 0.78, 0.13, 0.09, 0.36, 0.64, 0.49, 0.28, 0.58, 0.21],
      baselineCurve: [0.08, 0.11, 0.25, 0.77, 0.13, 0.08, 0.35, 0.63, 0.48, 0.27, 0.59, 0.21],
      note: '966cm⁻¹/699cm⁻¹丁二烯及苯乙烯特征峰完整，与基线标准谱图高度吻合。',
    },
    {
      id: 'FTIR-20261125-02',
      sectionId: 'sec3',
      sectionName: '三工区',
      station: '三工区沥青拌合站',
      batchCode: 'SMA-13-261125-03',
      grade: 'SBS(I-D) 改性沥青',
      sampledAt: '2026-11-25 11:15',
      similarityPct: 97.6,
      carbonylIdx: 0.021,
      sulfoxideIdx: 0.029,
      sbsRatioPct: 4.35,
      judge: '一致(合格)',
      analyzer: '傅里叶红外光谱仪 Nicolet iS20',
      spectrumCurve: [0.09, 0.12, 0.23, 0.76, 0.14, 0.11, 0.37, 0.62, 0.47, 0.31, 0.56, 0.22],
      baselineCurve: [0.08, 0.11, 0.25, 0.77, 0.13, 0.08, 0.35, 0.63, 0.48, 0.27, 0.59, 0.21],
      note: 'SBS掺量稳定，羰基与亚砜基老化指数处于规范控制范围。',
    },
    {
      id: 'FTIR-20261125-03',
      sectionId: 'sec4',
      sectionName: '四工区',
      station: '四工区中心试验室',
      batchCode: 'AC-16-261125-02',
      grade: '90# 道路石油沥青',
      sampledAt: '2026-11-25 13:20',
      similarityPct: 86.2,
      carbonylIdx: 0.056,
      sulfoxideIdx: 0.071,
      sbsRatioPct: 0.0,
      judge: '特征峰漂移(预警)',
      analyzer: '便携式近红外沥青快检仪',
      spectrumCurve: [0.11, 0.15, 0.28, 0.71, 0.19, 0.44, 0.39, 0.55, 0.43, 0.52, 0.24, 0.29],
      baselineCurve: [0.08, 0.11, 0.25, 0.77, 0.13, 0.08, 0.35, 0.63, 0.48, 0.27, 0.59, 0.21],
      note: '1735cm⁻¹羰基峰与1030cm⁻¹亚砜峰抬升，疑似罐车高温储存轻度老化，已通知复检。',
    },
    {
      id: 'FTIR-20261124-04',
      sectionId: 'sec1',
      sectionName: '一工区',
      station: '一工区试验室',
      batchCode: 'AC-25-261124-08',
      grade: 'SBS(I-D) 改性沥青',
      sampledAt: '2026-11-24 16:08',
      similarityPct: 98.9,
      carbonylIdx: 0.015,
      sulfoxideIdx: 0.022,
      sbsRatioPct: 4.5,
      judge: '一致(合格)',
      analyzer: '傅里叶红外光谱仪 Nicolet iS20',
      spectrumCurve: [0.08, 0.10, 0.25, 0.78, 0.13, 0.08, 0.36, 0.63, 0.48, 0.26, 0.59, 0.20],
      baselineCurve: [0.08, 0.11, 0.25, 0.77, 0.13, 0.08, 0.35, 0.63, 0.48, 0.27, 0.59, 0.21],
      note: `与试验室台账 ${labRows[0]?.id || 'LAB-01'} 留样封存指纹谱库比对完全匹配。`,
    },
  ];

  const items = asphaltSamples.filter((item) => {
    if (sectionId && sectionId !== 'all' && item.sectionId !== sectionId) return false;
    if (resultFilter && resultFilter !== '全部' && !item.judge.includes(resultFilter)) return false;
    return true;
  });

  return NextResponse.json(
    {
      wavenumbers: SPECTRUM_BANDS,
      kpis: {
        totalSamples: asphaltSamples.length,
        avgSimilarityPct: 95.3,
        passCount: asphaltSamples.filter((i) => i.judge.includes('合格')).length,
        driftAlertCount: asphaltSamples.filter((i) => i.judge.includes('预警')).length,
      },
      items,
    },
    { headers: PRIVATE_CACHE_HEADERS }
  );
}
