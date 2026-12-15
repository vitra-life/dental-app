import type { ReactNode } from "react";
import { ShieldOff } from "lucide-react";
import { Navigate, Route, Routes, useNavigate } from "react-router";
import { Layout } from "@/components/layout";
import { EmptyState } from "@/components/ui/empty-state";
import { ToastContainer } from "@/components/ui/toast";
import { usePermissions } from "@/data/session";
import { AuthGate } from "@/features/auth/auth-gate";
import { AIAssistant } from "@/features/ai-assistant/ai-assistant-page";
import { Appointments } from "@/features/appointments/appointments-page";
import { Billing } from "@/features/billing/billing-page";
import { Dashboard } from "@/features/dashboard/dashboard-page";
import { PatientRecord, Patients } from "@/features/patients/patients-page";
import { Reports } from "@/features/reports/reports-page";
import { Settings } from "@/features/settings/settings-page";
import { SMSPanel } from "@/features/sms/sms-panel-page";
import { canOpen } from "@/lib/permissions";
import { authPaths, pagePath, patientPath } from "@/lib/routes";
import type { PageKey } from "@/lib/types";

function FirstAllowedPage() {
  const { can } = usePermissions();
  const page = PAGE_ORDER.find((candidate) => canOpen(can, candidate));
  return page ? <Navigate to={pagePath(page)} replace /> : (
    <EmptyState
      icon={ShieldOff}
      title="دسترسی ندارید"
      description="نقش شما در این کلینیک به هیچ صفحه‌ای دسترسی ندارد. با مدیر کلینیک تماس بگیرید."
    />
  );
}

/** Only enabled screens can be opened or selected as the default. */
const PAGE_ORDER = [
  "dashboard", "appointments", "patients", "billing", "reports", "sms", "ai", "settings",
] as const satisfies readonly PageKey[];

function RequirePage({ page, children }: { page: PageKey; children: ReactNode }) {
  const { can } = usePermissions();
  return canOpen(can, page) ? children : <FirstAllowedPage />;
}

function App() {
  const navigate = useNavigate();
  const openPage = (page: PageKey) => navigate(pagePath(page));
  const openPatient = (id: string) => navigate(patientPath(id));

  const pages = {
    dashboard: <Dashboard onNavigate={openPage} onOpenPatient={openPatient} />,
    appointments: <Appointments onOpenPatient={openPatient} />,
    patients: <Patients />,
    billing: <Billing onOpenPatient={openPatient} />,
    reports: <Reports />,
    sms: <SMSPanel />,
    ai: <AIAssistant onNavigate={openPage} />,
    settings: <Settings />,
  } satisfies Record<(typeof PAGE_ORDER)[number], ReactNode>;

  return (
    <>
      <Routes>
        <Route element={<AuthGate />}>
          {Object.values(authPaths).map((path) => <Route key={path} path={path} />)}
          <Route element={<Layout />}>
            <Route index element={<FirstAllowedPage />} />
            {PAGE_ORDER.map((page) => (
              <Route
                key={page}
                path={pagePath(page)}
                element={<RequirePage page={page}>{pages[page]}</RequirePage>}
              />
            ))}
            <Route path="/patients/:patientId" element={<RequirePage page="patients"><PatientRecord /></RequirePage>} />
            <Route path="*" element={<FirstAllowedPage />} />
          </Route>
        </Route>
      </Routes>
      <ToastContainer />
    </>
  );
}

export default App;
