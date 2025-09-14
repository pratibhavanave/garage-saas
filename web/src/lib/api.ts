// web/src/lib/api.ts
import axios from "axios";

export const api = axios.create({
  baseURL: "http://localhost:4000",
});

// Always attach JWT if present
api.interceptors.request.use((config) => {
  const t = localStorage.getItem("token");
  if (t) {
    config.headers = config.headers ?? {};
    (config.headers as any).Authorization = `Bearer ${t}`;
  }
  return config;
});

// Auth helpers
export async function login(tenantSlug: string, email: string, password: string) {
  const { data } = await axios.post("http://localhost:4000/public/auth/login", {
    tenantSlug,
    email,
    password,
  });
  return data; // { token, tenant, user }
}

export async function registerTenant(
  name: string,
  ownerEmail: string,
  password: string,
  slug?: string
) {
  const { data } = await axios.post("http://localhost:4000/public/auth/register-tenant", {
    name,
    ownerEmail,
    password,
    slug,
  });
  return data; // { token, tenant, user }
}
