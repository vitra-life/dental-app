import { Building2, ChevronLeft } from 'lucide-react';
import { useLogout, useSwitchClinic, type Me } from '@/data/session';
import { errorMessage } from '@/lib/api/errors';
import { AuthCard } from './auth-card';

export function WorkspacePickerPage({ me }: { me: Me }) {
  const switchClinic = useSwitchClinic();
  const logout = useLogout();
  const logoutButton = (
    <button onClick={() => logout.mutate()} className="btn-secondary w-full py-2.5 mt-2">
      خروج
    </button>
  );

  if (me.clinics.length === 0) {
    return (
      <AuthCard
        title="جایگاهی ندارید"
        subtitle="هنوز در هیچ کلینیکی جایگاه فعالی برای شما تعریف نشده است. با مدیر کلینیک تماس بگیرید."
      >
        {logoutButton}
      </AuthCard>
    );
  }

  return (
    <AuthCard title="انتخاب کلینیک" subtitle={`${me.user.full_name}، در کدام کلینیک کار می‌کنید؟`}>
      <div className="space-y-2">
        {me.clinics.map((c) => (
          <Choice
            key={c.clinic_id}
            icon={<Building2 size={18} className="text-primary-600 shrink-0" />}
            title={c.clinic_name}
            subtitle={c.workspaces.map((w) => w.label).join('، ')}
            disabled={switchClinic.isPending}
            onClick={() => switchClinic.mutate(c.clinic_id)}
          />
        ))}
        {switchClinic.error && <p role="alert">{errorMessage(switchClinic.error)}</p>}
        {logoutButton}
      </div>
    </AuthCard>
  );
}

interface ChoiceProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  disabled?: boolean;
  onClick: () => void;
}

function Choice({ icon, title, subtitle, disabled, onClick }: ChoiceProps) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="w-full flex items-center gap-3 p-3 rounded-xl border border-surface-200 hover:border-primary-300 hover:bg-primary-50 text-right transition-colors"
    >
      {icon}
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-surface-800 truncate">{title}</span>
        {subtitle && <span className="block text-xs text-surface-500 truncate">{subtitle}</span>}
      </span>
      <ChevronLeft size={16} className="text-surface-400 shrink-0" />
    </button>
  );
}
