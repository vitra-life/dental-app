import { useState } from 'react';
import { useActiveClinic, usePermissions } from './session';
import { useDoctors } from './doctors';

/** Assign newly created records to a doctor for whom this action is granted. */
export function useDoctorField(code: string) {
  const clinic = useActiveClinic();
  const { scopes, canFor } = usePermissions();
  const [selection, setSelection] = useState('');
  const directory = useDoctors();
  const names = new Map(
    clinic?.workspaces.flatMap((w) =>
      w.doctor_membership_id ? [[w.doctor_membership_id, w.doctor_name] as const] : [],
    ),
  );
  for (const doctor of directory.data ?? []) names.set(doctor.membership_id, doctor.full_name);
  const ids = scopes[code] === null ? [...names.keys()] : (scopes[code] ?? []);
  const id = ids.includes(selection) ? selection : ids.length === 1 ? ids[0] : '';
  const field = (
    <label className="label-field">
      پزشک مسئول
      <select className="input-field" value={id} onChange={(e) => setSelection(e.target.value)}>
        <option value="">تعیین نشده</option>
        {ids.map((d) => (
          <option key={d} value={d}>
            {names.get(d) || d}
          </option>
        ))}
      </select>
    </label>
  );
  return { id: id || null, valid: canFor(code, id), field };
}
