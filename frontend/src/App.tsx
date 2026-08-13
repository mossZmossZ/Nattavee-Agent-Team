import { BrowserRouter } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/auth";
import { LoginPage } from "@/pages/LoginPage";
import { AppShell } from "@/components/app/AppShell";

function Gate() {
  const { status } = useAuth();

  if (status === "checking") {
    return <div className="login-gate" aria-busy="true" />;
  }
  if (status === "anon") {
    return <LoginPage />;
  }
  return <AppShell />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  );
}
