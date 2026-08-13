import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HumButton } from "@/components/app/HumButton";
import { useAuth } from "@/lib/auth";

export function LoginPage() {
  const { login, error } = useAuth();
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;
    setSubmitting(true);
    try {
      await login(token.trim());
    } catch {
      // error state surfaced via useAuth().error
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-gate">
      <div className="login-gate__brand">
        <span className="login-gate__mark" aria-hidden="true" />
        <span className="login-gate__brand-name">Agent Terminal</span>
      </div>
      <form className="login-gate__card" onSubmit={handleSubmit}>
        <p className="eyebrow">Sign in</p>
        <h1>Let's get you in.</h1>
        <p className="login-gate__lede">
          Enter the access token your backend's <code>.env</code> knows about.
        </p>

        <div className="login-gate__field">
          <Label htmlFor="token">Access token</Label>
          <Input
            id="token"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••••"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
            autoFocus
          />
          <div className="login-gate__helper" role={error ? "alert" : undefined}>
            {error ? (
              <span id="login-error" className="login-gate__error">
                {error}
              </span>
            ) : null}
          </div>
        </div>

        <HumButton
          type="submit"
          size="lg"
          className="login-gate__submit"
          loading={submitting}
          disabled={!token.trim()}
        >
          Connect →
        </HumButton>

        <p className="login-gate__hint">
          Can't get in? The token lives in <code>backend/.env</code>.
        </p>
      </form>
    </div>
  );
}
