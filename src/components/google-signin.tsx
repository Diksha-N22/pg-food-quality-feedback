"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          cancel: () => void;
        };
      };
    };
  }
}

const SCRIPT_ID = "google-identity-services";

export function GoogleSignIn({
  clientId,
  enabled,
  nextPath,
}: {
  clientId: string;
  enabled: boolean;
  nextPath?: string;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "signing">("idle");

  useEffect(() => {
    if (!enabled || !clientId) return;
    let cancelled = false;

    async function handleCredential(credential: string) {
      setStatus("signing");
      setError(null);
      try {
        const response = await fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ credential }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Google sign-in failed.");
        const destination = nextPath || (data.role === "admin" ? "/admin" : "/student");
        router.push(destination);
        router.refresh();
      } catch (signInError) {
        setError(signInError instanceof Error ? signInError.message : "Google sign-in failed.");
        setStatus("idle");
      }
    }

    function render() {
      if (cancelled || !window.google || !containerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) void handleCredential(response.credential);
        },
        cancel_on_tap_outside: true,
      });
      containerRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(containerRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "left",
        width: 300,
      });
      setStatus("idle");
    }

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if (window.google) render();
      else {
        existing.addEventListener("load", render);
        return () => existing.removeEventListener("load", render);
      }
      return () => {
        cancelled = true;
      };
    }

    queueMicrotask(() => {
      if (!cancelled) setStatus("loading");
    });
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = render;
    script.onerror = () => {
      setStatus("idle");
      setError("Could not reach Google. Check your connection or use email and password.");
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [clientId, enabled, nextPath, router]);

  if (!enabled) {
    return (
      <details className="rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-[11px] leading-relaxed text-navy-500">
        <summary className="cursor-pointer font-semibold text-navy-700">
          Sign in with Gmail — how to enable one-tap Google
        </summary>
        <p className="mt-2">
          Google sign-in is not configured on this deployment yet, so the Google button is hidden. You can still use your
          Gmail address with a password below (for example <span className="font-mono">you@gmail.com</span>).
        </p>
        <p className="mt-2">
          For one-tap Google, set <span className="font-mono">GOOGLE_CLIENT_ID</span> in the environment and restart. Full
          steps: <a href="/guide#gmail" className="font-semibold text-brand-700 hover:underline">operating guide →</a>
        </p>
      </details>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-center">
        <div ref={containerRef} className="min-h-[40px]" />
      </div>
      {status !== "idle" ? (
        <p className="text-center text-[11px] font-medium text-navy-400">
          {status === "loading" ? "Loading Google sign-in…" : "Signing you in with Google…"}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-center text-[11px] font-medium text-rose-700">
          {error}
        </p>
      ) : null}
      <p className="text-center text-[10px] leading-relaxed text-navy-400">
        We receive only your name and verified email from Google. Owner access is limited to the address configured by the
        PG.
      </p>
    </div>
  );
}
