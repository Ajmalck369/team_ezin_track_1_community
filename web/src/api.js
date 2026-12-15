export const base = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");
let config_promise;
async function api_base() {
  if (base) return base;
  if (!config_promise) config_promise = fetch('/config.json', {cache:'no-store'})
    .then(r => r.ok ? r.json() : {}).then(c => String(c.api_base || '').replace(/\/$/, '')).catch(() => '');
  return config_promise;
}
export async function api(path, data) {
  let token = sessionStorage.getItem("eq_token");
  const r = await fetch((await api_base()) + "/api/" + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  let b;
  try {
    b = await r.json();
  } catch {
    throw Error(
      "Worker API is unavailable. Configure VITE_API_BASE and deploy the Worker, or start it locally.",
    );
  }
  if (!r.ok) throw Error(b.error || "Request failed");
  return b;
}
