"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown, faCircleUser, faRightFromBracket, faRightToBracket, faTriangleExclamation,
  faUserGraduate,
} from "@fortawesome/free-solid-svg-icons";
import { getToken, getUser, subscribeToToken, type BakalariUser } from "../bakalari/client";
import { LINKS } from "./links";

const itemClass =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-md px-2 text-sm transition-colors hover:bg-slate-800/60 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-400";

const pillClass =
  "flex h-8 items-center gap-1.5 rounded-full border border-slate-700/60 bg-slate-900 px-3 text-sm";

function UserMenu({ user }: { user: BakalariUser | null }) {
  const details = useRef<HTMLDetailsElement>(null);

  return (
    <details ref={details} className="group relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !details.current?.open) return;
        details.current.open = false;
        details.current.querySelector("summary")?.focus();
      }}>
      <summary className={`${pillClass} cursor-pointer list-none select-none text-slate-200 group-open:border-slate-500 group-open:bg-slate-800/70 group-open:transition-colors group-open:duration-150 group-open:ease-out [&::-webkit-details-marker]:hidden`}>
        <FontAwesomeIcon icon={user ? faUserGraduate : faTriangleExclamation} widthAuto aria-hidden="true"
          className={`shrink-0 ${user ? "text-blue-400" : "text-yellow-500"}`} />
        <span className="truncate">{user?.FullName ?? "Bakaláři unavailable"}</span>
      </summary>
      
      <div tabIndex={-1} className="absolute top-[calc(100%+0.25rem)] right-0 z-50 w-full min-w-28 rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl shadow-black/30 outline-none group-open:animate-fade-in">
        <Link href="/bakalari/auth/logout" prefetch={false}
          className="flex h-8 items-center gap-2 rounded-md px-2 text-sm text-red-500/80 transition-colors hover:bg-red-800/20 hover:text-red-500 ">
          Log out
        </Link>
      </div>
    </details>
  );
}

function UserStatus({ pathname }: { pathname: string }) {
  // undefined while server rendering, null when logged out
  const token = useSyncExternalStore(subscribeToToken, getToken, () => undefined);
  const [result, setResult] = useState<{ token: string; user: BakalariUser | null } | null>(null);

  // Checking again on navigation notices expired logins and recovers from failed requests
  useEffect(() => {
    if (!token) return;
    let active = true;
    getUser().then(
      (user) => { if (active) setResult({ token, user }); },
      () => { if (active) setResult({ token, user: null }); },
    );
    return () => { active = false; };
  }, [token, pathname]);

  if (token === null) {
    return;
  }

  // A result for another token belongs to a previous login
  if (!token || result?.token !== token) {
    return <span role="status" className="px-2.5 text-xs text-slate-500">Loading...</span>;
  }

  return <UserMenu user={result.user} />;
}

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="border-b border-slate-800 bg-slate-900/40">
      <div className="mx-auto flex h-12 w-full max-w-300 items-center justify-between gap-3 px-2 sm:px-8">
        <nav aria-label="Main" className="flex shrink-0 items-center gap-1">
          {LINKS.map(({ href, label, icon }) => {
            const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link key={href} href={href} title={label} aria-current={active ? "page" : undefined}
                className={`${itemClass} ${active ? "bg-slate-800/60 text-slate-100" : "text-slate-400"}`}>
                <FontAwesomeIcon icon={icon} aria-hidden="true" />
                {/* Icons only on small screens, where all the labels do not fit */}
                <span className={`sr-only ${active ? "sm:not-sr-only" : "lg:not-sr-only"}`}>{label}</span>
              </Link>
            );
          })}
        </nav>
        <UserStatus pathname={pathname} />
      </div>
    </header>
  );
}
