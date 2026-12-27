"use client";

import { useState } from "react";
import { ArrowRight, Lock, Mail, Server, User } from "lucide-react";
import { apiFetch, setStoredToken, type AuthUser } from "@/lib/api";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import { AppFooter } from "./app-footer";
import { BrandLogo } from "./badges";

interface AuthViewProps {
  needsSetup: boolean;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthView({ needsSetup, onAuthenticated }: AuthViewProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [projectName, setProjectName] = useState("Primary Website");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await apiFetch<{ token: string; user: AuthUser }>(
          "/v1/auth/setup",
          {
            method: "POST",
            body: JSON.stringify({ name, email, password, projectName }),
          }
        );
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiFetch<{ token: string; user: AuthUser }>(
          "/v1/auth/login",
          {
            method: "POST",
            body: JSON.stringify({ email, password }),
          }
        );
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.authFailed);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md border border-zinc-200 bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8">
        <div className="mb-8 flex items-start justify-between gap-3 border-b border-zinc-100 pb-6">
          <div className="min-w-0">
            <BrandLogo variant="slogan" className="h-10 w-auto max-w-[230px]" />
            <p className="mt-2 text-xs text-zinc-500">
              {needsSetup ? t.auth.setupSubtitle : t.auth.loginSubtitle}
            </p>
          </div>
          <LanguageSwitcher />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-600">
                  {t.auth.adminName}
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.auth.adminNamePlaceholder}
                    className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-600">
                  {t.auth.initialProject}
                </label>
                <div className="relative">
                  <Server
                    className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={t.auth.initialProjectPlaceholder}
                    className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-600">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400"
                strokeWidth={1.75}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-600">
              {t.auth.password}
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400"
                strokeWidth={1.75}
              />
              <input
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  needsSetup
                    ? t.auth.passwordSetupPlaceholder
                    : t.auth.passwordLoginPlaceholder
                }
                className="w-full rounded border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded border border-zinc-900 bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-50"
          >
            {submitting
              ? t.common.processing
              : needsSetup
                ? t.auth.initButton
                : t.auth.signInButton}
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </form>

        <div className="mt-6 border-t border-zinc-100 pt-4 text-center text-[11px] text-zinc-400">
          {t.auth.footer}
        </div>
        </div>
      </div>
      <AppFooter />
    </div>
  );
}
