// Samjha Do — API proxy. Every AI call routes through Mesh API
// (https://api.meshapi.ai/v1) — hackathon submission requirement.
// The Mesh key lives only in the MESH_API_KEY secret, never in code.

const MESH_BASE = "https://api.meshapi.ai/v1";
const EXPLAIN_MODEL = "openai/gpt-4o-mini";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true });
    }

    // Day 1: hardcoded prompt through Mesh to confirm the round trip.
    if (url.pathname === "/api/test" && request.method === "POST") {
      const res = await fetch(`${MESH_BASE}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.MESH_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: EXPLAIN_MODEL,
          messages: [
            { role: "user", content: "Reply with exactly: Mesh round trip OK" },
          ],
        }),
      });

      if (!res.ok) {
        return Response.json(
          { error: "mesh_error", status: res.status, detail: await res.text() },
          { status: 502 }
        );
      }

      const data = await res.json();
      return Response.json({
        model: EXPLAIN_MODEL,
        reply: data.choices?.[0]?.message?.content ?? null,
      });
    }

    return new Response("Not found", { status: 404 });
  },
};
