'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, CalendarClock, CloudRain, FileText, Plus, Radio, Route } from 'lucide-react';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { MonitorSubPage } from './MonitorSubPage';
import { WarningSubPage } from './WarningSubPage';

interface WeatherReportItem {
  id: string;
  reportDate: string;
  periodLabel: string;
  sectionScope: string;
  tempRangeC: string;
  rainfallMm: number;
  visibilityKm: number;
  windLevel: string;
  weatherSummary: string;
  trafficLinkTip: string;
  progressLinkTip: string;
  reporter: string;
  status: '已发布' | '过程跟踪中';
}

export function WeatherReportSubPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<'reports' | 'monitor' | 'warnings'>('monitor');
  const [reports, setReports] = useState<WeatherReportItem[]>([]);
  const [activeWarnCount, setActiveWarnCount] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const [periodLabel, setPeriodLabel] = useState('');
  const [sectionScope, setSectionScope] = useState('二工区 · K32+450');
  const [rainfallMm, setRainfallMm] = useState('12.0');
  const [weatherSummary, setWeatherSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'warnings') setViewMode('warnings');
    else if (tab === 'reports') setViewMode('reports');
  }, []);

  const loadReports = useCallback(async () => {
    const res = await fetch('/api/v1/m18/weather-reports');
    if (!res.ok) return;
    const json = (await res.json()) as {
      reports?: WeatherReportItem[];
      activeWarnings?: Array<unknown>;
    };
    setReports(json.reports ?? []);
    setActiveWarnCount(json.activeWarnings?.length ?? 0);
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  async function handleCreateReport(e: React.FormEvent) {
    e.preventDefault();
    if (!weatherSummary.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/m18/weather-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodLabel: periodLabel.trim() || undefined,
          sectionScope: sectionScope.trim(),
          rainfallMm: Number(rainfallMm || 0),
          weatherSummary: weatherSummary.trim(),
          trafficLinkTip: '已提示施工保通组留意导改区路面湿滑与能见度变化。',
          progressLinkTip: '已同步进度专席视降雨强度动态微调室外湿作业。',
        }),
      });
      if (res.ok) {
        setPeriodLabel('');
        setWeatherSummary('');
        setShowCreate(false);
        await loadReports();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full h-full flex flex-col min-h-0">
      <div className="px-4 pt-2 pb-1.5 flex flex-wrap items-center justify-between gap-2 bg-[#06183a]/85 border-b border-sky-400/20 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('monitor')}
            className={`px-3 py-1 rounded-lg text-xs border cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'monitor'
                ? 'border-cyan-300 bg-cyan-500/25 text-white font-bold'
                : 'border-sky-400/30 text-sky-200'
            }`}
          >
            <Radio size={13} />
            <span>沿线气象雨量实况（3D）</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('reports')}
            className={`px-3 py-1 rounded-lg text-xs border cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'reports'
                ? 'border-cyan-300 bg-cyan-500/25 text-white font-bold'
                : 'border-sky-400/30 text-sky-200'
            }`}
          >
            <FileText size={13} />
            <span>天气汇报与过程记录 ({reports.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('warnings')}
            className={`px-3 py-1 rounded-lg text-xs border cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'warnings'
                ? 'border-amber-300 bg-amber-500/25 text-white font-bold'
                : 'border-sky-400/30 text-sky-200'
            }`}
          >
            <Bell size={13} />
            <span>灾害天气预警 ({activeWarnCount} 生效中)</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DataOriginBadge
            kind="live"
            label="气象/雨量监测"
            detail="不利天气与保通/进度联动"
          />
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/traffic/patrol')}
          >
            <Route size={12} />
            <span>联动保通巡查</span>
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/progress/plan')}
          >
            <CalendarClock size={12} />
            <span>联动进度安排</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {viewMode === 'monitor' ? (
          <MonitorSubPage />
        ) : viewMode === 'warnings' ? (
          <WarningSubPage />
        ) : (
          <div className="w-full h-full p-4 pb-6 overflow-y-auto space-y-3 text-[#eef6ff]">
            <div className="flex items-center justify-between">
              <div className="text-xs text-sky-200">
                汇总沿线气象与雨量过程记录，不利天气自动提示关联施工保通巡查与节点进度调整。
              </div>
              <button
                type="button"
                className="dock-btn primary"
                onClick={() => setShowCreate((v) => !v)}
              >
                <Plus size={13} />
                <span>{showCreate ? '收起表单' : '登记天气汇报'}</span>
              </button>
            </div>

            {showCreate ? (
              <GlassPanel title="新增沿线天气过程汇报单">
                <form onSubmit={handleCreateReport} className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <input
                    value={periodLabel}
                    onChange={(e) => setPeriodLabel(e.target.value)}
                    placeholder="汇报标题（如：16:00 降雨过程跟踪）"
                    className="h-9 px-3 rounded-lg bg-[#06183a] border border-sky-400/40 text-white"
                  />
                  <input
                    value={sectionScope}
                    onChange={(e) => setSectionScope(e.target.value)}
                    placeholder="涉及工区及桩号"
                    className="h-9 px-3 rounded-lg bg-[#06183a] border border-sky-400/40 text-white"
                  />
                  <input
                    value={rainfallMm}
                    onChange={(e) => setRainfallMm(e.target.value)}
                    placeholder="降雨量 (mm)"
                    className="h-9 px-3 rounded-lg bg-[#06183a] border border-sky-400/40 text-white"
                  />
                  <textarea
                    rows={2}
                    value={weatherSummary}
                    onChange={(e) => setWeatherSummary(e.target.value)}
                    placeholder="填写气温、降雨、能见度、风力等天气过程实况与现场影响..."
                    className="md:col-span-3 p-2.5 rounded-lg bg-[#06183a] border border-sky-400/40 text-white"
                  />
                  <div className="md:col-span-3 flex justify-end">
                    <button type="submit" disabled={submitting} className="dock-btn primary">
                      {submitting ? '提交中...' : '发布天气汇报单'}
                    </button>
                  </div>
                </form>
              </GlassPanel>
            ) : null}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {reports.map((r) => (
                <GlassPanel
                  key={r.id}
                  title={`${r.reportDate} · ${r.periodLabel}`}
                  subtitle={r.sectionScope}
                  headerRight={
                    <StatusBadge
                      text={r.status}
                      tone={r.status === '过程跟踪中' ? 'warn' : 'ok'}
                    />
                  }
                >
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap gap-3 text-[11.5px] text-cyan-200 font-mono">
                      <span>气温：{r.tempRangeC}</span>
                      <span>降雨：{r.rainfallMm} mm</span>
                      <span>能见度：{r.visibilityKm} km</span>
                      <span>风力：{r.windLevel}</span>
                    </div>
                    <p className="text-sky-100 leading-relaxed">{r.weatherSummary}</p>
                    <div className="p-2.5 rounded-lg bg-[#071a3b]/80 border border-amber-400/25 space-y-1 text-[11.5px]">
                      <div className="flex items-start gap-1.5 text-amber-200">
                        <CloudRain size={13} className="mt-0.5 shrink-0" />
                        <span>保通联动：{r.trafficLinkTip}</span>
                      </div>
                      <div className="text-sky-200/90 pl-5">进度联动：{r.progressLinkTip}</div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-sky-300/75 pt-1">
                      <span>填报：{r.reporter}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="text-cyan-300 hover:underline cursor-pointer"
                          onClick={() => router.push('/traffic/patrol')}
                        >
                          去保通巡查 →
                        </button>
                        <button
                          type="button"
                          className="text-cyan-300 hover:underline cursor-pointer"
                          onClick={() => router.push('/progress/plan')}
                        >
                          查看进度节点 →
                        </button>
                      </div>
                    </div>
                  </div>
                </GlassPanel>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
