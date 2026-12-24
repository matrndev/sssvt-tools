"use client";

import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleXmark } from "@fortawesome/free-solid-svg-icons";
import { BakalariError, NotLoggedInError } from "../../client";

type Result<T> = { request: () => Promise<T>; data: T } | { request: () => Promise<T>; error: string };

// `request` has to come from useCallback, because a new function loads again.
export function useRequest<T>(request: () => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null);
  // Stays visible while the next request is loading
  const [data, setData] = useState<T | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    request()
      .then((data) => {
        if (ignore) return;
        setResult({ request, data });
        setData(data);
      })
      .catch((error) => {
        // The layout redirects to the login page when the token is gone
        if (ignore || error instanceof NotLoggedInError) return;
        setResult({
          request,
          error: error instanceof BakalariError ? error.message : "Could not load your data from Bakaláři. Check your connection and try again.",
        });
      });
    return () => { ignore = true; };
  }, [request, attempt]);

  const isPending = result?.request !== request;
  return {
    data,
    isPending,
    error: !isPending && "error" in result ? result.error : null,
    retry: () => {
      setResult(null);
      setAttempt((current) => current + 1);
    },
  };
}

export function RequestError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-red-300">
      <p className="max-w-full wrap-anywhere"><FontAwesomeIcon icon={faCircleXmark} aria-hidden="true" className="mr-2" />{error}</p>
      <button type="button" onClick={onRetry}
        className="min-h-11 cursor-pointer rounded-lg border border-slate-600 px-4 text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-400">
        Try again
      </button>
    </div>
  );
}
