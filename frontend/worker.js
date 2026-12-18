export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api" && !url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    // Keep the API on the website's origin so session cookies remain first-party.
    // Configure this as the Render HTTPS origin (no path or trailing slash).
    if (!env.RENDER_API_ORIGIN) {
      return new Response("API is not configured", { status: 503 });
    }
    let origin;
    try {
      origin = new URL(env.RENDER_API_ORIGIN);
      if (
        origin.protocol !== "https:" ||
        origin.username ||
        origin.password ||
        origin.search ||
        origin.hash ||
        origin.pathname !== "/"
      ) {
        throw new Error("Invalid API origin");
      }
    } catch {
      return new Response("API is not configured", { status: 503 });
    }

    const upstream = new URL(url.pathname + url.search, origin);
    return fetch(new Request(upstream, request), { redirect: "manual" });
  },
};
