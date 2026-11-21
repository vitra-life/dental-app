import { Skeleton } from '@/components/ui/skeleton';
import { LoadError } from '@/components/ui/load-error';
import { useMe, useSession } from '@/data/session';
import { ChangePasswordPage } from './change-password-page';
import { WorkspacePickerPage } from './workspace-picker-page';
import { LoginPage } from './login-page';

import { useLayoutEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { importLegacyRows, resolvePlanDoctors, selectClinic } from '@/lib/store';
import type { Appointment, Patient } from '@/lib/types';
import { keys } from '@/data/keys';
import type { Me } from '@/data/session';

function ClinicStore({ me, children }: { me: Me; children: React.ReactNode }) {
  const cache = useQueryClient();
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    selectClinic({
      clinicId: me.active_clinic_id!,
      scopes: me.permission_scopes ?? {},
      hasPatient: (id) =>
        !!(
          cache.getQueryData<Patient>(keys.patient(id)) ??
          cache.getQueryData<Patient[]>(keys.patients)?.find((p) => p.id === id)
        ),
      patientDoctors: (id) =>
        (
          cache.getQueryData<Patient>(keys.patient(id)) ??
          cache.getQueryData<Patient[]>(keys.patients)?.find((p) => p.id === id)
        )?.doctor_membership_ids ?? [],
      appointmentName: (id) =>
        cache
          .getQueriesData<Appointment[]>({ queryKey: keys.appointments })
          .flatMap(([, rows]) => rows ?? [])
          .find((a) => a.id === id)?.doctor?.full_name ?? null,
      appointmentDoctor: (id) =>
        cache
          .getQueriesData<Appointment[]>({ queryKey: keys.appointments })
          .flatMap(([, rows]) => rows ?? [])
          .find((a) => a.id === id)?.doctor_membership_id ?? null,
    });
    importLegacyRows();
    resolvePlanDoctors();
    setReady(true);
    return cache.getQueryCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        event.action.type === 'success' &&
        ['clients', 'appointments'].includes(String(event.query.queryKey[0]))
      ) {
        importLegacyRows();
        resolvePlanDoctors();
      }
    });
  }, [cache, me]);
  return ready ? children : null;
}
/**
 * Shows the app only to a signed-in user with a permanent password and an
 * active workspace; otherwise the screen that gets them there.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const signedIn = useSession();
  const me = useMe();

  if (!signedIn) return <LoginPage />;
  if (me.isPending) {
    return (
      <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4">
        <Skeleton className="h-40 w-full max-w-sm" />
      </div>
    );
  }
  if (me.error || !me.data) return <LoadError error={me.error} onRetry={() => me.refetch()} />;
  if (me.data.user.must_change_password) return <ChangePasswordPage />;
  if (!me.data.active_clinic_id) return <WorkspacePickerPage me={me.data} />;
  return (
    <ClinicStore
      key={me.data.user.id + me.data.active_clinic_id + JSON.stringify(me.data.permission_scopes)}
      me={me.data}
    >
      {children}
    </ClinicStore>
  );
}
