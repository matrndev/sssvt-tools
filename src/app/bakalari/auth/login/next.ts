// Anyone can put anything in ?next, so only allow our own Bakaláři pages.
export function safeNext(next: string | null) {
  if (!next) return null;
  try {
    // Parsing resolves tricks like /bakalari/../, and the base is only there for relative paths
    const { pathname, search } = new URL(next, "http://localhost");
    const allowed = pathname.startsWith("/bakalari/") && !/^\/bakalari\/auth(\/|$)/.test(pathname);
    return allowed ? pathname + search : null;
  } catch {
    return null;
  }
}
