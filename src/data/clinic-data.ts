import { usePermissions } from './session';
import { useAppointments } from './appointments';
import { usePatients } from './patients';
import { useServices } from './services';

/**
 * Patients, the shared window of appointments, and services together, for
 * screens that summarise all three (dashboard, reports, assistant).
 * `data` is undefined until all three have loaded.
 */
export function useClinicData(summary: string) {
  const { can, canFor, shares } = usePermissions();
  const patients = usePatients(can('client.view'));
  const appointments = useAppointments(undefined, can('appointment.view'));
  const services = useServices(can('service.view'));
  const queries = [patients, appointments, services].filter((q) => q.isEnabled);
  const ready = queries.every((q) => q.isSuccess);
  const visibleAppointments = (appointments.data ?? []).filter(
    (a) => canFor(summary, a.doctor_membership_id) && canFor('appointment.view', a.doctor_membership_id),
  );
  const lastVisits = new Map<string, string>();
  for (const a of visibleAppointments)
    if (a.status === 'completed' && a.appointment_date > (lastVisits.get(a.patient_id) ?? ''))
      lastVisits.set(a.patient_id, a.appointment_date);
  return {
    data: ready
      ? {
          patients: (patients.data ?? [])
            .filter((p) => shares([summary, 'client.view'], p.doctor_membership_ids ?? []))
            .map((p) => ({ ...p, last_visit: lastVisits.get(p.id) ?? null })),
          appointments: visibleAppointments,
          canValue: (doctor: string | null) => canFor('invoice.view', doctor) && canFor('service.view', doctor),
          services: can('service.view') ? (services.data ?? []) : [],
        }
      : undefined,
    error: queries.find((q) => q.error)?.error ?? null,
    refetch: () => Promise.all(queries.map((q) => q.refetch())),
  };
}
