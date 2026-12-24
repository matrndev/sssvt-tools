const BASE_URL = "https://is.sssvt.cz/IS";
const STORAGE_KEY = "sssvt-tools:bakalari-access";
const TOKEN_EVENT = "sssvt-tools:bakalari-token";

export type BakalariUser = {
  UserUID: string;
  FullName: string;
  UserType: string;
  UserTypeText: string;
  // 13 is the last year of a four-year school
  StudyYear: number;
  Class: { Id: string; Abbrev: string; Name: string } | null;
};

export class BakalariError extends Error {}
export class NotLoggedInError extends BakalariError {}

// Bakaláři answers every login error with a 400, so only the OAuth `error` code tells them apart.
function loginErrorMessage(status: number, code: unknown) {
  if (code === "invalid_grant") return "Wrong username or password.";
  if (status >= 500) return "Bakaláři is having problems right now. Try again later.";
  return `Login failed (${typeof code === "string" ? code : status}). Try again later.`;
}

export function getToken() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

// `storage` only fires in other tabs, so login and logout also announce changes in this one.
export function subscribeToToken(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(TOKEN_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(TOKEN_EVENT, onChange);
  };
}

export async function login(username: string, password: string) {
  // URLSearchParams sets the form-urlencoded Content-Type for us
  const res = await fetch(`${BASE_URL}/api/login`, {
    method: "POST",
    body: new URLSearchParams({
      client_id: "ANDR",
      grant_type: "password",
      username,
      password,
    }),
  }).catch(() => {
    throw new BakalariError("Could not reach Bakaláři. Check your connection and try again.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new BakalariError(loginErrorMessage(res.status, data.error));
  }
  localStorage.setItem(STORAGE_KEY, data.access_token);
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

export function logout() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(TOKEN_EVENT));
}

export async function bakalariFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getToken();
  if (!token) throw new NotLoggedInError("Not logged in");

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  if (res.status === 401) {
    // Expired token. Keep it if a new login replaced it in the meantime
    if (getToken() === token) logout();
    throw new NotLoggedInError("Your login has expired");
  }
  if (!res.ok) throw new BakalariError(`Bakaláři returned ${res.status} for ${path}`);
  return res;
}

export async function bakalariGet<T>(path: string): Promise<T> {
  return (await bakalariFetch(path)).json();
}

export const getUser = () => bakalariGet<BakalariUser>("/api/3/user");
