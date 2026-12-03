'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { usePlatformStore } from '@/lib/store/platform-store';
import { FeedbackSubPage } from './components/FeedbackSubPage';
import { LosSubPage } from './components/LosSubPage';
import { MonitorSubPage } from './components/MonitorSubPage';
import { PatrolSubPage } from './components/PatrolSubPage';
import { SchemeSubPage } from './components/SchemeSubPage';
import { SpeedSubPage } from './components/SpeedSubPage';
import './m17.css';

export function TrafficModule({ subPageId }: { subPageId: string }) {
  const router = useRouter();
  const activeSectionId = usePlatformStore((s) => s.activeSectionId);
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const showToast = usePlatformStore((s) => s.showToast);

  const [localSectionId, setLocalSectionId] = useState<string>(activeSectionId || 'sec2');

  useEffect(() => {
    setCesiumMode('opaque');
  }, [subPageId, setCesiumMode]);

  useEffect(() => {
    if (activeSectionId) {
      setLocalSectionId(activeSectionId);
    }
  }, [activeSectionId]);

  return (
    <section id="moduleStageHost" className="module-stage-host active mode-opaque">
      <div className="px-4 pt-2.5 pb-1 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-sky-200/85">
          <strong className="text-cyan-300">09 施工保通与交通组织</strong>
          <span className="ml-2">引用智慧提速 LOS 研判 · 经信息发布模块下发诱导 · 标明断面采集位置/时间及缺测状态</span>
        </span>
        <div className="flex items-center gap-2">
          <DataOriginBadge kind="live" label="实测断面 + 缺测如实标注" />
          <button
            type="button"
            className="dock-btn"
            onClick={() => router.push('/publish/receipts')}
          >
            核对发布回执
          </button>
        </div>
      </div>
      {subPageId === 'monitor' ? (
        <MonitorSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      ) : subPageId === 'los' ? (
        <LosSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      ) : subPageId === 'speed' ? (
        <SpeedSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      ) : subPageId === 'patrol' ? (
        <PatrolSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      ) : subPageId === 'feedback' ? (
        <FeedbackSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      ) : (
        <SchemeSubPage
          sectionId={localSectionId}
          onSectionChange={setLocalSectionId}
          showToast={showToast}
        />
      )}
    </section>
  );
}
