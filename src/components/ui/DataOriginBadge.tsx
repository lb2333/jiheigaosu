'use client';

import {
  Activity,
  Clock,
  Cpu,
  Database,
  Link2,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from 'lucide-react';

export type DataOriginKind =
  | 'live'
  | 'external_jiaoxiao'
  | 'external_pingan'
  | 'conditional'
  | 'simulated'
  | 'unconnected'
  | 'reserved';

const META: Record<
  DataOriginKind,
  {
    label: string;
    toneClass: string;
    Icon: typeof Activity;
  }
> = {
  live: {
    label: '已接入实测',
    toneClass: 'origin-live',
    Icon: Activity,
  },
  external_jiaoxiao: {
    label: '专项系统(交校)同步',
    toneClass: 'origin-external',
    Icon: Link2,
  },
  external_pingan: {
    label: '外部平安工地关联·去重',
    toneClass: 'origin-external',
    Icon: ShieldAlert,
  },
  conditional: {
    label: '条件性接入·待接口',
    toneClass: 'origin-conditional',
    Icon: Clock,
  },
  simulated: {
    label: '模拟演示·区分实测',
    toneClass: 'origin-simulated',
    Icon: Sparkles,
  },
  unconnected: {
    label: '未接入 / 离线 / 缺测',
    toneClass: 'origin-unconnected',
    Icon: WifiOff,
  },
  reserved: {
    label: '运营预留框架·待与北龙对接',
    toneClass: 'origin-reserved',
    Icon: Cpu,
  },
};

export function DataOriginBadge({
  kind,
  label,
  detail,
  className = '',
}: {
  kind: DataOriginKind;
  label?: string;
  detail?: string;
  className?: string;
}) {
  const cfg = META[kind] ?? META.live;
  const Icon = cfg.Icon ?? Database;

  return (
    <span
      className={`data-origin-badge ${cfg.toneClass} ${className}`}
      title={detail || cfg.label}
    >
      <Icon size={12} className="shrink-0" />
      <span className="font-semibold">{label ?? cfg.label}</span>
      {detail ? <span className="data-origin-detail">· {detail}</span> : null}
    </span>
  );
}
