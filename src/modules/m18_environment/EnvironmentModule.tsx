'use client';

import React, { useEffect } from 'react';
import { usePlatformStore } from '@/lib/store/platform-store';
import { BlacksoilModule } from '@/modules/m14_blacksoil/BlacksoilModule';
import { InspectionSubPage } from './components/InspectionSubPage';
import { WarningSubPage } from './components/WarningSubPage';
import { WeatherReportSubPage } from './components/WeatherReportSubPage';
import './m18.css';

const BLACKSOIL_SUBS = new Set(['overview', 'parcels', 'inspection']);

export function EnvironmentModule({ subPageId }: { subPageId: string }) {
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const isBlacksoil = BLACKSOIL_SUBS.has(subPageId);
  const isWeather = !isBlacksoil && subPageId !== 'warning' && subPageId !== 'env-inspection';

  useEffect(() => {
    if (isBlacksoil) return;
    setCesiumMode(isWeather ? 'interactive' : 'opaque');
  }, [isBlacksoil, isWeather, setCesiumMode]);

  // 防双层嵌套铁律：保护总览/地块与影像/核查整改 直接委托给 BlacksoilModule
  if (isBlacksoil) {
    return <BlacksoilModule subPageId={subPageId} />;
  }

  return (
    <section
      id="moduleStageHost"
      className={`module-stage-host active ${isWeather ? 'mode-interactive' : 'mode-opaque'}`}
    >
      {subPageId === 'warning' ? (
        <WarningSubPage />
      ) : subPageId === 'env-inspection' ? (
        <InspectionSubPage />
      ) : (
        <WeatherReportSubPage />
      )}
    </section>
  );
}
