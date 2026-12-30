import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { AppIcon } from "../../components/common/AppIcon";
import { Icon } from "../../components/common/Icon";
import { Banner, Button, Field, Input, Label } from "../../styles/ui";
import { BackLink, LoginCard, LoginHead, LoginShell, PasswordWrap } from "./LoginStyles";

export const Login = () => {
  const { isAdmin, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Return to the admin page that sent the user here, if any.
  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (isAdmin) return <Navigate to={from} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign in.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <LoginShell>
      <LoginCard>
        <LoginHead>
          <div>
            <AppIcon size={26} />
          </div>
          <h1>Admin Login</h1>
          <p>Sign in to manage the library.</p>
        </LoginHead>

        <form onSubmit={onSubmit} noValidate>
          {error && (
            <Banner $tone="danger" role="alert">
              <Icon name="alert" />
              <span>{error}</span>
            </Banner>
          )}
          <Field>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              $invalid={!!error}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
              }}
            />
          </Field>
          <Field>
            <Label htmlFor="login-password">Password</Label>
            <PasswordWrap>
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                $invalid={!!error}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((s) => !s)}
              >
                <Icon name={showPassword ? "eyeOff" : "eye"} size={17} />
              </button>
            </PasswordWrap>
          </Field>
          <Button type="submit" disabled={busy || !email || !password}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <BackLink to="/">
          <Icon name="chevronLeft" size={15} />
          Back to all books
        </BackLink>
      </LoginCard>
    </LoginShell>
  );
};
