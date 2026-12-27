"use client";

import { useEffect, useState } from "react";
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  type AuthUser,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { AuthView } from "@/components/auth-view";
import { AppFooter } from "@/components/app-footer";
import { BrandLogo } from "@/components/badges";
import { DashboardShell } from "@/components/dashboard-shell";

export default function HomePage() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const status = await apiFetch<{ needsSetup: boolean }>(
          "/v1/auth/status"
        );
        if (!active) return;
        setNeedsSetup(status.needsSetup);

        const token = getStoredToken();
        if (!status.needsSetup && token) {
          try {
            const me = await apiFetch<{ user: AuthUser }>("/v1/auth/me");
            if (!active) return;
            setUser(me.user);
          } catch {
            setStoredToken(null);
          }
        }
      } catch (err) {
        if (!active) return;
        setApiError(
          err instanceof Error ? err.message : t.common.apiUnavailable
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void boot();
    return () => {
      active = false;
    };
  }, [t.common.apiUnavailable]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-zinc-50">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-xs font-medium uppercase tracking-widest text-zinc-400">
          <BrandLogo variant="default" className="h-7 w-auto opacity-85" />
          <span>{t.common.connecting}</span>
        </div>
        <AppFooter />
      </div>
    );
  }

  if (apiError) {
    return (
      <div className="flex min-h-screen flex-col bg-zinc-50">
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md border border-zinc-300 bg-white p-6">
            <h1 className="text-sm font-semibold text-zinc-950">
              {t.common.apiUnavailable}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-zinc-600">
              {apiError}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded bg-zinc-950 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              {t.common.retryConnection}
            </button>
          </div>
        </div>
        <AppFooter />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        needsSetup={needsSetup}
        onAuthenticated={(u) => {
          setNeedsSetup(false);
          setUser(u);
        }}
      />
    );
  }

  return <DashboardShell user={user} onLogout={() => setUser(null)} />;
}
