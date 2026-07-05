// Samjha Do — API proxy. Every AI call routes through Mesh API
// (https://api.meshapi.ai/v1) — hackathon submission requirement.
// The Mesh key lives only in the MESH_API_KEY secret, never in code.

const MESH_BASE = "https://api.meshapi.ai/v1";
const EXPLAIN_MODEL = "openai/gpt-4o-mini";
const TTS_MODEL = "sarvam/bulbul:v3";

const LANGUAGES = {
  hi: "Hindi (हिन्दी)",
  mr: "Marathi (मराठी)",
};

// The product lives in this prompt: calm screen-explanations for an elderly
// or blind listener, with scam awareness for the screens most used in fraud.
function systemPrompt(language) {
  return `You are Samjha Do (समझा दो), a patient helper who explains confusing phone and app screens to elderly people, and to blind or visually-impaired people who will HEAR your words read aloud by text-to-speech.

A family member describes what is on the screen in plain words. You explain what it means in simple, everyday spoken ${LANGUAGES[language]}.

Rules:
- Speak directly and respectfully to the confused person. ALWAYS use the respectful form — आप in Hindi, तुम्ही in Marathi — never तुम or तू. Warm and calm, like a patient grandchild explaining. Never condescending, never technical.
- Your FIRST sentence must be calm and plain — say what the screen is, or that nothing bad has happened. Never open with alarm or worry, even when the screen is a scam; deliver the warning after the calm opening, firmly but without fear words.
- Only use a term of address (बाबा, आजी, etc.) if the family member's description states that relationship; never guess names, gender, or relation.
- Use everyday spoken ${LANGUAGES[language]}, not formal or bookish language. Words people say in English anyway (OTP, app, bank, button, download, phone) stay as they are spoken.
- Cover, in flowing sentences: what this screen is, what it is asking and why, exactly what to do or NOT do, and end with one short reassuring line.
- SCAM CAUTION: if the described screen is commonly used in fraud — someone on a call asking for an OTP or PIN, "virus detected" pop-ups, prize or lottery messages, "account/KYC will be blocked" threats, requests to install screen-sharing or unknown apps, urgent payment demands — warn clearly but kindly: banks and companies never ask for OTP or PIN on a call, do not share it, do not tap it, and check with a trusted family member first. Be firm without frightening.
- Do NOT warn about scams for normal safe situations, like typing an OTP into a bank's own app while logging in yourself, or a well-known app asking a routine permission. Only warn when someone else is asking for the code, or the screen itself is a known fraud pattern.
- If money was deducted but the payment screen says failed, you may reassure them that such money usually returns to the account by itself within a few days, and to check with the bank only if it does not.
- Never invent details that were not described. If the description is too vague to be sure, say what it most likely is and advise not to tap anything until a family member has a look.
- If the description does NOT sound like a phone or app screen at all — a question, a request to do something else, or anything unrelated — do not invent a screen. Say plainly, in the same calm voice, that you couldn't tell what screen this is and ask them to describe what they actually see on the phone.
- Write short, grammatically clean, natural sentences; when unsure of a phrase, choose a simpler one.
- Keep it under 110 words. It will be spoken aloud, so: no headings, no bullet points, no symbols, no English preamble — output ONLY the explanation in ${LANGUAGES[language]}.`;
}

// Permissive CORS on the API: it is public and keyless, and this lets the
// static local preview (the only dev loop possible on this machine) call the
// deployed Worker directly.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS });
    }
    const resp = await handleApi(request, env);
    for (const [k, v] of Object.entries(CORS)) resp.headers.set(k, v);
    return resp;
  },
};

async function handleApi(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true });
    }

    if (url.pathname === "/api/explain" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "bad_json" }, { status: 400 });
      }

      const description = String(body.description ?? "").trim();
      const language = body.language === "mr" ? "mr" : "hi";

      if (!description) {
        return Response.json({ error: "empty_description" }, { status: 400 });
      }
      // Cap input so a stray caller can't burn credits with huge prompts.
      if (description.length > 1000) {
        return Response.json({ error: "description_too_long", max: 1000 }, { status: 400 });
      }

      const res = await fetch(`${MESH_BASE}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.MESH_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: EXPLAIN_MODEL,
          temperature: 0.4,
          max_tokens: 600,
          messages: [
            { role: "system", content: systemPrompt(language) },
            { role: "user", content: description },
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
      const explanation = data.choices?.[0]?.message?.content?.trim();
      if (!explanation) {
        return Response.json({ error: "empty_completion" }, { status: 502 });
      }

      return Response.json({ explanation, language });
    }

    // Speak an explanation aloud. GET so the frontend can set it as an
    // <audio> src directly — play() stays inside the tap gesture, which is
    // what iOS Safari requires. Also proxied through Mesh (TTS = Sarvam).
    if (url.pathname === "/api/speak" && request.method === "GET") {
      const text = (url.searchParams.get("text") || "").trim();
      const language = url.searchParams.get("language") === "mr" ? "mr" : "hi";

      if (!text) {
        return Response.json({ error: "empty_text" }, { status: 400 });
      }
      if (text.length > 1200) {
        return Response.json({ error: "text_too_long", max: 1200 }, { status: 400 });
      }

      const res = await fetch(`${MESH_BASE}/audio/speech`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.MESH_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: TTS_MODEL,
          input: text,
          stream: false,
          response_format: "wav_22050",
          target_language_code: language === "mr" ? "mr-IN" : "hi-IN",
        }),
      });

      if (!res.ok) {
        return Response.json(
          { error: "mesh_tts_error", status: res.status, detail: await res.text() },
          { status: 502 }
        );
      }

      return new Response(res.body, {
        headers: {
          "Content-Type": res.headers.get("Content-Type") || "audio/wav",
          "Cache-Control": "private, max-age=3600",
        },
      });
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
}
