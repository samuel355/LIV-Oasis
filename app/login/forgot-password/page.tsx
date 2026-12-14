import ForgotPasswordForm from "../forgot-password-form";
import LivLogo from "@/app/components/liv-logo";

export default function ForgotPasswordPage() {
  return (
    <main className="login-shell">
      <section className="login-brand">
        <LivLogo />
        <span className="eyebrow">Account recovery</span>
        <h1>Reset your password securely.</h1>
        <p>
          We will email a one-time verification code before allowing a new
          password.
        </p>
      </section>
      <section className="login-card">
        <span className="eyebrow">Forgot password</span>
        <h2>Recover your account</h2>
        <p className="login-muted">
          Enter the email address linked to your LIV Oasis account.
        </p>
        <ForgotPasswordForm />
      </section>
    </main>
  );
}
