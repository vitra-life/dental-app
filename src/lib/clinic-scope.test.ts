import { describe, expect, it } from 'vitest';
import * as db from './store';
import type { PermissionScopes } from './doctor-access';
import { loadReportStats } from '@/features/reports/report-stats';

const scopes: PermissionScopes = {
  'client.view': ['A', 'C'],
  'treatment_plan.view': ['A'],
  'treatment_plan.update': ['A'],
  'treatment_plan.delete': ['A'],
  'invoice.view': ['A', 'B'],
  'lab_order.view': ['A', 'C'],
  'report.view': ['A', 'C'],
};
function enter(clinicId: string, permissions: PermissionScopes) {
  db.selectClinic({
    clinicId,
    scopes: permissions,
    patientDoctors: (id) => (id === 'shared' ? ['A', 'B', 'C'] : []),
    appointmentDoctor: (id) => (id === 'visit-C' ? 'C' : null),
  });
}

describe('clinic browser data', () => {
  it('shares the complete treatment sequence, protects restricted steps and intersects report inputs', () => {
    const clinic = 'multi-doctor-fixtures';
    enter(
      clinic,
      Object.fromEntries(
        [...Object.keys(scopes), 'invoice.create', 'lab_order.create', 'treatment_plan.create'].map((code) => [
          code,
          null,
        ]),
      ),
    );
    db.resetStore();
    const plan = db.insert('treatment_plans', { patient_id: 'shared' });
    for (const doctor of ['A', 'B', 'C']) {
      db.insert('treatment_plan_items', { plan_id: plan.id, patient_id: 'shared', doctor_membership_id: doctor });
      db.insert('invoices', { patient_id: 'shared', doctor_membership_id: doctor, paid_amount: 10 });
      db.insert('lab_orders', { patient_id: 'shared', doctor_membership_id: doctor });
    }
    enter(clinic, scopes);
    const steps = db.list('treatment_plan_items', (s) => s.plan_id === plan.id);
    expect(steps.map((s) => s.doctor_membership_id)).toEqual(['A', 'B', 'C']);
    expect(db.update('treatment_plan_items', steps[2].id, { status: 'completed' })).toBeNull();
    db.remove('treatment_plans', plan.id);
    expect(db.get('treatment_plans', plan.id)).toBeTruthy();
    expect(db.list('lab_orders').map((r) => r.doctor_membership_id)).toEqual(['A', 'C']);
    expect(db.list('invoices').map((r) => r.doctor_membership_id)).toEqual(['A', 'B']);
    expect(loadReportStats({ patients: [], appointments: [], services: [] }).totalRevenue).toBe(10);
    enter(clinic, { ...scopes, 'client.view': ['C'] });
    expect(db.get('treatment_plans', plan.id)).toBeNull();
    enter('another-clinic', scopes);
    expect(db.list('invoices')).toEqual([]);
    expect(db.get('treatment_plans', plan.id)).toBeNull();
  });
  it('imports only identified legacy records, inherits invoice ownership, and retains the archive', () => {
    const clinicId = 'legacy-clinic';
    const archive = JSON.stringify({
      invoices: [
        { id: 'known-invoice', patient_id: 'known', appointment_id: 'known-visit' },
        { id: 'unknown-invoice', patient_id: 'unknown' },
      ],
      invoice_items: [{ id: 'line', invoice_id: 'known-invoice' }],
    });
    localStorage.setItem('dentaclinic:data:v2', archive);
    db.selectClinic({
      clinicId,
      scopes: { 'invoice.view': ['A'] },
      hasPatient: (id) => id === 'known',
      patientDoctors: () => [],
      appointmentDoctor: (id) => (id === 'known-visit' ? 'A' : null),
    });
    db.importLegacyRows();
    expect(db.list('invoices').map((i) => i.id)).toEqual(['known-invoice']);
    expect(db.list('invoice_items').map((i) => i.id)).toEqual(['line']);
    db.importLegacyRows();
    expect(db.list('invoices')).toHaveLength(1);
    expect(localStorage.getItem('dentaclinic:data:v2')).toBe(archive);
    db.selectClinic({
      clinicId: 'unrelated',
      scopes: { 'invoice.view': null },
      hasPatient: () => false,
      patientDoctors: () => [],
      appointmentDoctor: () => null,
    });
    db.importLegacyRows();
    expect(db.get('invoices', 'known-invoice')).toBeNull();
    expect(db.get('invoices', 'unknown-invoice')).toBeNull();
  });
});
