import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useLogin } from '@/data/session';
import { ApiError, errorMessage, errorReason } from '@/lib/api/errors';
import { AuthCard } from './auth-card';

function loginErrorMessage(error: unknown): string {
  if (errorReason(error) === 'locked') return 'به دلیل چند تلاش ناموفق، ورود تا ۱۵ دقیقه ممکن نیست';
  if (error instanceof ApiError && error.status === 401) return 'شماره موبایل یا رمز عبور نادرست است';
  if (error instanceof ApiError && error.status === 400) return 'شماره موبایل را به شکل ۰۹۱۲۱۲۳۴۵۶۷ وارد کنید';
  return errorMessage(error);
}

export function LoginPage() {
  const login = useLogin();
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  return (
    <AuthCard title="ورود" subtitle="با شماره موبایل و رمز عبور وارد شوید">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (mobile && password) login.mutate({ mobile: mobile.trim(), password });
        }}
      >
        <div>
          <label className="label-field" htmlFor="login-mobile">شماره موبایل</label>
          <input
            id="login-mobile"
            className="input-field"
            type="tel"
            maxLength={11}
            autoComplete="username"
            placeholder="۰۹۱۲۱۲۳۴۵۶۷"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
          />
        </div>
        <div>
          <label className="label-field" htmlFor="login-password">رمز عبور</label>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="input-field pe-12"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              aria-controls="login-password"
              aria-label={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
              className="absolute inset-y-0 end-1 my-1 grid w-9 place-items-center rounded-lg text-surface-500 hover:bg-surface-100 focus-visible:outline-2 focus-visible:outline-primary-500"
              onClick={() => setShowPassword(visible => !visible)}
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {login.error && <p role="alert" className="text-sm text-error-600">{loginErrorMessage(login.error)}</p>}
        <button type="submit" disabled={login.isPending || !mobile || !password} className="btn-primary w-full py-2.5">
          {login.isPending ? 'در حال ورود...' : 'ورود'}
        </button>
      </form>
    </AuthCard>
  );
}
