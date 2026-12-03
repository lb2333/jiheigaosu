'use client';

import { useEffect, useState } from 'react';
import { DataOriginBadge } from '@/components/ui/DataOriginBadge';
import { usePlatformStore } from '@/lib/store/platform-store';
import { ElectromechanicalReservePage } from './components/ElectromechanicalReservePage';
import { MaintenanceReservePage } from './components/MaintenanceReservePage';

export interface ReserveContractDTO {
  id: string;
  moduleKey: 'maintenance' | 'electromechanical';
  slotTitle: string;
  slotDesc: string;
  inheritedSources: string[];
  endpointPath: string;
  partnerStatus: string;
}

export interface ReserveBlueprintResponse {
  operationalDataStatus: 'reserved_empty';
  disclaimer: string;
  inheritedFoundation: {
    routeLengthKm: number;
    sectionsCount: number;
    bridgesAndInterchanges: {
      mainBridges: number;
      interchanges: number;
      poiNodes: number;
    };
    inspectionMediaAndReports: {
      uavMediaAssets: number;
      uavReports: number;
    };
    roadsideFacilities: {
      cameras: number;
      vmsBoards: number;
      envStations: number;
    };
  };
  maintenanceContracts: ReserveContractDTO[];
  electromechanicalContracts: ReserveContractDTO[];
}

export function OperationsModule({ subPageId }: { subPageId: string }) {
  const setCesiumMode = usePlatformStore((s) => s.setCesiumMode);
  const [data, setData] = useState<ReserveBlueprintResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setCesiumMode('opaque');
  }, [setCesiumMode, subPageId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/v1/m19/reserve-blueprint');
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as ReserveBlueprintResponse;
        if (!cancelled) setData(json);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const isElectromechanical = subPageId === 'electromechanical';

  return (
    <section id="moduleStageHost" className="module-stage-host active mode-opaque">
      <div className="w-full h-full p-4 pb-8 overflow-y-auto flex flex-col gap-3 text-[#eef6ff]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl border border-cyan-400/35 bg-gradient-to-r from-[#08224e]/95 to-[#061838]/90">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-white text-sm">
                13 运营预留模块 · {isElectromechanical ? '机电运维' : '养护管理'}
              </span>
              <DataOriginBadge
                kind="reserved"
                label="建管运一体预留框架 · 零虚构业务数据"
                detail="待与北龙建养对接需求后填充"
              />
            </div>
            <p className="text-xs text-sky-200/85 mt-1">
              {data?.disclaimer ||
                '现阶段仅保留模块入口、建设期可继承数据底座与标准接口契约，不填充虚构养护或机电运维数据。'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-200">
            <span className="px-2.5 py-1 rounded-md border border-emerald-400/40 bg-emerald-500/15">
              建设期底座已就绪
            </span>
            <span>→</span>
            <span className="px-2.5 py-1 rounded-md border border-cyan-400/40 bg-cyan-500/15">
              北龙运营接口待调研
            </span>
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-sky-200/75 py-12 text-center">
            正在加载建管运继承底座统计...
          </div>
        ) : isElectromechanical ? (
          <ElectromechanicalReservePage data={data} />
        ) : (
          <MaintenanceReservePage data={data} />
        )}
      </div>
    </section>
  );
}
