const STORAGE_KEY = "qb_auth";

export function saveAuth(auth) {
  try {
    const trimmed = {
      accessToken: auth.accessToken || "",
      refreshToken: auth.refreshToken || "",
      expiresAt: typeof auth.expiresAt === "number" ? auth.expiresAt : 0,
      realmId: auth.realmId || "",
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    return;
  }
}

export function loadAuth() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      accessToken:
        typeof parsed.accessToken === "string" ? parsed.accessToken : "",
      refreshToken:
        typeof parsed.refreshToken === "string" ? parsed.refreshToken : "",
      expiresAt: typeof parsed.expiresAt === "number" ? parsed.expiresAt : 0,
      realmId: typeof parsed.realmId === "string" ? parsed.realmId : "",
    };
  } catch {
    return null;
  }
}

export function clearAuth() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    return;
  }
}
