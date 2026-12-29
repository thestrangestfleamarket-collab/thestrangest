// THE VOICE: anyone in the games who answers through Claude (THE CANTINA's regulars, the garage's neighbours, MIDNIGHT CRUMBS' bugs) asks it here. PIP, the flying bot it was made for, is gone (owner, 29 Dec 2026).
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-haiku-5-5", HIST = 16, DAY = 150;
const text = c => (c || []).filter(b => b.type === "text").map(b => b.text).join(" ").replace(/[*_#`]/g, "").replace(/\s+/g, " ").trim();
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, n);
const today = () => new Date().toISOString().slice(0, 10);

// voice(SYSTEM, NAME) gives someone's ask: one question ({say, name, state}) and its answer ({say} or {why}); store {get, put} keeps {hist, day, n}: the last words both ways, and how many questions today
const voice = (SYSTEM, NAME) => async (env, store, body, client) => {
  const said = clip(body.say, 400).trim(); if (!said) return { why: "nothing to answer" };
  const M = (await store.get()) || { hist: [] }, d = today(), max = +env.BOT_DAILY || DAY;
  if (M.day !== d) { M.day = d; M.n = 0; }
  if (M.n >= max) return { why: `${NAME} has answered ${max} questions today and needs a rest until tomorrow` };
  const who = clip(body.name, 24) || "THE PLAYER", q = `[${clip(body.state, 600)} · the real date ${d}]\n${who} asks: ${said}`;
  client = client || new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  let r;
  try {
    r = await client.messages.create({ model: env.BOT_MODEL || MODEL, max_tokens: 2000,
      output_config: { effort: "low" }, system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }], messages: [...(M.hist || []), { role: "user", content: q }] });
  } catch (e) { return { why: e instanceof Anthropic.AuthenticationError ? "the Claude key is wrong" : e instanceof Anthropic.RateLimitError ? "Claude is busy, try again in a minute" : e instanceof Anthropic.APIError ? "Claude said " + (e.status || "") + " " + clip(e.message, 160) : "Claude could not be reached" }; }
  const say = r.stop_reason === "refusal" ? "I can't help with that one." : clip(text(r.content), 600) || "I have no answer for that.";
  M.n++; M.hist = [...(M.hist || []), { role: "user", content: `${who} asks: ${said}` }, { role: "assistant", content: say }].slice(-HIST); await store.put(M);
  return { say, left: max - M.n }; };

export const FLYBOT = { MODEL, DAY, HIST, voice };
