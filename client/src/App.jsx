import { Routes, Route, Navigate } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { LandingPage } from "@/pages/LandingPage";
import { Login } from "@/pages/Login";
import { Register } from "@/pages/Register";
import { Dashboard } from "@/pages/Dashboard";
import { Transactions } from "@/pages/Transactions";
import { Customers } from "@/pages/Customers";
import { CustomerDetail } from "@/pages/CustomerDetail";
import { Recoveries } from "@/pages/Recoveries";
import { RecoveryDetail } from "@/pages/RecoveryDetail";
import { AiDecisions } from "@/pages/AiDecisions";
import { Experiments } from "@/pages/Experiments";
import { ExperimentDetail } from "@/pages/ExperimentDetail";
import { AuditLogs } from "@/pages/AuditLogs";
import { Settings } from "@/pages/Settings";
import { RiskCases } from "@/pages/RiskCases";
import { Investigations } from "@/pages/Investigations";
import { RecoveryBatches } from "@/pages/RecoveryBatches";
import { AiAssistant } from "@/pages/AiAssistant";

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Protected App Shell */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetail />} />
        <Route path="/recoveries" element={<Recoveries />} />
        <Route path="/recoveries/:id" element={<RecoveryDetail />} />
        <Route path="/ai-decisions" element={<AiDecisions />} />
        <Route path="/experiments" element={<Experiments />} />
        <Route path="/experiments/:id" element={<ExperimentDetail />} />
        <Route path="/audit" element={<AuditLogs />} />
        <Route path="/settings" element={<Settings />} />

        {/* Existing legacy views kept accessible */}
        <Route path="/risk-cases" element={<RiskCases />} />
        <Route path="/investigations" element={<Investigations />} />
        <Route path="/investigations/:id" element={<Investigations />} />
        <Route path="/recovery" element={<RecoveryBatches />} />
        <Route path="/ai-assistant" element={<AiAssistant />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
