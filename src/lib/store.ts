import { allowsDoctor, sharesDoctor, type PermissionScopes } from './doctor-access';
import { createSeedData } from '@/constants/seed';
import { todayISO as today } from '@/lib/date';
import type { Database, TableName, Tables } from '@/lib/types';

/**
 * Local data store for the tables that have no API yet; patients,
 * appointments and services come from Dental-Api (`src/data/`). Starts from
 * the sample data in `src/constants/seed/` and persists every change to
 * localStorage, so edits survive a reload.
 * All reads return copies; mutate only through the write functions below.
 */

// v2: patients, appointments and services moved to the API.
let storageKey = 'dentaclinic:data:v2';

export type Insert<T extends TableName> = Partial<Omit<Tables[T], 'id'>>;
export type Patch<T extends TableName> = Partial<Omit<Tables[T], 'id' | 'created_at'>>;

const now = () => new Date().toISOString();

// Column defaults, applied on insert for fields the caller leaves out.
const defaults: { [K in TableName]: () => Partial<Tables[K]> } = {
  clinic_settings: () => ({ name: 'کلینیک دندانپزشکی', address: null, phone: null, email: null, logo_url: null, working_hours: null, tax_rate: 0, currency: 'تومان' }),
  staff: () => ({ role: 'dentist', phone: null, email: null, color: '#3b82f6', active: true }),
  treatments: () => ({ appointment_id: null, staff_id: null, service_id: null, tooth_number: null, description: null, status: 'completed', cost: 0, treatment_date: today(), notes: null }),
  dental_records: () => ({ status: 'healthy', treatment_type: null, treatment_date: null, notes: null }),
  invoices: () => ({ appointment_id: null, treatment_plan_id: null, invoice_number: null, subtotal: 0, tax_amount: 0, discount: 0, total: 0, paid_amount: 0, balance: 0, status: 'unpaid', payment_type: 'full', installment_count: 0, notes: null }),
  invoice_items: () => ({ service_id: null, quantity: 1, unit_price: 0, total: 0 }),
  payments: () => ({ payment_method: 'cash', payment_date: today(), reference_number: null, notes: null }),
  installments: () => ({ paid: false, paid_date: null, payment_id: null }),
  rvg_images: () => ({ image_type: 'rvg', tooth_number: null, description: null, device_info: null }),
  labs: () => ({ contact_person: null, phone: null, email: null, address: null, balance: 0, active: true }),
  lab_services: () => ({ price: 0, description: null }),
  lab_orders: () => ({ staff_id: null, tooth_numbers: null, description: null, price: 0, status: 'pending', order_date: today(), due_date: null, delivered_date: null, notes: null }),
  lab_payments: () => ({ lab_order_id: null, payment_method: 'cash', payment_date: today(), reference_number: null, notes: null }),
  treatment_plans: () => ({ title: 'طرح درمان', total_estimated_cost: 0, status: 'active', start_date: today(), target_end_date: null, notes: null }),
  treatment_plan_items: () => ({ service_id: null, tooth_number: null, description: null, estimated_cost: 0, actual_cost: 0, status: 'planned', appointment_id: null, installment_id: null, due_date: null, completed_date: null, sort_order: 0, notes: null }),
  treatment_plan_templates: () => ({ description: null, items: [], active: true }),
  sms_packages: () => ({ package_name: 'بسته پیامک', total_credits: 0, used_credits: 0, remaining_credits: 0, purchase_date: today(), expiry_date: null, price: 0, status: 'active' }),
  sms_campaigns: () => ({ target_filter: null, total_recipients: 0, sent_count: 0, failed_count: 0, pending_count: 0, status: 'draft', scheduled_at: null, sent_at: null }),
  sms_messages: () => ({ campaign_id: null, patient_id: null, status: 'pending', sent_at: null, error_message: null }),
};

// Foreign keys: what happens to child rows when a parent row is removed.
const foreignKeys: { table: TableName; column: string; parent: TableName; onDelete: 'cascade' | 'set null' }[] = [
  { table: 'treatments', column: 'staff_id', parent: 'staff', onDelete: 'set null' },
  { table: 'invoices', column: 'treatment_plan_id', parent: 'treatment_plans', onDelete: 'set null' },
  { table: 'invoice_items', column: 'invoice_id', parent: 'invoices', onDelete: 'cascade' },
  { table: 'payments', column: 'invoice_id', parent: 'invoices', onDelete: 'cascade' },
  { table: 'installments', column: 'invoice_id', parent: 'invoices', onDelete: 'cascade' },
  { table: 'installments', column: 'payment_id', parent: 'payments', onDelete: 'set null' },
  { table: 'lab_services', column: 'lab_id', parent: 'labs', onDelete: 'cascade' },
  { table: 'lab_orders', column: 'lab_id', parent: 'labs', onDelete: 'cascade' },
  { table: 'lab_orders', column: 'staff_id', parent: 'staff', onDelete: 'set null' },
  { table: 'lab_payments', column: 'lab_id', parent: 'labs', onDelete: 'cascade' },
  { table: 'lab_payments', column: 'lab_order_id', parent: 'lab_orders', onDelete: 'set null' },
  { table: 'treatment_plan_items', column: 'plan_id', parent: 'treatment_plans', onDelete: 'cascade' },
  { table: 'treatment_plan_items', column: 'installment_id', parent: 'installments', onDelete: 'set null' },
  { table: 'sms_messages', column: 'campaign_id', parent: 'sms_campaigns', onDelete: 'cascade' },
];

function clinicSeed(clinicId?: string): Database {
  const seed = createSeedData();
  if (clinicId) {
    for (const table of Object.keys(seed) as TableName[]) {
      for (const row of seed[table]) {
        row.clinic_id = clinicId;
        if ('staff_id' in row && row.staff_id) row.doctor_membership_id = row.staff_id;
      }
    }
  }
  return seed;
}

function loadData(clinicId?: string): Database {
  const seed = clinicSeed(clinicId);
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return seed;
    const saved = JSON.parse(raw) as Partial<Database>;
    // Tables missing from an older save fall back to the seed.
    return { ...seed, ...saved };
  } catch {
    return seed;
  }
}

let data: Database = loadData();

interface ClinicStoreContext {
  clinicId: string;
  scopes: PermissionScopes;
  hasPatient?: (id: string) => boolean;
  patientDoctors: (id: string) => readonly string[];
  appointmentName?: (id: string) => string | null;
  appointmentDoctor: (id: string) => string | null;
}

let context: ClinicStoreContext | undefined;

export function selectClinic(next: ClinicStoreContext) {
  const key = 'dentaclinic:data:v3:' + next.clinicId;
  if (storageKey !== key) {
    storageKey = key;
    data = loadData(next.clinicId);
  }
  context = next;
}

const reads: Partial<Record<TableName, string>> = {
  sms_campaigns: 'sms_campaign.view',
  sms_messages: 'sms_campaign.view',
  treatments: 'treatment.view',
  dental_records: 'dental_chart.view',
  rvg_images: 'xray.view',
  invoices: 'invoice.view',
  invoice_items: 'invoice.view',
  payments: 'invoice.view',
  installments: 'invoice.view',
  lab_orders: 'lab_order.view',
  lab_payments: 'lab_order.view',
  treatment_plans: 'treatment_plan.view',
  treatment_plan_items: 'treatment_plan.view',
};

type OwnedRow = {
  doctor_membership_id?: string | null;
  patient_id?: string | null;
  appointment_id?: string | null;
  invoice_id?: string;
  lab_order_id?: string | null;
  staff_id?: string | null;
  id?: string;
};

export function doctorOf(row: OwnedRow): string | null {
  if (row.invoice_id) {
    const parent = data.invoices.find((i) => i.id === row.invoice_id);
    return parent ? doctorOf(parent) : null;
  }
  if (row.lab_order_id) {
    const parent = data.lab_orders.find((i) => i.id === row.lab_order_id);
    return parent ? doctorOf(parent) : null;
  }
  return (
    row.doctor_membership_id ??
    (row.appointment_id && context?.appointmentDoctor(row.appointment_id)) ??
    row.staff_id ??
    null
  );
}

const writeCodes: Partial<Record<TableName, [string, string, string]>> = {
  sms_campaigns: ['sms_campaign.create', 'sms_campaign.update', 'sms_campaign.delete'],
  sms_messages: ['sms_campaign.create', 'sms_campaign.update', 'sms_campaign.delete'],
  invoices: ['invoice.create', 'invoice.update', 'invoice.update'],
  invoice_items: ['invoice.create', 'invoice.update', 'invoice.update'],
  installments: ['invoice.create', 'invoice.update', 'invoice.update'],
  payments: ['payment.create', 'payment.create', 'payment.create'],
  lab_orders: ['lab_order.create', 'lab_order.update', 'lab_order.update'],
  lab_payments: ['lab_payment.create', 'lab_payment.create', 'lab_payment.create'],
  treatments: ['treatment.create', 'treatment.create', 'treatment.create'],
  dental_records: ['dental_chart.update', 'dental_chart.update', 'dental_chart.update'],
  rvg_images: ['xray.upload', 'xray.upload', 'xray.delete'],
  treatment_plans: ['treatment_plan.create', 'treatment_plan.update', 'treatment_plan.delete'],
  treatment_plan_items: ['treatment_plan.update', 'treatment_plan.update', 'treatment_plan.update'],
};

function mayWrite(table: TableName, row: OwnedRow, op: 0 | 1 | 2, action?: string): boolean {
  const code = action ?? writeCodes[table]?.[op];
  if (!context || !code) return true;
  if (table === 'treatment_plans') {
    if (!sharesDoctor(context.scopes, [code, 'client.view'], context.patientDoctors(row.patient_id ?? '')))
      return false;
    return (
      op !== 2 ||
      data.treatment_plan_items
        .filter((i) => i.plan_id === row.id)
        .every((i) => allowsDoctor(context!.scopes, code, doctorOf(i)))
    );
  }
  if (table === 'treatment_plan_items' && !doctorOf(row)) {
    return sharesDoctor(context.scopes, [code, 'client.view'], context.patientDoctors(row.patient_id ?? ''));
  }
  return allowsDoctor(context.scopes, code, doctorOf(row));
}

function visible(table: TableName, row: OwnedRow, summary?: string): boolean {
  const code = reads[table];
  if (!context || !code) return true;
  const codes = summary ? [code, summary] : [code];
  if (
    summary &&
    table === 'treatment_plan_items' &&
    !codes.every((c) => allowsDoctor(context!.scopes, c, doctorOf(row)))
  )
    return false;
  if (table === 'treatment_plans' || table === 'treatment_plan_items') {
    return sharesDoctor(context.scopes, [...codes, 'client.view'], context.patientDoctors(row.patient_id ?? ''));
  }
  return codes.every((c) => allowsDoctor(context!.scopes, c, doctorOf(row)));
}

/** Preserve attribution when a legacy step's linked appointment becomes available. */
export function resolvePlanDoctors() {
  if (!context) return;
  let changed = false;
  for (const step of data.treatment_plan_items) {
    if (!step.appointment_id || (step.doctor_membership_id && step.doctor_name)) continue;
    const id = context.appointmentDoctor(step.appointment_id);
    if (!id || (step.doctor_membership_id && step.doctor_membership_id !== id)) continue;
    const name = context.appointmentName?.(step.appointment_id);
    if (step.doctor_membership_id === id && !name) continue;
    step.doctor_membership_id = id;
    step.doctor_name = name ?? null;
    changed = true;
  }
  if (changed) persist();
}

/** Import only rows traceable to this clinic. Keep the original v2 archive intact. */
export function importLegacyRows() {
  if (!context) return;
  try {
    const raw = localStorage.getItem('dentaclinic:data:v2');
    if (!raw) return;
    const legacy = JSON.parse(raw) as Partial<Database>;
    const marker = storageKey + ':imported';
    const imported = new Set<string>(JSON.parse(localStorage.getItem(marker) ?? '[]'));
    const initial = imported.size;
    for (const table of Object.keys(data) as TableName[]) {
      for (const row of legacy[table] ?? []) {
        const key = table + ':' + row.id;
        if (imported.has(key)) continue;
        const local = row.clinic_id
          ? row.clinic_id === context.clinicId
          : ('patient_id' in row && row.patient_id && context.hasPatient?.(row.patient_id)) ||
            ('appointment_id' in row && row.appointment_id && context.appointmentDoctor(row.appointment_id)) ||
            ('invoice_id' in row && imported.has('invoices:' + row.invoice_id)) ||
            ('lab_order_id' in row && imported.has('lab_orders:' + row.lab_order_id));
        if (!local) continue;
        const target: Tables[TableName][] = data[table];
        const existing = target.findIndex((r) => r.id === row.id);
        const migrated = { ...row, clinic_id: context.clinicId, doctor_membership_id: doctorOf(row) };
        if (existing < 0) target.push(migrated);
        else target[existing] = migrated;
        imported.add(key);
      }
    }
    if (imported.size !== initial) {
      localStorage.setItem(storageKey, JSON.stringify(data));
      localStorage.setItem(marker, JSON.stringify([...imported]));
    }
  } catch {
    /* Malformed or unavailable legacy data stays in the archive. */
  }
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Storage unavailable (private mode, quota): keep working in memory.
  }
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function rows<T extends TableName>(table: T): Tables[T][] {
  return data[table] as Tables[T][];
}

const copy = <V>(value: V): V => structuredClone(value);

// ── Reads ───────────────────────────────────────────────────────────────

export function list<T extends TableName>(table: T, where?: (row: Tables[T]) => boolean, summary?: string): Tables[T][] {
  const all = rows(table).filter(row => visible(table,row,summary));
  const result = copy(where ? all.filter(where) : all);
  if (context && reads[table]) for (const row of result) row.doctor_membership_id ??= doctorOf(row);
  return result;
}

export function get<T extends TableName>(table: T, id: string): Tables[T] | null {
  const row = rows(table).find((r) => r.id === id && visible(table,r));
  return row ? copy(row) : null;
}

export function first<T extends TableName>(table: T, where?: (row: Tables[T]) => boolean): Tables[T] | null {
  const row = list(table,where)[0];
  return row ? copy(row) : null;
}

// ── Writes ──────────────────────────────────────────────────────────────

export function insertMany<T extends TableName>(table: T, values: Insert<T>[], action?: string): Tables[T][] {
  const created = values.map((v) => ({ ...defaults[table](), created_at: now(), ...(context && {clinic_id:context.clinicId}), ...v, id: newId() }) as Tables[T]);
  if (created.some(row => !mayWrite(table,row,0,action))) throw new Error("دسترسی ثبت برای این پزشک ندارید");
  data = { ...data, [table]: [...rows(table), ...created] };
  persist();
  return copy(created);
}

export function insert<T extends TableName>(table: T, values: Insert<T>): Tables[T] {
  return insertMany(table, [values])[0];
}

export function updateWhere<T extends TableName>(table: T, where: (row: Tables[T]) => boolean, patch: Patch<T>, action?: string): Tables[T][] {
  const updated: Tables[T][] = [];
  data = {
    ...data,
    [table]: rows(table).map((r) => {
      if (!where(r) || !mayWrite(table,r,1,action) || !mayWrite(table,{...r,...patch},1,action)) return r;
      const next = { ...r, ...patch };
      updated.push(next);
      return next;
    }),
  };
  persist();
  return copy(updated);
}

export function update<T extends TableName>(table: T, id: string, patch: Patch<T>, action?: string): Tables[T] | null {
  return updateWhere(table, (r) => r.id === id, patch, action)[0] ?? null;
}

function deleteRows(table: TableName, ids: Set<string>) {
  if (ids.size === 0) return;
  data = { ...data, [table]: (data[table] as { id: string }[]).filter((r) => !ids.has(r.id)) };
  for (const fk of foreignKeys) {
    if (fk.parent !== table) continue;
    const children = data[fk.table] as unknown as Record<string, unknown>[];
    if (fk.onDelete === 'cascade') {
      const childIds = new Set(children.filter((c) => ids.has(c[fk.column] as string)).map((c) => c.id as string));
      deleteRows(fk.table, childIds);
    } else {
      data = {
        ...data,
        [fk.table]: children.map((c) => (ids.has(c[fk.column] as string) ? { ...c, [fk.column]: null } : c)),
      };
    }
  }
}

/** Removes matching rows, applying the cascade / set-null rules of their foreign keys. */
export function removeWhere<T extends TableName>(table: T, where: (row: Tables[T]) => boolean) {
  deleteRows(table, new Set(list(table).filter(row => where(row) && mayWrite(table,row,2)).map((r) => r.id)));
  persist();
}

export function remove<T extends TableName>(table: T, id: string) {
  removeWhere(table, (r) => r.id === id);
}

/** Discards every local change and restores the sample data. */
export function resetStore() {
  data = clinicSeed(context?.clinicId);
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // ignore
  }
}

// ── Query helpers ───────────────────────────────────────────────────────

/** Sorts a copy of `items` by one field; strings compare in Persian collation, nulls go last. */
export function orderBy<R>(items: R[], key: keyof R, { ascending = true } = {}): R[] {
  const dir = ascending ? 1 : -1;
  return [...items].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x == null) return y == null ? 0 : 1;
    if (y == null) return -1;
    if (typeof x === 'string' && typeof y === 'string') return x.localeCompare(y, 'fa') * dir;
    return (x < y ? -1 : x > y ? 1 : 0) * dir;
  });
}

/**
 * Attaches the row of `parents` referenced by `foreignKey` under `as`. For
 * parents that are not in the store, such as patients and services from the API.
 */
export function joinOne<R, K extends string, P extends { id: string }>(
  items: R[],
  as: K,
  parents: readonly P[],
  foreignKey: keyof R,
): (R & { [Q in K]?: P })[] {
  const byId = new Map(parents.map((p) => [p.id, p]));
  return items.map((item) => ({ ...item, [as]: byId.get(item[foreignKey] as unknown as string) }) as R & { [Q in K]?: P });
}

/** Attaches the parent row referenced by `foreignKey` (e.g. `patient_id`) under `as`. */
export function withOne<R, K extends string, T extends TableName>(
  items: R[],
  as: K,
  table: T,
  foreignKey: keyof R,
): (R & { [P in K]?: Tables[T] })[] {
  const byId = new Map(list(table).map((r) => [r.id, r]));
  return items.map((item) => {
    const parent = byId.get(item[foreignKey] as unknown as string);
    return { ...item, [as]: parent ? copy(parent) : undefined } as R & { [P in K]?: Tables[T] };
  });
}

/** Attaches the child rows of `table` whose `foreignKey` points at each item's id under `as`. */
export function withMany<R extends { id: string }, K extends string, T extends TableName>(
  items: R[],
  as: K,
  table: T,
  foreignKey: keyof Tables[T],
  summary?: string,
): (R & { [P in K]: Tables[T][] })[] {
  const children = list(table,undefined,summary);
  return items.map((item) => ({
    ...item,
    [as]: copy(children.filter((c) => (c[foreignKey] as unknown) === item.id)),
  }) as R & { [P in K]: Tables[T][] });
}
