'use client';

import { useEffect } from 'react';
import { getGlobalCesiumEngine } from '@/lib/cesium/engine';
import { usePlatformStore } from '@/lib/store/platform-store';
import { MeasureModule } from '@/modules/m08_measure/MeasureModule';
import './m02.css';
import { BimSimSubpage } from './components/BimSimSubpage';
import { OverviewSubpage } from './components/OverviewSubpage';
import { PlanSubpage } from './components/PlanSubpage';
import { ReportSubpage } from './components/ReportSubpage';
import { SiteMediaSubpage } from './components/SiteMediaSubpage';

const MEASURE_MAP: Record<string, string> = {
  'measure-overview': 'overview',
  'measure-sections': 'sectionStats',
  'measure-compare': 'physicalCompare',
  'measure-records': 'rawRecords',
};

export function ProgressModule({ subPageId }: { subPageId: string }) {
  const isBim = subPageId === 'bim' || subPageId === 'bim_a' || subPageId === 'bim_b';
  const delegatedMeasureSub = MEASURE_MAP[subPageId];

  useEffect(() => {
    if (delegatedMeasureSub) return;
    usePlatformStore.getState().setCesiumMode(isBim ? 'interactive' : 'opaque');
    if (!isBim) {
      getGlobalCesiumEngine().clearModuleEntities('progress');
    }
  }, [isBim, delegatedMeasureSub]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('m02-hide-top-sections');
      getGlobalCesiumEngine().clearModuleEntities('progress');
    };
  }, []);

  // 防双层嵌套铁律：委托至原计量模块时直接返回组件本身，不再包第二层 #moduleStageHost
  if (delegatedMeasureSub) {
    return <MeasureModule subPageId={delegatedMeasureSub} />;
  }

  return (
    <section
      id="moduleStageHost"
      className={`module-stage-host active ${isBim ? '' : 'mode-opaque'}`}
    >
      {subPageId === 'report' ? (
        <ReportSubpage />
      ) : subPageId === 'plan' ? (
        <PlanSubpage />
      ) : subPageId === 'site-media' ? (
        <SiteMediaSubpage />
      ) : isBim ? (
        <BimSimSubpage isSchemeB={subPageId === 'bim_b'} />
      ) : (
        <OverviewSubpage />
      )}
    </section>
  );
}
