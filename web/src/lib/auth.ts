export type Claims = { sub: string; tenantId: string; role?: string; exp?: number; iat?: number };

function base64UrlToJson(b64url: string) {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const json = decodeURIComponent(
    atob(b64)
      .split("")
      .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
  return JSON.parse(json);
}

export function getClaims(): Claims | null {
  try {
    const token = localStorage.getItem("token");
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    return base64UrlToJson(parts[1]) as Claims;
  } catch {
    return null;
  }
}

export function hasRole(allowed: string[]): boolean {
  const c = getClaims();
  return !!c?.role && allowed.includes(c.role);
}
