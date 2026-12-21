"use client";

import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) : null;

type Trade = {
  id:string; market:string; direction:"Long"|"Short"; entry_price:number; exit_price:number|null; pnl:number;
  outcome:"Win"|"Loss"|"Breakeven"; notes:string|null; traded_at:string; trade_date:string|null; timeframe:string|null;
  confirmation:string|null; setup_reason:string|null; market_analysis:string|null; stop_loss:number|null; take_profit:number|null;
  planned_rr:number|null; actual_rr:number|null; followed_rules:boolean|null; price_behaved_as_expected:boolean|null;
  what_went_well:string|null; what_to_improve:string|null; lesson_learned:string|null; emotional_state:string|null;
  rushed_trade:boolean|null; interfered_with_sl_tp:boolean|null; what_learned:string|null; differently_next_time:string|null;
  next_focus:string|null; before_chart_path:string|null; after_chart_path:string|null;
};
const blank = {
  trade_date:new Date().toISOString().slice(0,10), timeframe:"", market:"", direction:"Long" as "Long"|"Short",
  confirmation:"", setup_reason:"", market_analysis:"", entry_price:"", stop_loss:"", take_profit:"", planned_rr:"",
  exit_price:"", actual_rr:"", pnl:"", outcome:"Win" as "Win"|"Loss"|"Breakeven", notes:"",
  followed_rules:"", price_behaved_as_expected:"", what_went_well:"", what_to_improve:"", lesson_learned:"",
  emotional_state:"", rushed_trade:"", interfered_with_sl_tp:"", what_learned:"", differently_next_time:"", next_focus:"",
  before_chart_path:"", after_chart_path:""
};
type Draft = typeof blank;
const money = (n:number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;
const boolVal = (v:string) => v === "" ? null : v === "yes";
const yn = (v:boolean|null) => v === null ? "" : v ? "yes" : "no";

export default function Home() {
  const [session,setSession] = useState<any>(null);
  const [loading,setLoading] = useState(true);
  const [trades,setTrades] = useState<Trade[]>([]);
  const [view,setView] = useState<"overview"|"journal"|"new"|"coach">("overview");
  const [draft,setDraft] = useState<Draft>(blank);
  const [editing,setEditing] = useState<string|null>(null);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [beforeFile,setBeforeFile] = useState<File|null>(null);
  const [afterFile,setAfterFile] = useState<File|null>(null);
  const [beforePreview,setBeforePreview] = useState<string|null>(null);
  const [afterPreview,setAfterPreview] = useState<string|null>(null);
  const [chartUrls,setChartUrls] = useState<Record<string,string>>({});
  const [selected,setSelected] = useState<Trade|null>(null);
  const [authMode,setAuthMode] = useState<"signup"|"login">("signup");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [aiBusy,setAiBusy] = useState(false);
  const [aiText,setAiText] = useState("");
  const [aiQuestion,setAiQuestion] = useState("");
  const [aiMessages,setAiMessages] = useState<{role:"user"|"assistant";text:string}[]>([]);

  useEffect(()=>{
    if(!supabase){setLoading(false);return;}
    supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{if(session?.user) loadTrades(); else setTrades([]);},[session]);
  async function loadTrades(){
    if(!supabase)return;
    const {data,error}=await supabase.from("trades").select("*").order("trade_date",{ascending:false}).order("created_at",{ascending:false});
    if(error){setNotice(error.message);return;}
    const rows=(data||[]) as Trade[];setTrades(rows);
    const paths=rows.flatMap(t=>[t.before_chart_path,t.after_chart_path].filter(Boolean) as string[]);
    const urls:Record<string,string>={};
    for(const p of paths){const {data:u}=await supabase.storage.from("trade-charts").createSignedUrl(p,3600);if(u?.signedUrl)urls[p]=u.signedUrl;}
    setChartUrls(urls);
  }
  async function authenticate(e:FormEvent){
    e.preventDefault();if(!supabase)return;setNotice("");
    const r=authMode==="signup"?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
    if(r.error)setNotice(r.error.message);else if(authMode==="signup"&&!r.data.session)setNotice("Check your email to confirm your account, then sign in.");else setNotice("Welcome to Trader Rehab.");
  }
  function startNew(){setDraft({...blank,trade_date:new Date().toISOString().slice(0,10)});setEditing(null);setBeforeFile(null);setAfterFile(null);setBeforePreview(null);setAfterPreview(null);setSelected(null);setView("new");setNotice("");}
  function editTrade(t:Trade){
    const d:Draft={...blank};
    Object.keys(blank).forEach(k=>{const key=k as keyof Draft;const val=(t as any)[k];(d as any)[k]=["followed_rules","price_behaved_as_expected","rushed_trade","interfered_with_sl_tp"].includes(k)?yn(val):val==null?"":String(val);});
    setDraft(d);setEditing(t.id);setBeforeFile(null);setAfterFile(null);setBeforePreview(t.before_chart_path?chartUrls[t.before_chart_path]||null:null);setAfterPreview(t.after_chart_path?chartUrls[t.after_chart_path]||null:null);setSelected(null);setView("new");setNotice("");
  }
  function set<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(prev=>({...prev,[key]:value}));}
  async function upload(file:File|null,kind:"before"|"after",oldPath:string){
    if(!supabase||!session?.user)return oldPath||null;
    if(!file)return oldPath||null;
    const ext=file.name.split(".").pop()||"jpg";
    const path=`${session.user.id}/${crypto.randomUUID()}-${kind}.${ext}`;
    const {error}=await supabase.storage.from("trade-charts").upload(path,file,{upsert:false,contentType:file.type});
    if(error)throw error;
    if(oldPath)await supabase.storage.from("trade-charts").remove([oldPath]);
    return path;
  }
  async function saveTrade(e:FormEvent){
    e.preventDefault();if(!supabase||!session?.user)return;
    setBusy(true);setNotice("");
    try{
      const old=editing?trades.find(t=>t.id===editing):undefined;
      const before=await upload(beforeFile,"before",old?.before_chart_path||"");
      const after=await upload(afterFile,"after",old?.after_chart_path||"");
      const n=(v:string)=>v.trim()===""?null:Number(v);
      const pnl=Number(draft.pnl||0);
      const payload={
        user_id:session.user.id,trade_date:draft.trade_date||null,traded_at:draft.trade_date?new Date(draft.trade_date+"T12:00:00").toISOString():new Date().toISOString(),
        market:draft.market,direction:draft.direction,timeframe:draft.timeframe||null,confirmation:draft.confirmation||null,
        setup_reason:draft.setup_reason||null,market_analysis:draft.market_analysis||null,entry_price:Number(draft.entry_price),
        stop_loss:n(draft.stop_loss),take_profit:n(draft.take_profit),planned_rr:n(draft.planned_rr),exit_price:n(draft.exit_price),
        actual_rr:n(draft.actual_rr),pnl,outcome:draft.outcome,notes:draft.notes||null,followed_rules:boolVal(draft.followed_rules),
        price_behaved_as_expected:boolVal(draft.price_behaved_as_expected),what_went_well:draft.what_went_well||null,
        what_to_improve:draft.what_to_improve||null,lesson_learned:draft.lesson_learned||null,emotional_state:draft.emotional_state||null,
        rushed_trade:boolVal(draft.rushed_trade),interfered_with_sl_tp:boolVal(draft.interfered_with_sl_tp),
        what_learned:draft.what_learned||null,differently_next_time:draft.differently_next_time||null,next_focus:draft.next_focus||null,
        before_chart_path:before,after_chart_path:after
      };
      const result=editing?await supabase.from("trades").update(payload).eq("id",editing).select("id").single():await supabase.from("trades").insert(payload).select("id").single();
      if(result.error)throw result.error;
      const savedId=result.data.id as string;
      setNotice(editing?"Trade updated. AI is reviewing your journal entry…":"Trade saved. AI is reviewing your journal entry…");
      await loadTrades();setView("journal");setEditing(null);
      void requestCoach("trade_review",{tradeId:savedId});
    }catch(err:any){setNotice(err.message||"Could not save this trade.");}
    finally{setBusy(false);}
  }
  async function deleteTrade(t:Trade){
    if(!supabase||!confirm("Delete this journal entry permanently?"))return;
    const paths=[t.before_chart_path,t.after_chart_path].filter(Boolean) as string[];
    if(paths.length)await supabase.storage.from("trade-charts").remove(paths);
    const {error}=await supabase.from("trades").delete().eq("id",t.id);
    if(error)setNotice(error.message);else{setSelected(null);setNotice("Trade deleted.");loadTrades();}
  }
  async function requestCoach(mode:"trade_review"|"journal_review"|"chat",extra:{tradeId?:string;question?:string}={}) {
    if(!supabase)return;
    setAiBusy(true);setAiText("");setNotice("");
    try{
      const {data:{session:current}}=await supabase.auth.getSession();
      if(!current?.access_token)throw new Error("Please sign in again.");
      const response=await fetch("/api/coach",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+current.access_token},body:JSON.stringify({mode,...extra})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"AI review failed.");
      setAiText(data.review);
      if(mode==="chat")setAiMessages(prev=>[...prev,{role:"user",text:extra.question||""},{role:"assistant",text:data.review}]);
      const {error:saveError}=await supabase.from("ai_trade_reviews").insert({user_id:current.user.id,trade_id:extra.tradeId||null,review_type:mode==="chat"?"journal_review":mode,review_text:data.review});
      if(saveError)console.warn("Could not save AI review history:",saveError.message);
    }catch(error:any){setNotice(error.message||"AI coach could not complete the review.");}
    finally{setAiBusy(false);}
  }
  async function signOut(){await supabase?.auth.signOut();}
  function downloadHistoryPdf(){window.print();}
  const stats=useMemo(()=>{const wins=trades.filter(t=>t.outcome==="Win").length;const pnl=trades.reduce((a,t)=>a+Number(t.pnl||0),0);return {count:trades.length,wins,losses:trades.filter(t=>t.outcome==="Loss").length,rate:trades.length?Math.round(wins/trades.length*100):0,pnl};},[trades]);
  const field=(label:string,key:keyof Draft,placeholder="",type="text")=><label className="field">{label}<input type={type} value={draft[key] as string} placeholder={placeholder} onChange={e=>set(key,e.target.value as any)} /></label>;
  const area=(label:string,key:keyof Draft,placeholder="Write your reflection...")=><label className="field full">{label}<textarea value={draft[key] as string} placeholder={placeholder} rows={3} onChange={e=>set(key,e.target.value as any)}/></label>;
  const choice=(label:string,key:keyof Draft,options:string[])=><label className="field">{label}<select value={draft[key] as string} onChange={e=>set(key,e.target.value as any)}><option value="">Select…</option>{options.map(o=><option key={o} value={o}>{o}</option>)}</select></label>;
  const yesNo=(label:string,key:keyof Draft)=><label className="field">{label}<select value={draft[key] as string} onChange={e=>set(key,e.target.value as any)}><option value="">Choose…</option><option value="yes">Yes</option><option value="no">No</option></select></label>;

  if(loading)return <main className="loading">Opening your journal…</main>;
  if(!session)return <main className="auth-shell"><section className="auth-intro"><a className="brand"><span className="brand-mark">TR</span> THE TRADER’S <b>TRADE REHAB</b></a><div><p className="eyebrow">BACKTESTING JOURNAL</p><h1>Trade with <em>intention.</em></h1><p className="intro-text">Review • Learn • Improve. Discipline builds consistency, one trade at a time.</p><p className="quote">“Learn from every trade.”</p></div><p className="copyright">EAT • PRAY • TRADE • REPEAT</p></section><section className="auth-panel"><form className="auth-card" onSubmit={authenticate}><p className="eyebrow">YOUR PRIVATE JOURNAL</p><h2>{authMode==="signup"?"Create your account":"Welcome back"}</h2><p className="muted">Your trades, chart notes and reflections stay private to your account.</p><div className="tabs"><button type="button" className={authMode==="signup"?"active":""} onClick={()=>setAuthMode("signup")}>Create account</button><button type="button" className={authMode==="login"?"active":""} onClick={()=>setAuthMode("login")}>Sign in</button></div><label className="field">Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label className="field">Password<input type="password" minLength={6} value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary full">{authMode==="signup"?"Create my journal":"Sign in"} →</button>{notice&&<p className="notice">{notice}</p>}{!supabase&&<p className="notice">Supabase environment variables are missing.</p>}</form></section></main>;

  return <><main className="app-shell"><aside className="sidebar"><a className="brand"><span className="brand-mark">TR</span><span>TRADE <b>REHAB</b></span></a><p className="side-label">MY JOURNAL</p><button className={view==="overview"?"nav active":"nav"} onClick={()=>{setView("overview");setSelected(null);}}>▦ Overview</button><button className={view==="journal"?"nav active":"nav"} onClick={()=>{setView("journal");setSelected(null);}}>▤ Trade history</button><button className={view==="coach"?"nav active":"nav"} onClick={()=>{setView("coach");setSelected(null);}}>✧ AI trading coach</button><button className="nav add-nav" onClick={startNew}>＋ New journal entry</button><div className="side-bottom"><span className="avatar">{(session.user.email||"T")[0].toUpperCase()}</span><div className="user-meta"><b>{session.user.email}</b><small>Personal journal</small></div><button className="logout" onClick={signOut}>↗</button></div></aside>
  <section className="main-content"><header className="topbar"><div><p className="eyebrow">REVIEW • LEARN • IMPROVE</p><h1>{view==="new"?(editing?"Edit trade journal":"New trade journal"):view==="journal"?"Your trade history":view==="coach"?"AI trading coach":"The Trader’s Trade Rehab"}</h1><p className="muted">{view==="new"?"Capture the full story behind your trade.": "Discipline builds consistency. Learn from every trade."}</p></div><button className="primary" onClick={startNew}>＋ New trade</button></header>
  {notice&&<p className="notice">{notice}</p>}
  {view==="overview"&&<><section className="hero"><div><p className="eyebrow light">EAT • PRAY • TRADE • REPEAT</p><h2>Learn from every trade.</h2><p>Build consistency through honest review and intentional practice.</p></div><div className="hero-mark">↗</div></section><div className="section-head"><div><h2>Your performance</h2><p className="muted">A summary of your recorded trades</p></div><button className="text-button" onClick={()=>setView("journal")}>View all trades →</button></div><div className="stats"><article><span>Total trades</span><strong>{stats.count}</strong><small>Journal entries</small></article><article><span>Win rate</span><strong>{stats.rate}%</strong><small>{stats.wins} wins · {stats.losses} losses</small></article><article><span>Net P&amp;L</span><strong className={stats.pnl>=0?"positive":"negative"}>{money(stats.pnl)}</strong><small>All recorded trades</small></article><article><span>Average P&amp;L</span><strong>{money(stats.count?stats.pnl/stats.count:0)}</strong><small>Per trade</small></article></div><div className="section-head"><div><h2>Recent journal entries</h2><p className="muted">Your latest backtesting and trade reviews</p></div></div><TradeTable trades={trades.slice(0,5)} onOpen={setSelected}/></>}
  {view==="coach"&&<section className="coach-panel"><div className="coach-intro"><p className="eyebrow">TRADER REHAB INTELLIGENCE</p><h2>Learn from your data.<br/><em>Improve with intention.</em></h2><p className="muted">Your AI coach reviews only the trades in your private journal. It looks for patterns in setups, execution, risk and psychology.</p></div><div className="coach-actions"><button className="primary" onClick={()=>requestCoach("journal_review")} disabled={aiBusy||!trades.length}>{aiBusy?"Reviewing…":"✧ Review my entire journal"}</button><span className="muted">{trades.length} recorded trades · conclusions depend on sample size</span></div>{aiText&&<article className="ai-response"><div className="ai-response-head"><b>✧ Coach review</b><button className="text-button" onClick={()=>navigator.clipboard.writeText(aiText)}>Copy review</button></div><div className="ai-markdown">{aiText}</div></article>}<div className="coach-chat"><h3>Ask your trading coach</h3><p className="muted">Ask about your best setup, repeated mistakes, strongest timeframe or trading discipline.</p>{aiMessages.map((m,i)=><div className={"chat-bubble "+m.role} key={i}><b>{m.role==="user"?"You":"AI Coach"}</b><p>{m.text}</p></div>)}<form onSubmit={e=>{e.preventDefault();if(aiQuestion.trim()){const q=aiQuestion.trim();setAiQuestion("");void requestCoach("chat",{question:q});}}}><textarea value={aiQuestion} onChange={e=>setAiQuestion(e.target.value)} rows={3} placeholder="Example: Which setup has performed best in my journal, and how many trades support that?"/><button className="primary" disabled={aiBusy||!aiQuestion.trim()}>{aiBusy?"Thinking…":"Ask AI coach →"}</button></form></div></section>}
  {view==="journal"&&<><div className="section-head"><div><h2>All trades ({trades.length})</h2><p className="muted">Select any entry to review its complete journal.</p></div><button className="primary pdf-button" onClick={downloadHistoryPdf} disabled={!trades.length}>↓ Download PDF</button></div><TradeTable trades={trades} onOpen={setSelected}/></> }
  {selected&&<section className="detail-card"><div className="detail-head"><div><p className="eyebrow">TRADE REVIEW</p><h2>{selected.market} · {selected.direction}</h2><p className="muted">{selected.trade_date||new Date(selected.traded_at).toLocaleDateString()} · {selected.timeframe||"Timeframe not specified"}</p></div><div className="actions"><button className="primary" onClick={()=>{setView("coach");setAiText("");void requestCoach("trade_review",{tradeId:selected.id});}}>✧ Ask AI to review</button><button className="secondary" onClick={()=>editTrade(selected)}>Edit entry</button><button className="danger" onClick={()=>deleteTrade(selected)}>Delete</button><button className="secondary" onClick={()=>setSelected(null)}>Close</button></div></div><div className="detail-grid">{[["Confirmation",selected.confirmation],["Setup / Reason",selected.setup_reason],["Market analysis",selected.market_analysis],["Entry price",String(selected.entry_price)],["Stop-loss",String(selected.stop_loss??"—")],["Take-profit",String(selected.take_profit??"—")],["Exit price",String(selected.exit_price??"—")],["Planned R:R",String(selected.planned_rr??"—")],["Actual R:R",String(selected.actual_rr??"—")],["P&L",money(Number(selected.pnl))],["Rules followed",selected.followed_rules===null?"—":selected.followed_rules?"Yes":"No"],["Price behaved as expected",selected.price_behaved_as_expected===null?"—":selected.price_behaved_as_expected?"Yes":"No"],["Emotional state",selected.emotional_state],["Rushed trade",selected.rushed_trade===null?"—":selected.rushed_trade?"Yes":"No"],["Interfered with SL/TP",selected.interfered_with_sl_tp===null?"—":selected.interfered_with_sl_tp?"Yes":"No"],["What went well",selected.what_went_well],["What could improve",selected.what_to_improve],["Lesson learned",selected.lesson_learned],["What I learned",selected.what_learned],["Next time",selected.differently_next_time],["My next focus",selected.next_focus],["Notes",selected.notes]].map(([k,v])=><div className="detail-item" key={k}><small>{k}</small><p>{v||"—"}</p></div>)}</div><div className="chart-pair">{selected.before_chart_path&&chartUrls[selected.before_chart_path]&&<figure><img src={chartUrls[selected.before_chart_path]} alt="Before trade chart"/><figcaption>Before trade</figcaption></figure>}{selected.after_chart_path&&chartUrls[selected.after_chart_path]&&<figure><img src={chartUrls[selected.after_chart_path]} alt="After trade chart"/><figcaption>After trade</figcaption></figure>}</div></section>}
  {view==="new"&&<form className="journal-form" onSubmit={saveTrade}><div className="form-banner"><span>TRADE REHAB · BACKTESTING JOURNAL</span><strong>One trade. One lesson. Better decisions.</strong></div>
  <JournalSection number="01" title="Trade details" subtitle="Record the context and reason behind the setup"><div className="form-grid">{field("Date","trade_date","","date")}{field("Timeframe","timeframe","e.g. 15M, 1H, 4H")}{field("Pair / Instrument","market","e.g. EURUSD, XAUUSD")}{choice("Direction","direction",["Long","Short"])}{field("Confirmation","confirmation","What confirmed your entry?")}{field("Setup / Reason","setup_reason","Name your strategy or setup")}{area("Market analysis","market_analysis","Describe market structure, trend, key levels and bias.")}</div></JournalSection>
  <JournalSection number="02" title="Chart analysis" subtitle="Keep visual evidence before and after execution"><div className="upload-grid"><label className="upload-box"><span className="upload-icon">＋</span><b>Before trade</b>{beforePreview&&<img className="upload-preview" src={beforePreview} alt="Before trade chart preview"/>}<small>{beforeFile?.name||"Upload chart screenshot"}</small><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0]||null;setBeforeFile(file);setBeforePreview(file?URL.createObjectURL(file):null);}}/></label><label className="upload-box"><span className="upload-icon">＋</span><b>After trade</b>{afterPreview&&<img className="upload-preview" src={afterPreview} alt="After trade chart preview"/>}<small>{afterFile?.name||"Upload chart screenshot"}</small><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0]||null;setAfterFile(file);setAfterPreview(file?URL.createObjectURL(file):null);}}/></label></div></JournalSection>
  <JournalSection number="03" title="Trade execution" subtitle="Document risk, entry, exit and outcome"><div className="form-grid">{field("Entry price","entry_price","0.00000","number")}{field("Stop-loss (SL)","stop_loss","0.00000","number")}{field("Take-profit (TP)","take_profit","0.00000","number")}{field("Planned R:R","planned_rr","e.g. 1:3")}{field("Exit price","exit_price","0.00000","number")}{field("Actual R:R","actual_rr","e.g. 1:2.5")}{field("Profit / Loss","pnl","Use positive or negative amount","number")}{choice("Result","outcome",["Win","Loss","Breakeven"])}</div></JournalSection>
  <JournalSection number="04" title="Post-trade review" subtitle="Evaluate your process, not just the outcome"><div className="form-grid">{yesNo("Did I follow my rules?","followed_rules")}{yesNo("Did price behave as expected?","price_behaved_as_expected")}{area("What did I do correctly?","what_went_well")}{area("What could I have done better?","what_to_improve")}{area("What lesson did I learn?","lesson_learned")}</div></JournalSection>
  <JournalSection number="05" title="My psychology check" subtitle="Be honest about your emotional state"><div className="form-grid">{choice("Emotional state","emotional_state",["Calm","Anxious","Greedy","Fearful"])}{yesNo("Did I rush the trade?","rushed_trade")}{yesNo("Did I interfere with SL / TP?","interfered_with_sl_tp")}</div></JournalSection>
  <JournalSection number="06" title="Key takeaways" subtitle="Turn this experience into your next improvement"><div className="form-grid">{area("What I learned from this trade","what_learned")}{area("What I will do differently next time","differently_next_time")}{area("My next focus","next_focus")}{area("Additional notes","notes","Anything else worth remembering?")}</div></JournalSection>
  <div className="form-actions"><button type="button" className="secondary" onClick={()=>setView("journal")}>Cancel</button><button className="primary" disabled={busy}>{busy?"Saving journal…":editing?"Update journal entry":"Save trade journal"} →</button></div></form>}
  <footer className="app-footer">THE TRADER’S TRADE REHAB <span>REVIEW • LEARN • IMPROVE</span></footer></section></main><section id="print-report"><header className="print-header"><h1>THE TRADER’S TRADE REHAB</h1><p>BACKTESTING JOURNAL · TRADE HISTORY REPORT</p><p>Generated {new Date().toLocaleDateString()}</p></header><div className="print-summary"><div><b>Total trades</b><strong>{stats.count}</strong></div><div><b>Win rate</b><strong>{stats.rate}%</strong></div><div><b>Wins / Losses</b><strong>{stats.wins} / {stats.losses}</strong></div><div><b>Net P&amp;L</b><strong>{money(stats.pnl)}</strong></div></div>{trades.map((t,i)=><article className="print-trade" key={t.id}><h2>{i+1}. {t.market} · {t.direction} · {t.outcome}</h2><p className="print-date">{t.trade_date||new Date(t.traded_at).toLocaleDateString()} · {t.timeframe||"Timeframe not specified"} · P&amp;L: {money(Number(t.pnl))}</p><div className="print-grid">{[["Confirmation",t.confirmation],["Setup / Reason",t.setup_reason],["Market analysis",t.market_analysis],["Entry price",String(t.entry_price)],["Stop-loss",String(t.stop_loss??"—")],["Take-profit",String(t.take_profit??"—")],["Exit price",String(t.exit_price??"—")],["Planned R:R",String(t.planned_rr??"—")],["Actual R:R",String(t.actual_rr??"—")],["Followed rules",t.followed_rules===null?"—":t.followed_rules?"Yes":"No"],["Price behaved as expected",t.price_behaved_as_expected===null?"—":t.price_behaved_as_expected?"Yes":"No"],["Emotional state",t.emotional_state],["Rushed trade",t.rushed_trade===null?"—":t.rushed_trade?"Yes":"No"],["Interfered with SL/TP",t.interfered_with_sl_tp===null?"—":t.interfered_with_sl_tp?"Yes":"No"],["What went well",t.what_went_well],["What could improve",t.what_to_improve],["Lesson learned",t.lesson_learned],["What I learned",t.what_learned],["Next time",t.differently_next_time],["Next focus",t.next_focus],["Notes",t.notes]].map(([label,value])=><div key={label}><b>{label}</b><span>{value||"—"}</span></div>)}</div><div className="print-charts">{t.before_chart_path&&chartUrls[t.before_chart_path]&&<figure><img src={chartUrls[t.before_chart_path]} alt="Before trade"/><figcaption>Before trade</figcaption></figure>}{t.after_chart_path&&chartUrls[t.after_chart_path]&&<figure><img src={chartUrls[t.after_chart_path]} alt="After trade"/><figcaption>After trade</figcaption></figure>}</div></article>)}</section></>;
}

function JournalSection({number,title,subtitle,children}:{number:string;title:string;subtitle:string;children:ReactNode}){return <section className="journal-section"><div className="journal-section-head"><span>{number}</span><div><h2>{title}</h2><p>{subtitle}</p></div></div>{children}</section>;}
function TradeTable({trades,onOpen}:{trades:Trade[];onOpen:(t:Trade)=>void}){return <div className="table-wrap"><table><thead><tr><th>DATE</th><th>PAIR / INSTRUMENT</th><th>TIMEFRAME</th><th>DIRECTION</th><th>RESULT</th><th>NET P&amp;L</th><th></th></tr></thead><tbody>{trades.length?trades.map(t=><tr key={t.id}><td>{t.trade_date||new Date(t.traded_at).toLocaleDateString()}</td><td><b>{t.market}</b></td><td>{t.timeframe||"—"}</td><td>{t.direction}</td><td><span className={"result "+t.outcome.toLowerCase()}>{t.outcome}</span></td><td className={Number(t.pnl)>=0?"positive":"negative"}>{money(Number(t.pnl))}</td><td><button className="text-button" onClick={()=>onOpen(t)}>Review →</button></td></tr>):<tr><td colSpan={7} className="empty"><b>No journal entries yet.</b><br/>Create your first full trade review to start building your history.</td></tr>}</tbody></table></div>;}
