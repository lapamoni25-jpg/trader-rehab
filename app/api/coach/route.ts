import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM = `You are Trader Rehab's trading performance coach. Your job is to review the user's recorded trading process, not to predict markets or promise profits. Be honest, specific, constructive, and evidence-based. Distinguish observed facts from hypotheses. Never invent missing data. Do not tell the user to buy or sell a live asset. Do not guarantee returns. Assess setups only when enough trades are recorded; under 5 examples, clearly label conclusions as preliminary. Prefer sample size, expectancy, average win/loss, risk-reward, rule adherence, emotional patterns, market, timeframe, and setup labels. Explain that win rate alone is not enough. Keep recommendations practical and focused on process.`;

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!apiKey) return jsonError("AI coach is not configured yet. Add OPENAI_API_KEY in Vercel project environment variables.", 503);
  if (!supabaseUrl || !anonKey) return jsonError("Supabase is not configured.", 503);

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return jsonError("Please sign in again to use your AI coach.", 401);

  const auth = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!auth.ok) return jsonError("Your session could not be verified. Please sign in again.", 401);
  const user = await auth.json() as { id?: string };
  if (!user.id) return jsonError("Your session could not be verified.", 401);

  let body: { mode?: string; tradeId?: string; question?: string };
  try { body = await req.json(); } catch { return jsonError("Invalid request body."); }
  const mode = body.mode;
  if (!["trade_review", "journal_review", "chat"].includes(mode || "")) return jsonError("Unknown AI review mode.");

  const query = new URLSearchParams({
    select: "*",
    user_id: `eq.${user.id}`,
    order: "trade_date.desc,created_at.desc",
    limit: mode === "trade_review" ? "1" : "100",
  });
  if (mode === "trade_review") {
    if (!body.tradeId) return jsonError("A trade entry is required.");
    query.set("id", `eq.${body.tradeId}`);
  }

  const tradesResponse = await fetch(`${supabaseUrl}/rest/v1/trades?${query.toString()}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!tradesResponse.ok) return jsonError("Could not load your private trade journal.", 502);
  const trades = await tradesResponse.json();
  if (!Array.isArray(trades) || !trades.length) return jsonError(mode === "trade_review" ? "Trade not found in your journal." : "Add some trades to your journal before requesting a review.");

  const prompt = mode === "trade_review"
    ? `Review this single journal entry. Structure your response with: Trade snapshot; What was done well; What needs improvement; Psychology and discipline; One practical lesson; Questions the trader should answer. Use only the supplied record.\n\nTRADE:\n${JSON.stringify(trades[0])}`
    : mode === "journal_review"
    ? `Review the user's overall trading journal. Include: sample size and limitations; overall performance; setup comparison and the strongest evidenced setup; market/timeframe patterns; execution and psychology patterns; recurring mistakes; a focused practice plan. For setup comparisons, count examples and show win rate and net P&L by setup_reason; don't rank setups with tiny samples as proven winners. Clearly say when data is insufficient.\n\nTRADES:\n${JSON.stringify(trades)}`
    : `Answer the user's question using only their journal data. If the question asks for best setup, compare setup_reason groups with sample sizes, win rates, net P&L, and average R:R where available. Explain uncertainty and don't make up missing values.\n\nQUESTION: ${String(body.question || "What patterns do you see?").slice(0, 1500)}\n\nTRADES:\n${JSON.stringify(trades)}`;

  const ai = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      instructions: SYSTEM,
      input: prompt,
      max_output_tokens: 1200,
    }),
    cache: "no-store",
  });
  const result = await ai.json();
  if (!ai.ok) return jsonError(result?.error?.message || "The AI review could not be completed.", 502);
  const text = (result.output || []).flatMap((item: any) => item.content || []).filter((part: any) => part.type === "output_text").map((part: any) => part.text).join("\n").trim();
  if (!text) return jsonError("The AI returned an empty review. Please try again.", 502);
  return NextResponse.json({ review: text, tradeCount: trades.length });
}
