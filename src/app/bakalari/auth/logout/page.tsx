"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { logout } from "../../client";

export default function LogoutPage() {
  const router = useRouter();

  useEffect(() => {
    logout();
    router.replace("/bakalari/auth/login");
  }, [router]);

  return <p className="p-6 text-sm text-slate-400">Logging out...</p>;
}
