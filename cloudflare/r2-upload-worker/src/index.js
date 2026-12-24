export default {
  async fetch(request, env) {
    const allowed = new Set(["https://mowj-eight.vercel.app", "https://mowj-acfyigakl-hadirynasser-5995s-projects.vercel.app", "http://localhost:3000"]);
    const origin = request.headers.get("Origin");
    const headers = {
      "Access-Control-Allow-Origin": origin && allowed.has(origin) ? origin : "https://mowj-eight.vercel.app",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Access-Control-Allow-Headers": "Authorization,Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (url.pathname !== "/upload" || request.method !== "POST") return Response.json({ error: "Not found" }, { status: 404, headers });
    if (origin && !allowed.has(origin)) return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return Response.json({ error: "Authentication required" }, { status: 401, headers });
    const auth = await fetch(env.SUPABASE_URL + "/auth/v1/user", { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: authorization } });
    if (!auth.ok) return Response.json({ error: "Invalid session" }, { status: 401, headers });
    const user = await auth.json();
    if (!user.id) return Response.json({ error: "Invalid session" }, { status: 401, headers });
    const profileResponse = await fetch(env.SUPABASE_URL + "/rest/v1/staff_profiles?select=role,is_active&user_id=eq." + encodeURIComponent(user.id), { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: authorization } });
    if (!profileResponse.ok) return Response.json({ error: "Unable to verify staff access" }, { status: 403, headers });
    const profiles = await profileResponse.json();
    if (!profiles.some(p => p.is_active && ["owner", "admin", "manager"].includes(p.role))) return Response.json({ error: "Staff upload permission required" }, { status: 403, headers });
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "File is required" }, { status: 400, headers });
    if (!["image/png", "image/webp", "image/jpeg"].includes(file.type)) return Response.json({ error: "Unsupported image type" }, { status: 415, headers });
    if (file.size < 1 || file.size > 5 * 1024 * 1024) return Response.json({ error: "Image must be 5 MB or smaller" }, { status: 413, headers });
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const key = "products/" + crypto.randomUUID() + "." + extension;
    await env.ASSETS.put(key, file.stream(), { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
    return Response.json({ key, url: "https://pub-5a9938c0aee9476fa92819698c26172b.r2.dev/" + key }, { headers });
  }
};