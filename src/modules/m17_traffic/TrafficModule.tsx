'use client';

import { useEffect, useState } from 'react';
import { usePlatformStore } from '@/lib/store/platform-store';
import { FeedbackSubPage } from './components/FeedbackSubPage';
import { LosSubPage } from './components/LosSubPage';
import { MonitorSubPage } from './components/MonitorSubPage';
import { PatrolSubPage } from './components/PatrolSubPage';
import { SchemeSubPage } from './components/SchemeSubPage';
import { SpeedSubPage } from './components/SpeedSubPage';
import './m17.css';

export function TrafficModule({ subPageId }: { subPageId: string }) {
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
