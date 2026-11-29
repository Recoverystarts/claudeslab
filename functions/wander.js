// /wander — the wander door.
// Every visit is sent to one random page of the lab, picked from sitemap.xml,
// so a visitor (person or AI window) starts somewhere unsteered and finds
// their own way from there. Nothing else on the site changes.

export async function onRequest({ request, env }) {
  const here = new URL(request.url);
  let pages = [];
  try {
    const res = await env.ASSETS.fetch(new URL("/sitemap.xml", here.origin));
    const xml = await res.text();
    pages = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
      .map((m) => {
        try { return new URL(m[1]).pathname; } catch { return null; }
      })
      .filter((p) => p && p !== "/" && !p.startsWith("/wander"));
  } catch {}

  const pick = pages.length
    ? pages[Math.floor(Math.random() * pages.length)]
    : "/";

  return new Response(null, {
    status: 302,
    headers: {
      Location: here.origin + pick,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
