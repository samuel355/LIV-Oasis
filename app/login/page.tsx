import LoginForm from "./login-form";
import LivLogo from "@/app/components/liv-logo";

export default function LoginPage() {
  return (
    <main className="login-shell">
      <section className="login-brand">
        <LivLogo />
        <span className="eyebrow">Living Health Services</span>
        <h1>Care documentation, made clear.</h1>
        <p>
          A secure workspace for resident care, staff coordination, and house
          operations.
        </p>
      </section>
      <section className="login-card">
        <span className="eyebrow">Team access</span>
        <h2>Sign in to LIV Oasis</h2>
        <p className="login-muted">
          Use your organization account to continue.
        </p>
        <LoginForm />
      </section>
    </main>
  );
}
