"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getToken, subscribeToToken } from "../client";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  // undefined while server rendering, null when logged out
  const token = useSyncExternalStore(subscribeToToken, getToken, () => undefined);

  useEffect(() => {
    if (token !== null) return;
    const next = window.location.pathname + window.location.search;
    router.replace(`/bakalari/auth/login?next=${encodeURIComponent(next)}`);
  }, [token, router]);

  if (!token) return <p role="status" className="p-6 text-sm text-slate-400">Loading...</p>;
  return children;
}
