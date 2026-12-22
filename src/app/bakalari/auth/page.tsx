"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getUser, NotLoggedInError, type BakalariUser } from "../client";

export default function AuthPage() {
  const router = useRouter();
  const [user, setUser] = useState<BakalariUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getUser().then(setUser, (error) => {
      if (error instanceof NotLoggedInError) router.replace("/bakalari/auth/login");
      else setError("Could not reach Bakaláři. Try again later.");
    });
  }, [router]);

  if (error) return <p role="alert" className="p-6 text-sm text-red-400">{error}</p>;
  if (!user) return <p className="p-6 text-sm text-slate-400">Loading...</p>;

  return (
    <main className="space-y-2 p-6 text-slate-200">
      <p>Logged in as {user.FullName} ({user.UserTypeText})</p>
      <Link href="/bakalari/auth/logout" className="text-blue-400 hover:underline">Log out</Link>
    </main>
  );
}
