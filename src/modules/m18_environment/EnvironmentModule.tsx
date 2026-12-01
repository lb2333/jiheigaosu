'use client';

import React, { useEffect } from 'react';
import { usePlatformStore } from '@/lib/store/platform-store';
import { MonitorSubPage } from './components/MonitorSubPage';
import { WarningSubPage } from './components/WarningSubPage';
import { InspectionSubPage } from './components/InspectionSubPage';
import './m18.css';

export function EnvironmentModule({ subPageId }: { subPageId: string }) {
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const isMonitor = subPageId !== 'warning' && subPageId !== 'inspection';

  useEffect(() => {
    setCesiumMode(isMonitor ? 'interactive' : 'opaque');
  }, [isMonitor, setCesiumMode]);

  return (
    <section
      id="moduleStageHost"
      className={`module-stage-host active ${isMonitor ? 'mode-interactive' : 'mode-opaque'}`}
    >
      {subPageId === 'warning' ? (
        <WarningSubPage />
      ) : subPageId === 'inspection' ? (
        <InspectionSubPage />
      ) : (
        <MonitorSubPage />
      )}
    </section>
  );
}
