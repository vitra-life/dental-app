import { formatDate } from '@/lib/date';
import type { Patient } from '@/lib/types';

export function PatientInfoTab({ patient }: { patient: Patient }) {
  const rows = [
    { label: 'تاریخ تولد', value: patient.birth_date ? formatDate(patient.birth_date) : null },
    { label: 'کد ملی', value: patient.national_id },
    { label: 'تلفن', value: patient.phone },
    { label: 'ایمیل', value: patient.email },
    { label: 'آدرس', value: patient.address },
    { label: 'گروه خونی', value: patient.blood_type },
    { label: 'تاریخ ثبت', value: formatDate(patient.created_at) },
  ];

  return (
    <div className="card p-5">
      <h2 className="text-sm font-semibold text-surface-700 mb-3">اطلاعات پایه</h2>
      <dl className="space-y-2.5">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-3 text-sm">
            <dt className="text-surface-400 w-28 shrink-0">{row.label}</dt>
            <dd className="text-surface-700 font-medium min-w-0 break-words">{row.value || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
