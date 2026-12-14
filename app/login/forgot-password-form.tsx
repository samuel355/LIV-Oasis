"use client";

import { FormEvent, useState } from "react";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<"request" | "verify" | "reset">("request");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const endpoint =
        step === "request"
          ? "/api/auth/forgot-password"
          : step === "verify"
            ? "/api/auth/verify-reset-code"
            : "/api/auth/reset-password";
      const body =
        step === "request"
          ? { email }
          : step === "verify"
            ? { email, code }
            : { email, resetToken, newPassword };
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
        resetToken?: string;
      };
      if (!response.ok) throw new Error(result.error ?? "Unable to continue");
      if (step === "request") {
        setStep("verify");
        setMessage(
          result.message ?? "Check your email for a verification code.",
        );
      } else if (step === "verify") {
        setResetToken(result.resetToken ?? "");
        setStep("reset");
        setMessage("Code verified. Choose a new password.");
      } else {
        window.location.assign("/login?reset=success");
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to continue",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit}>
      {step === "request" && (
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
      )}
      {step === "verify" && (
        <>
          <label>
            Email address
            <input type="email" value={email} readOnly />
          </label>
          <label>
            Verification code
            <input
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
            />
          </label>
        </>
      )}
      {step === "reset" && (
        <>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </label>
          <p className="login-muted">Use at least 10 characters.</p>
        </>
      )}
      {message && (
        <div className="form-success" role="status">
          {message}
        </div>
      )}
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      <button className="primary-button login-submit" disabled={loading}>
        {loading
          ? "Please wait..."
          : step === "request"
            ? "Send code"
            : step === "verify"
              ? "Verify code"
              : "Set new password"}
      </button>
      <a className="text-button" href="/login">
        ← Back to sign in
      </a>
    </form>
  );
}
