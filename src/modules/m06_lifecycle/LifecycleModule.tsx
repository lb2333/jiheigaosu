'use client';

import { MachineModule } from '@/modules/m06_machine/MachineModule';
import { MaterialModule } from '@/modules/m07_material/MaterialModule';
import { StaffModule } from '@/modules/m05_staff/StaffModule';

/**
 * 06 全周期管理（聚合 人员2 + 机械2 + 备料4 共 8 页）
 * 严格遵循防双层嵌套铁律：直接返回原领域模块组件，不重复包裹 #moduleStageHost。
 */
export function LifecycleModule({ subPageId }: { subPageId: string }) {
  if (subPageId === 'org' || subPageId === 'attendance') {
    return <StaffModule subPageId={subPageId} />;
  }

  if (subPageId === 'equipment' || subPageId === 'key-archive') {
    return (
      <MachineModule
        subPageId={subPageId === 'key-archive' ? 'keyArchive' : 'equipment'}
      />
    );
  }

  const materialMap: Record<string, string> = {
    'material-overview': 'overview',
    'material-report': 'report',
    'material-yard': 'yard',
    'material-inspect': 'inspect',
  };

  return <MaterialModule subPageId={materialMap[subPageId] ?? 'overview'} />;
}
