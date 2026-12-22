"use client";

import { Suspense, useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleXmark, faKey, faLink, faQuestionCircle, faSearch, faUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import { findLink } from "../../../components/links";
import { login } from "../../client";
import { safeNext } from "./next";


const inputClass =
  "min-h-12 w-full rounded-lg border border-slate-700/60 bg-slate-900 px-3 py-3 text-sm text-slate-100 outline-none focus:border-slate-600";

const noopSubscribe = () => () => { };

function NextModule() {
  const next = safeNext(useSearchParams().get("next"));
  const link = next && findLink(next);
  if (!link) return null;
  return (
    <p className="text-xs text-slate-400">
      to access <FontAwesomeIcon icon={link.icon} className="mr-1" />{link.label}
    </p>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const whyDialog = useRef<HTMLDialogElement>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      await login(String(form.get("username")), String(form.get("password")));
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeNext(next) ?? "/bakalari/auth");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Login failed");
      setPending(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <form
        method="post"
        onSubmit={onSubmit}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
      >
        <div>
          <h1 className="text-lg font-medium text-slate-200"><FontAwesomeIcon icon={faKey} className="mr-2" />Log in to Bakaláři</h1>
          <Suspense><NextModule /></Suspense>
        </div>
        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2.5 text-sm text-red-300">
            <FontAwesomeIcon icon={faCircleXmark} className="mt-0.5 shrink-0" />
            <p className="min-w-0 wrap-anywhere">{error}</p>
          </div>
        )}
        <input name="username" aria-label="Username" placeholder="Username" autoComplete="username" required className={inputClass} />
        <input name="password" aria-label="Password" placeholder="Password" type="password" autoComplete="current-password" required className={inputClass} />
        <button
          disabled={!hydrated || pending}
          className="min-h-12 w-full cursor-pointer rounded-lg bg-blue-400 text-sm font-medium text-slate-950 hover:bg-blue-300 disabled:opacity-50"
        >
          {pending ? "Logging in..." : "Log in"}
        </button>
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => whyDialog.current?.showModal()}
            className="block w-fit cursor-pointer text-sm text-slate-500 hover:text-slate-400 decoration-dotted underline hover:decoration-solid"
          >
            <FontAwesomeIcon icon={faQuestionCircle} className="mr-1" />Why?
          </button>
          <a href="https://www.sssvt.cz/pro-studenty/bakalari-mobilni" target="_blank" rel="noopener noreferrer" className="block w-fit text-sm text-slate-500 hover:text-slate-400 decoration-dotted underline hover:decoration-solid">
            <FontAwesomeIcon icon={faSearch} className="mr-1" />Find your details<FontAwesomeIcon icon={faUpRightFromSquare} aria-hidden="true" className="align-super! text-[0.6em]" />
          </a>
        </div>
      </form>

      <dialog
        ref={whyDialog}
        aria-labelledby="why-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-slate-800 bg-slate-900 text-slate-300 backdrop:bg-slate-950/70 backdrop:backdrop-blur-sm"
      >
        <div className="space-y-4 p-6 text-sm">
          <h2 id="why-title" className="text-lg font-medium text-slate-200">
            <FontAwesomeIcon icon={faQuestionCircle} className="mr-2" />Why do you need to log in?
          </h2>
          <p>
            Logging in allows this app to load data from your Bakaláři account. The module you&apos;re trying to access requires this data.
          </p>
          <div className="space-y-2">
            <ul className="list-disc space-y-1 pl-5">
              <li>Your browser communicates directly with the SSŠVT Bakaláři server (is.sssvt.cz). This app never receives your password.</li>
              <li>Your login details are never saved. A temporary token is kept in your browser to persist your session for 1 hour.</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={() => whyDialog.current?.close()}
            className="min-h-12 w-full cursor-pointer rounded-lg bg-slate-800 font-medium text-slate-200 hover:bg-slate-700"
          >
            Got it
          </button>
        </div>
      </dialog>
    </main>
  );
}
