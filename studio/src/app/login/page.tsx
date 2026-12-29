"use client";

import { FormEvent, useState } from "react";
import { LockKeyhole, ArrowRight, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось войти");
      window.location.assign("/");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Ошибка входа");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-screen">
      <div className="login-grid" aria-hidden="true" />
      <section className="login-card">
        <div className="login-mark"><span>H</span></div>
        <div className="eyebrow">MOTION.BY.HUZEKU / PRIVATE INSTANCE</div>
        <h1>AI Studio<span className="muted">.</span></h1>
        <p className="muted login-copy">Пять агентов. Один рабочий контекст. Независимая проверка.</p>
        <form onSubmit={submit} className="login-form">
          <label>Email<input autoComplete="username" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label>Пароль<input autoComplete="current-password" type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="button button-primary full-width" disabled={busy}>{busy ? "Проверка…" : "Войти"} <ArrowRight size={16} /></button>
        </form>
        <div className="login-security"><ShieldCheck size={14} /> <span>Серверная авторизация · HttpOnly session</span></div>
        <div className="login-footer"><LockKeyhole size={13} /> Доступ только для владельца экземпляра</div>
      </section>
    </main>
  );
}
