"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

type Trade = { id: string; market: string; direction: "Long" | "Short"; entry_price: number; exit_price: number | null; pnl: number; outcome: "Win" | "Loss" | "Breakeven"; notes: string | null; traded_at: string };

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase: SupabaseClient | null = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [market, setMarket] = useState("");
  const [direction, setDirection] = useState<"Long" | "Short">("Long");
  const [entry, setEntry] = useState("");
  const [exit, setExit] = useState("");
  const [pnl, setPnl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session?.user) loadTrades(); else setTrades([]); }, [session]);

  async function loadTrades() {
    if (!supabase) return;
    const { data, error } = await supabase.from("trades").select("*").order("traded_at", { ascending: false });
    if (error) setNotice(error.message); else setTrades((data || []) as Trade[]);
  }

  async function authenticate(event: FormEvent) {
    event.preventDefault(); setNotice("");
    if (!supabase) return;
    const result = mode === "signup"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setNotice(result.error.message);
    else if (mode === "signup" && !result.data.session) setNotice("Check your email to confirm your account, then sign in.");
    else setNotice("Welcome to Trader Rehab.");
  }

  async function addTrade(event: FormEvent) {
    event.preventDefault();
    if (!supabase || !session?.user) return;
    setSaving(true); setNotice("");
    const numericPnl = Number(pnl);
    const payload = { user_id: session.user.id, market, direction, entry_price: Number(entry), exit_price: exit ? Number(exit) : null, pnl: numericPnl, outcome: numericPnl > 0 ? "Win" : numericPnl < 0 ? "Loss" : "Breakeven", notes: notes || null };
    const { error } = await supabase.from("trades").insert(payload);
    setSaving(false);
    if (error) setNotice(error.message);
    else { setNotice("Trade saved."); setMarket(""); setEntry(""); setExit(""); setPnl(""); setNotes(""); setShowForm(false); loadTrades(); }
  }

  async function signOut() { await supabase?.auth.signOut(); }

  const stats = useMemo(() => {
    const count = trades.length;
    const wins = trades.filter(t => t.outcome === "Win").length;
    const net = trades.reduce((sum, t) => sum + Number(t.pnl || 0), 0);
    return { count, wins, rate: count ? Math.round((wins / count) * 100) : 0, net };
  }, [trades]);

  if (loading) return <main className="loading">Loading your journal…</main>;

  if (!session) return (
    <main className="auth-shell">
      <section className="auth-intro">
        <a className="brand" href="#"><span className="brand-mark">TR</span> trader<span>rehab</span></a>
        <div className="intro-copy"><p className="eyebrow">THE TRADER’S RESET</p><h1>Trade with<br/><em>intention.</em></h1><p className="intro-text">A calmer way to track your decisions, understand your patterns, and become a more disciplined trader.</p><div className="quote">“The goal isn’t to win every trade. It’s to learn from every trade.”</div></div>
        <p className="copyright">A better relationship with the markets starts here.</p>
      </section>
      <section className="auth-panel"><div className="auth-card"><p className="eyebrow">YOUR PERSONAL SPACE</p><h2>{mode === "signup" ? "Create your account" : "Welcome back"}</h2><p className="muted">Your journal is private and belongs to you.</p>
        <div className="tabs"><button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Create account</button><button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Sign in</button></div>
        <form onSubmit={authenticate}><label>Email address</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required/><label>Password</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required/><button className="primary full" type="submit">{mode === "signup" ? "Create my journal" : "Sign in"} <span>→</span></button></form>
        {notice && <p className="notice">{notice}</p>}
        {!supabase && <div className="setup-warning"><strong>One setup step remains</strong><br/>Connect your Supabase project by adding its URL and anon key to your deployment environment variables. See README for instructions.</div>}
        <p className="privacy-note">By continuing, you agree to use this space to build better trading habits.</p>
      </div></section>
    </main>
  );

  return <main className="app-shell">
    <aside className="sidebar"><a className="brand" href="#"><span className="brand-mark">TR</span> trader<span>rehab</span></a><div className="side-label">WORKSPACE</div><a className="side-link selected">▦ <span>Overview</span></a><a className="side-link" href="#history">◷ <span>Trade history</span></a><div className="side-bottom"><div className="avatar">{(session.user.email || "T").slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{session.user.email}</strong><small>Personal journal</small></div><button className="logout" onClick={signOut} aria-label="Sign out">↗</button></div></aside>
    <section className="main-content"><header className="topbar"><div><p className="eyebrow">YOUR TRADING SPACE</p><h1>Good to see you.</h1></div><button className="primary" onClick={() => setShowForm(!showForm)}>＋ Log a trade</button></header>
      <div className="welcome-banner"><div><p className="eyebrow light">ONE TRADE AT A TIME</p><h2>Progress over perfection.</h2><p>Every entry is an opportunity to understand your process a little better.</p></div><div className="banner-symbol">↗</div></div>
      <div className="section-heading"><div><h2>Your performance</h2><p className="muted">A snapshot of your trading activity</p></div><span className="period">ALL TIME</span></div>
      <div className="stats-grid"><article className="stat-card"><span>Total trades</span><strong>{stats.count}</strong><small>Recorded in your journal</small></article><article className="stat-card"><span>Win rate</span><strong>{stats.rate}%</strong><small>{stats.wins} winning trades</small></article><article className="stat-card"><span>Net P&amp;L</span><strong className={stats.net >= 0 ? "positive" : "negative"}>{stats.net >= 0 ? "+" : ""}{stats.net.toFixed(2)}</strong><small>Across all recorded trades</small></article></div>
      {showForm && <form className="trade-form" onSubmit={addTrade}><div className="form-title"><div><h3>Record a trade</h3><p className="muted">Capture the details while they’re fresh.</p></div><button type="button" className="close" onClick={() => setShowForm(false)}>×</button></div><div className="form-grid"><div><label>Market / pair</label><input value={market} onChange={e=>setMarket(e.target.value)} placeholder="e.g. EURUSD" required/></div><div><label>Direction</label><select value={direction} onChange={e=>setDirection(e.target.value as "Long"|"Short")}><option>Long</option><option>Short</option></select></div><div><label>Entry price</label><input type="number" step="any" value={entry} onChange={e=>setEntry(e.target.value)} required/></div><div><label>Exit price</label><input type="number" step="any" value={exit} onChange={e=>setExit(e.target.value)}/></div><div><label>Profit / loss</label><input type="number" step="any" value={pnl} onChange={e=>setPnl(e.target.value)} required placeholder="e.g. 25.50"/></div><div className="wide"><label>Trade notes</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="What was your setup? How did you feel? What would you improve?"/></div></div><button className="primary" disabled={saving}>{saving ? "Saving…" : "Save trade"}</button></form>}
      {notice && <p className="notice">{notice}</p>}
      <div className="section-heading history-heading" id="history"><div><h2>Recent trades</h2><p className="muted">Your personal trading history</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>MARKET</th><th>DATE</th><th>POSITION</th><th>RESULT</th><th>NET P&amp;L</th></tr></thead><tbody>{trades.length ? trades.map(t=><tr key={t.id}><td><strong>{t.market}</strong></td><td>{new Date(t.traded_at).toLocaleDateString()}</td><td>{t.direction}</td><td><span className={"result "+t.outcome.toLowerCase()}>{t.outcome}</span></td><td className={Number(t.pnl)>=0?"positive":"negative"}>{Number(t.pnl)>=0?"+":""}{Number(t.pnl).toFixed(2)}</td></tr>) : <tr><td colSpan={5} className="empty"><span className="empty-icon">↗</span><strong>Your first trade starts here.</strong><br/>Log a trade to begin building your trading history.</td></tr>}</tbody></table></div>
      <footer className="app-footer">TRADER REHAB <span>Reflect. Refine. Repeat.</span></footer>
    </section>
  </main>;
}
