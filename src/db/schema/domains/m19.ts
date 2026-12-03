import { pgTable, text, integer, jsonb, timestamp, index } from 'drizzle-orm/pg-core';

export type OpsModuleKey = 'maintenance' | 'electromechanical';

/**
 * 13 运营预留模块接口契约元数据表
 * 严禁建造或写入任何虚构的养护病害、养护作业或机电故障报修业务数据。
 */
export const opsReservedContracts = pgTable(
  'ops_reserved_contracts',
  {
    id: text('id').primaryKey(), // OPS-MNT-01, OPS-MECH-01
    moduleKey: text('module_key').$type<OpsModuleKey>().notNull(),
    slotTitle: text('slot_title').notNull(),
    slotDesc: text('slot_desc').notNull(),
    inheritedSources: jsonb('inherited_sources').$type<string[]>().notNull().default([]),
    endpointPath: text('endpoint_path').notNull(),
    partnerStatus: text('partner_status')
      .notNull()
      .default('框架预留 · 待与北龙对接运营需求'),
    sortOrder: integer('sort_order').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('m19_ops_mod_sort_idx').on(t.moduleKey, t.sortOrder)]
);
