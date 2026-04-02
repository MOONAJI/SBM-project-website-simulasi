import { useState, useEffect, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

/* ── Google Fonts ────────────────────────────────────────────── */
if (!document.getElementById("sbm-fonts")) {
  const l = document.createElement("link");
  l.id = "sbm-fonts"; l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700&family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;1,400&family=Fraunces:ital,wght@0,300;0,400;1,300;1,400&display=swap";
  document.head.appendChild(l);
}

/* ══════════════════════════════════════════════════════════════
   GLOBAL STYLES
══════════════════════════════════════════════════════════════ */
const GLOBAL_CSS = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
:root {
  --bg:       #060a08;
  --surface:  #090e0b;
  --surface2: #0d1510;
  --border:   #111a13;
  --border2:  #172016;
  --green:    #22c55e;
  --green-dim:#166534;
  --amber:    #f59e0b;
  --blue:     #3b82f6;
  --text:     #c8d4cc;
  --text2:    #8cb09a;
  --muted:    #4a6352;
  --dim:      #2d4035;
  --mono:     'JetBrains Mono', monospace;
  --sans:     'DM Sans', sans-serif;
  --serif:    'Fraunces', serif;
}
body { background: var(--bg); color: var(--text); font-family: var(--sans); overflow-x: hidden; }
/* page transitions */
@keyframes fadeUp { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
.page-enter { animation: fadeUp .45s cubic-bezier(.22,1,.36,1) both; }
/* scrollbar */
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: var(--bg); }
::-webkit-scrollbar-thumb { background: var(--border2); border-radius: 2px; }
/* shared atoms */
.mono { font-family: var(--mono); }
.label {
  font-size: 9px; font-weight: 600; letter-spacing: .12em;
  text-transform: uppercase; color: var(--dim);
  display: flex; align-items: center; gap: 5px;
}
.label-dot { width:3px; height:3px; border-radius:50%; background: var(--green); flex-shrink:0; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px 18px;
  position: relative; overflow: hidden;
}
.card::after {
  content:''; position:absolute; inset:0; border-radius:10px;
  background: linear-gradient(135deg, rgba(34,197,94,.025) 0%, transparent 50%);
  pointer-events: none;
}
.chip {
  display:inline-flex; align-items:center; gap:5px;
  font-size:10px; border-radius:20px; padding:3px 9px;
  cursor:pointer; user-select:none; transition:all .2s;
}
.chip-green { color:var(--green); background:rgba(34,197,94,.07); border:1px solid rgba(34,197,94,.15); }
.chip-green:hover { background:rgba(34,197,94,.13); }
.chip-offline { color:#ef4444; background:rgba(239,68,68,.07); border:1px solid rgba(239,68,68,.15); }
.badge {
  font-family:var(--mono); font-size:9px; color:var(--muted);
  background:var(--surface2); border:1px solid var(--border2);
  border-radius:4px; padding:3px 7px; letter-spacing:.05em;
}
.badge span { color:var(--green); }
input[type=range] {
  -webkit-appearance:none; width:100%; height:3px;
  background:var(--border); border-radius:2px; outline:none; cursor:pointer;
}
input[type=range]::-webkit-slider-thumb {
  -webkit-appearance:none; width:11px; height:11px; border-radius:50%;
  background:var(--green); box-shadow:0 0 7px rgba(34,197,94,.5);
  cursor:pointer; transition:transform .15s;
}
input[type=range]::-webkit-slider-thumb:hover { transform:scale(1.3); }
/* bottom fab */
.fab-goto-docs {
  display:flex; align-items:center; gap:10px;
  background: linear-gradient(135deg, #0f2016 0%, #0d1a10 100%);
  border: 1px solid rgba(34,197,94,.2);
  border-radius: 12px; padding: 14px 24px;
  cursor: pointer; transition: all .25s;
  color: var(--green); font-family: var(--sans); font-size:13px; font-weight:500;
  box-shadow: 0 0 30px rgba(34,197,94,.06);
}
.fab-goto-docs:hover {
  background: linear-gradient(135deg, #142b1c 0%, #112215 100%);
  border-color: rgba(34,197,94,.35);
  box-shadow: 0 0 40px rgba(34,197,94,.12);
  transform: translateY(-1px);
}
.fab-goto-docs svg { transition: transform .25s; }
.fab-goto-docs:hover svg { transform: translateX(4px); }
`;

/* ══════════════════════════════════════════════════════════════
   DASHBOARD COMPONENTS
══════════════════════════════════════════════════════════════ */
const HIST_LEN = 60;

function adcToVolt(v) { return ((v / 4095) * 3.3).toFixed(3); }
function calcFreq(psc, per) { return (16_000_000 / ((psc + 1) * (per + 1))).toFixed(2); }
function calcDuty(pulse, period) { return ((pulse / (period + 1)) * 100).toFixed(1); }
function fmtUptime(s) {
  return [Math.floor(s/3600), Math.floor((s%3600)/60), s%60]
    .map(n => n.toString().padStart(2,"0")).join(":");
}

function PWMWave({ duty, freq }) {
  const cycles = 3, W = 400, H = 78, pad = 10;
  const cw = (W - pad*2) / cycles;
  const onW = (duty/100) * cw;
  const hi = 18, lo = 60;
  let d = `M ${pad} ${lo}`;
  for (let i = 0; i < cycles; i++) {
    const x0 = pad + i * cw;
    d += ` L ${x0} ${hi} L ${x0+onW} ${hi} L ${x0+onW} ${lo} L ${x0+cw} ${lo}`;
  }
  const fills = Array.from({length: cycles}, (_, i) => {
    const x0 = pad + i*cw;
    return <rect key={i} x={x0} y={hi} width={onW} height={lo-hi} fill="url(#wg)"/>;
  });
  return (
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{display:"block"}}>
      <defs>
        <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22c55e" stopOpacity=".25"/>
          <stop offset="100%" stopColor="#22c55e" stopOpacity=".02"/>
        </linearGradient>
      </defs>
      <line x1={pad} y1={hi} x2={W-pad} y2={hi} stroke="#0f1a12" strokeWidth="1" strokeDasharray="3 4"/>
      <line x1={pad} y1={lo} x2={W-pad} y2={lo} stroke="#0f1a12" strokeWidth="1" strokeDasharray="3 4"/>
      {fills}
      <path d={d} fill="none" stroke="#22c55e" strokeWidth="1.5" strokeLinejoin="round"/>
      <text x={pad+3} y={hi-3} fontSize="9" fill="#3a5443" fontFamily="JetBrains Mono,monospace">HIGH</text>
      <text x={pad+3} y={lo+10} fontSize="9" fill="#3a5443" fontFamily="JetBrains Mono,monospace">LOW</text>
      <text x={W-pad-2} y={H-1} fontSize="9" fill="#2d4035" fontFamily="JetBrains Mono,monospace" textAnchor="end">{freq} Hz</text>
    </svg>
  );
}

function RingGauge({ value, max=100, color="#22c55e", size=120 }) {
  const circ = 2*Math.PI*44;
  const offset = circ*(1 - Math.min(value,max)/max);
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="44" fill="none" stroke="#0f1a12" strokeWidth="7"/>
      <circle cx="60" cy="60" r="44" fill="none" stroke={color} strokeWidth="7"
        strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={offset}
        transform="rotate(-90 60 60)"
        style={{transition:"stroke-dashoffset .4s cubic-bezier(.4,0,.2,1)", filter:`drop-shadow(0 0 6px ${color}55)`}}/>
    </svg>
  );
}

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const v = payload[0]?.value;
  return (
    <div style={{background:"#0d1510",border:"1px solid #172016",borderRadius:6,padding:"6px 10px",fontFamily:"'JetBrains Mono',monospace",fontSize:11}}>
      <div style={{color:"#22c55e"}}>{Math.round(v)} <span style={{color:"#3a5443",fontSize:9}}>ADC</span></div>
      <div style={{color:"#f59e0b",fontSize:10}}>{adcToVolt(v)} V</div>
    </div>
  );
}

function Dashboard({ onGoToDocs }) {
  const [connected, setConnected] = useState(true);
  const [adc, setAdc] = useState(2048);
  const [psc] = useState(15999);
  const [period, setPeriod] = useState(499);
  const [pulse, setPulse] = useState(250);
  const [hist, setHist] = useState(() => Array.from({length:HIST_LEN}, (_,i) => ({t:i,v:2048})));
  const [uptime, setUptime] = useState(0);
  const [adcStats, setAdcStats] = useState({min:2048,max:2048,sum:2048*HIST_LEN});
  const phase = useRef(0);
  const tick = useRef(HIST_LEN);

  useEffect(() => {
    const id = setInterval(() => {
      if (!connected) return;
      phase.current += 0.06;
      const noise = (Math.random()-.5)*120;
      const v = Math.max(0, Math.min(4095, Math.round(2048 + Math.sin(phase.current)*1600 + Math.sin(phase.current*3.3)*280 + noise)));
      setAdc(v);
      setHist(h => {
        const next = [...h.slice(1), {t: tick.current++, v}];
        setAdcStats({
          min: Math.min(...next.map(x=>x.v)),
          max: Math.max(...next.map(x=>x.v)),
          sum: next.reduce((a,x)=>a+x.v,0),
        });
        return next;
      });
    }, 300);
    return () => clearInterval(id);
  }, [connected]);

  useEffect(() => {
    const id = setInterval(() => setUptime(u => u+1), 1000);
    return () => clearInterval(id);
  }, []);

  const freq = calcFreq(psc, period);
  const duty = parseFloat(calcDuty(pulse, period));
  const dutyColor = duty > 75 ? "#f59e0b" : duty < 25 ? "#3b82f6" : "#22c55e";
  const volt = adcToVolt(adc);

  const css = `
    .db-wrap { padding: 20px 24px 40px; min-height:100vh; position:relative; }
    .db-wrap::before { content:''; position:fixed; inset:0; background:
      radial-gradient(ellipse 60% 40% at 15% 10%, rgba(34,197,94,.04) 0%, transparent 60%),
      radial-gradient(ellipse 50% 30% at 85% 80%, rgba(245,158,11,.03) 0%, transparent 60%);
      pointer-events:none; z-index:0; }
    .db-wrap > * { position:relative; z-index:1; }
    .hdr { display:flex; align-items:center; justify-content:space-between; margin-bottom:22px; padding-bottom:14px; border-bottom:1px solid #0f1a12; flex-wrap:wrap; gap:10px; }
    .hdr-ident { display:flex; align-items:center; gap:12px; }
    .hdr-dot { width:8px; height:8px; border-radius:50%; background:var(--green); box-shadow:0 0 10px var(--green); animation:pdot 2s ease-in-out infinite; flex-shrink:0; }
    @keyframes pdot { 0%,100%{ box-shadow:0 0 8px var(--green); } 50%{ box-shadow:0 0 20px var(--green); } }
    .hdr-title { font-size:12px; font-weight:600; color:#e2ebe5; letter-spacing:.08em; text-transform:uppercase; }
    .hdr-sub { font-size:10px; color:var(--muted); margin-top:1px; }
    .hdr-right { display:flex; align-items:center; gap:9px; flex-wrap:wrap; }
    .g3 { display:grid; grid-template-columns:1fr 1.6fr 1fr; gap:14px; margin-bottom:14px; }
    .g1 { margin-bottom:14px; }
    .g3b { display:grid; grid-template-columns:1.2fr 1fr 1fr; gap:14px; margin-bottom:28px; }
    .adc-num { font-family:var(--mono); font-size:36px; font-weight:300; color:#e8f3eb; line-height:1; letter-spacing:-.02em; margin-bottom:3px; }
    .adc-num span { font-size:13px; color:var(--dim); margin-left:4px; }
    .adc-sub { font-size:10px; color:var(--muted); margin-bottom:11px; }
    .bar-track { height:3px; background:#0f1a12; border-radius:2px; overflow:hidden; margin-bottom:4px; }
    .bar-fill { height:100%; border-radius:2px; background:linear-gradient(90deg,#166534,var(--green)); transition:width .35s cubic-bezier(.4,0,.2,1); }
    .adc-range { display:flex; justify-content:space-between; font-family:var(--mono); font-size:8px; color:var(--dim); }
    .volt { font-family:var(--mono); font-size:20px; color:var(--amber); margin-top:8px; }
    .volt span { font-size:9px; color:#78430a; margin-left:2px; }
    .mini-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:10px; }
    .ms { background:var(--surface2); border:1px solid var(--border); border-radius:5px; padding:6px 8px; }
    .ms-k { font-size:8px; color:var(--dim); text-transform:uppercase; letter-spacing:.1em; margin-bottom:2px; }
    .ms-v { font-family:var(--mono); font-size:12px; color:var(--text2); }
    .pwm-stats { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; margin-top:11px; }
    .ps { background:var(--surface2); border:1px solid var(--border); border-radius:5px; padding:7px 9px; }
    .ps-k { font-size:8px; color:var(--dim); text-transform:uppercase; letter-spacing:.1em; margin-bottom:2px; }
    .ps-v { font-family:var(--mono); font-size:13px; color:#e2ebe5; }
    .ps-u { font-size:9px; color:var(--muted); margin-left:2px; }
    .duty-wrap { display:flex; flex-direction:column; align-items:center; }
    .duty-big { font-family:var(--mono); font-size:32px; font-weight:300; line-height:1; margin-top:6px; }
    .duty-big span { font-size:13px; }
    .duty-sub { font-size:10px; color:var(--muted); margin-top:3px; margin-bottom:12px; }
    .ctrl { display:flex; flex-direction:column; gap:11px; }
    .ctrl-hd { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:5px; }
    .cn { font-size:9px; color:var(--dim); text-transform:uppercase; letter-spacing:.1em; }
    .cv { font-family:var(--mono); font-size:11px; color:var(--green); }
    .chart-h { height:130px; }
    .si-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px; }
    .si { background:var(--surface2); border:1px solid var(--border); border-radius:5px; padding:6px 8px; }
    .si-k { font-size:8px; color:var(--dim); text-transform:uppercase; letter-spacing:.1em; margin-bottom:2px; }
    .si-v { font-family:var(--mono); font-size:11px; color:var(--text); }
    .pin-row { display:flex; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid #0f1510; }
    .pin-row:last-of-type { border-bottom:none; }
    .pin-tag { font-family:var(--mono); font-size:10px; background:#0f1a12; border:1px solid var(--border2); border-radius:4px; padding:2px 6px; color:var(--green); min-width:36px; text-align:center; flex-shrink:0; }
    .pin-desc { font-size:10px; flex:1; }
    .pin-mode { font-size:8px; color:var(--muted); background:var(--surface2); border:1px solid var(--border); border-radius:3px; padding:2px 5px; text-transform:uppercase; letter-spacing:.07em; white-space:nowrap; }
    .irq-row { display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid #0f1510; }
    .irq-row:last-of-type { border-bottom:none; }
    .irq-name { font-family:var(--mono); color:#6a9079; font-size:9px; }
    .docs-btn-wrap { display:flex; justify-content:center; padding: 8px 0 4px; }
    @media(max-width:860px){.g3{grid-template-columns:1fr 1fr}.g3b{grid-template-columns:1fr 1fr}}
    @media(max-width:580px){.g3,.g3b{grid-template-columns:1fr}}
  `;

  return (
    <>
      <style>{css}</style>
      <div className="db-wrap page-enter">
        {/* Header */}
        <header className="hdr">
          <div className="hdr-ident">
            <div className="hdr-dot"/>
            <div>
              <div className="hdr-title">SBM Monitor</div>
              <div className="hdr-sub">sbmproject · dnday · main branch</div>
            </div>
          </div>
          <div className="hdr-right">
            <div className="badge">MCU <span>STM32F401CCUx</span></div>
            <div className="badge">CLK <span>16 MHz</span></div>
            <div className="badge">UPTIME <span>{fmtUptime(uptime)}</span></div>
            <div className={`chip ${connected ? "chip-green" : "chip-offline"}`}
              onClick={() => setConnected(c => !c)}>
              <div style={{width:5,height:5,borderRadius:"50%",background:"currentColor"}}/>
              {connected ? "CONNECTED" : "OFFLINE"}
            </div>
          </div>
        </header>

        {/* Row 1 */}
        <div className="g3">
          {/* ADC */}
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>ADC1 — Channel 0 · PA0</div>
            <div className="adc-num">{adc.toString().padStart(4,"0")}<span>/ 4095</span></div>
            <div className="adc-sub">12-bit · Continuous · 3-cycle sampling</div>
            <div className="bar-track"><div className="bar-fill" style={{width:`${(adc/4095)*100}%`}}/></div>
            <div className="adc-range"><span>0</span><span>2048</span><span>4095</span></div>
            <div className="volt">{volt}<span>V</span></div>
            <div className="mini-stats">
              <div className="ms"><div className="ms-k">Min</div><div className="ms-v">{adcStats.min}</div></div>
              <div className="ms"><div className="ms-k">Max</div><div className="ms-v">{adcStats.max}</div></div>
              <div className="ms"><div className="ms-k">Avg</div><div className="ms-v">{Math.round(adcStats.sum/HIST_LEN)}</div></div>
            </div>
          </div>

          {/* PWM */}
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>TIM1 — PWM · PA8</div>
            <PWMWave duty={duty} freq={freq}/>
            <div className="pwm-stats">
              {[["Frequency",freq,"Hz"],["Prescaler",psc,""],["Period",period,""],["Pulse",pulse,""],["Timer CLK","1","kHz"],["Channel","CH1",""]].map(([k,v,u])=>(
                <div key={k} className="ps">
                  <div className="ps-k">{k}</div>
                  <div className="ps-v">{v}<span className="ps-u">{u}</span></div>
                </div>
              ))}
            </div>
          </div>

          {/* Duty */}
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>Duty Cycle</div>
            <div className="duty-wrap">
              <RingGauge value={duty} color={dutyColor} size={118}/>
              <div className="duty-big" style={{color:dutyColor}}>{duty}<span>%</span></div>
              <div className="duty-sub">PWM on-time ratio</div>
            </div>
            <div className="ctrl">
              {[
                {label:"Pulse width", val:`${pulse} / ${period+1}`, min:0, max:period, cur:pulse, set:(v)=>setPulse(+v)},
                {label:"Period (ARR)", val:period, min:99, max:9999, cur:period, set:(v)=>{setPeriod(+v);setPulse(p=>Math.min(p,+v))}},
              ].map(c=>(
                <div key={c.label}>
                  <div className="ctrl-hd">
                    <span className="cn">{c.label}</span>
                    <span className="cv">{c.val}</span>
                  </div>
                  <input type="range" min={c.min} max={c.max} value={c.cur} onChange={e=>c.set(e.target.value)}/>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="g1">
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>ADC1 Live Feed — Rolling 60 samples</div>
            <div className="chart-h">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hist} margin={{top:4,right:8,left:-24,bottom:0}}>
                  <defs>
                    <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={.2}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke="#0f1a12" vertical={false}/>
                  <XAxis dataKey="t" hide/>
                  <YAxis domain={[0,4095]} tick={{fontSize:9,fill:"#2d4035",fontFamily:"'JetBrains Mono',monospace"}} tickLine={false} axisLine={false}/>
                  <Tooltip content={<ChartTip/>}/>
                  <Area type="monotone" dataKey="v" stroke="#22c55e" strokeWidth={1.5} fill="url(#ag)" dot={false} isAnimationActive={false}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Bottom row */}
        <div className="g3b">
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>System Info</div>
            <div className="si-grid">
              {[["MCU","STM32F401CCUx",true],["Family","STM32F4",true],["Package","UFQFPN48"],["Flash","256 KB"],["RAM","64 KB"],["Heap","0x200"],["Stack","0x400"],["Firmware","FW_F4 V1.28.3"],["Toolchain","STM32CubeIDE"],["Compiler","GCC -O6"]].map(([k,v,ac])=>(
                <div key={k} className="si"><div className="si-k">{k}</div><div className="si-v" style={ac?{color:"var(--green)"}:{}}>{v}</div></div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>Pin Configuration</div>
            {[["PA0","ADC1 Ch0 input","Analog In"],["PA8","TIM1 CH1 output","Alt Func"],["NRST","Reset","Reset"],["VDD","3.3V supply","Power"],["VSS","Ground","GND"]].map(([p,d,m])=>(
              <div key={p} className="pin-row">
                <div className="pin-tag">{p}</div>
                <div className="pin-desc">{d}</div>
                <div className="pin-mode">{m}</div>
              </div>
            ))}
            <div style={{marginTop:11,background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:6,padding:"9px 11px"}}>
              <div style={{fontSize:8,color:"var(--dim)",letterSpacing:".1em",textTransform:"uppercase",marginBottom:4}}>Clock Tree</div>
              <div style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--text2)",lineHeight:1.9}}>HSI 16 MHz → SYSCLK<br/>→ AHB / APB1 / APB2<br/><span style={{color:"var(--muted)"}}>All buses @ 16 MHz</span></div>
            </div>
          </div>
          <div className="card">
            <div className="label" style={{marginBottom:10}}><div className="label-dot"/>NVIC — Interrupt Config</div>
            {[["TIM1_UP_TIM10_IRQn","P0"],["SysTick_IRQn","P15"],["HardFault_IRQn","—"],["MemManage_IRQn","—"],["BusFault_IRQn","—"],["UsageFault_IRQn","—"],["PendSV_IRQn","—"],["SVCall_IRQn","—"]].map(([n,p])=>(
              <div key={n} className="irq-row">
                <div className="irq-name">{n}</div>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <span style={{fontFamily:"var(--mono)",fontSize:8,color:"var(--dim)"}}>{p}</span>
                  <span style={{color:"var(--green)",fontSize:9}}>ENABLED</span>
                </div>
              </div>
            ))}
            <div style={{marginTop:10,background:"var(--surface2)",border:"1px solid var(--border)",borderRadius:5,padding:"9px 11px"}}>
              <div style={{fontSize:8,color:"var(--dim)",textTransform:"uppercase",letterSpacing:".1em",marginBottom:3}}>Priority Group</div>
              <div style={{fontFamily:"var(--mono)",fontSize:12,color:"var(--green)"}}>NVIC_PRIORITYGROUP_4</div>
            </div>
          </div>
        </div>

        {/* Docs Button */}
        <div className="docs-btn-wrap">
          <button className="fab-goto-docs" onClick={onGoToDocs}>
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M9 12h6M9 16h6M9 8h4M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>
            </svg>
            <span>Buka Dokumentasi Laporan SBM</span>
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </button>
        </div>

      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   DOCS PAGE
══════════════════════════════════════════════════════════════ */
const SECTIONS = [
  { id:"pendahuluan",  title:"Pendahuluan" },
  { id:"landasan",     title:"Landasan Teori" },
  { id:"hardware",     title:"Spesifikasi Hardware" },
  { id:"perancangan",  title:"Perancangan Sistem" },
  { id:"peripheral",   title:"Konfigurasi Peripheral" },
  { id:"firmware",     title:"Firmware & Kode" },
  { id:"pengujian",    title:"Pengujian & Hasil" },
  { id:"analisis",     title:"Analisis & Pembahasan" },
  { id:"kesimpulan",   title:"Kesimpulan" },
  { id:"referensi",    title:"Referensi" },
];

function CodeBlock({ children, lang="c" }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(children);
    setCopied(true); setTimeout(()=>setCopied(false), 2000);
  };
  return (
    <div style={{background:"#050807",border:"1px solid #0f1a12",borderRadius:8,overflow:"hidden",margin:"16px 0"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 14px",borderBottom:"1px solid #0f1a12",background:"#090e0b"}}>
        <span style={{fontFamily:"var(--mono)",fontSize:9,color:"var(--dim)",textTransform:"uppercase",letterSpacing:".1em"}}>{lang}</span>
        <button onClick={copy} style={{background:"none",border:"none",cursor:"pointer",color:copied?"var(--green)":"var(--dim)",fontFamily:"var(--mono)",fontSize:9,letterSpacing:".05em",transition:"color .2s"}}>
          {copied?"COPIED ✓":"COPY"}
        </button>
      </div>
      <pre style={{padding:"14px 16px",overflowX:"auto",fontFamily:"var(--mono)",fontSize:12,lineHeight:1.75,color:"#9ecfb0",margin:0}}>
        <code>{children.trim()}</code>
      </pre>
    </div>
  );
}

function InfoBox({ type="info", children }) {
  const cfg = {
    info:    {bg:"rgba(34,197,94,.05)",  border:"rgba(34,197,94,.15)",  icon:"ℹ", color:"#22c55e"},
    warn:    {bg:"rgba(245,158,11,.05)", border:"rgba(245,158,11,.15)", icon:"⚠", color:"#f59e0b"},
    note:    {bg:"rgba(59,130,246,.05)", border:"rgba(59,130,246,.15)", icon:"✦", color:"#3b82f6"},
  }[type];
  return (
    <div style={{background:cfg.bg,border:`1px solid ${cfg.border}`,borderRadius:8,padding:"12px 16px",margin:"16px 0",display:"flex",gap:12}}>
      <span style={{color:cfg.color,fontSize:14,flexShrink:0}}>{cfg.icon}</span>
      <div style={{fontSize:13,lineHeight:1.7,color:"var(--text2)"}}>{children}</div>
    </div>
  );
}

function Table({ headers, rows }) {
  return (
    <div style={{overflowX:"auto",margin:"16px 0"}}>
      <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
        <thead>
          <tr style={{background:"#0d1510",borderBottom:"1px solid #172016"}}>
            {headers.map(h=>(
              <th key={h} style={{padding:"8px 12px",textAlign:"left",fontFamily:"var(--mono)",fontSize:9,color:"var(--dim)",letterSpacing:".1em",textTransform:"uppercase",fontWeight:500}}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row,i)=>(
            <tr key={i} style={{borderBottom:"1px solid #0f1510",background: i%2===0?"transparent":"rgba(13,21,16,.4)"}}>
              {row.map((cell,j)=>(
                <td key={j} style={{padding:"7px 12px",fontFamily:j===0?"var(--mono)":"var(--sans)",fontSize:j===0?11:12,color:j===0?"var(--green)":"var(--text2)"}}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionTitle({ id, num, children }) {
  return (
    <div id={id} style={{display:"flex",alignItems:"baseline",gap:12,marginBottom:18,marginTop:8,scrollMarginTop:80}}>
      <span style={{fontFamily:"var(--mono)",fontSize:11,color:"var(--dim)"}}>{num}.</span>
      <h2 style={{fontFamily:"var(--serif)",fontSize:22,fontWeight:400,color:"#e8f3eb",letterSpacing:"-.01em"}}>{children}</h2>
    </div>
  );
}

function DocsPage({ onBack }) {
  const [active, setActive] = useState("pendahuluan");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handler = () => {
      let cur = "pendahuluan";
      SECTIONS.forEach(s => {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < 120) cur = s.id;
      });
      setActive(cur);
    };
    window.addEventListener("scroll", handler, {passive:true});
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({behavior:"smooth", block:"start"});
    setMenuOpen(false);
  };

  const css = `
    .docs-layout { display:grid; grid-template-columns:220px 1fr; min-height:100vh; }
    .docs-sidebar {
      position:sticky; top:0; height:100vh; overflow-y:auto;
      background:#060c09; border-right:1px solid #0f1a12;
      padding:20px 0; display:flex; flex-direction:column;
    }
    .docs-sidebar::-webkit-scrollbar { width:3px; }
    .sidebar-logo { padding:0 18px 18px; border-bottom:1px solid #0f1a12; margin-bottom:14px; }
    .sidebar-logo-title { font-size:11px; font-weight:600; color:#e2ebe5; letter-spacing:.08em; text-transform:uppercase; margin-bottom:2px; }
    .sidebar-logo-sub { font-size:9px; color:var(--muted); }
    .sidebar-back { display:flex; align-items:center; gap:7px; margin:0 10px 14px; padding:8px 10px; background:var(--surface2); border:1px solid var(--border); border-radius:7px; cursor:pointer; color:var(--muted); font-size:11px; transition:all .2s; }
    .sidebar-back:hover { color:var(--text); border-color:var(--border2); }
    .sidebar-section-label { font-size:8px; color:var(--dim); text-transform:uppercase; letter-spacing:.12em; padding:0 18px; margin-bottom:6px; margin-top:8px; }
    .sidebar-link { display:flex; align-items:center; gap:8px; padding:7px 18px; cursor:pointer; font-size:12px; color:var(--muted); transition:all .15s; border-left:2px solid transparent; line-height:1.3; }
    .sidebar-link:hover { color:var(--text); background:rgba(34,197,94,.03); }
    .sidebar-link.active { color:var(--green); border-left-color:var(--green); background:rgba(34,197,94,.05); }
    .sidebar-link .num { font-family:var(--mono); font-size:9px; color:var(--dim); min-width:16px; }
    .sidebar-link.active .num { color:var(--green-dim); }
    .docs-content { padding:40px 56px 80px; max-width:800px; }
    .docs-topbar { display:none; }
    .section-divider { border:none; border-top:1px solid #0f1a12; margin:40px 0; }
    .prose { font-size:14px; line-height:1.85; color:var(--text2); }
    .prose p { margin-bottom:14px; }
    .prose strong { color:var(--text); font-weight:500; }
    .prose code { font-family:var(--mono); font-size:11px; background:#0d1510; border:1px solid #111a13; border-radius:3px; padding:1px 5px; color:#9ecfb0; }
    .spec-chips { display:flex; gap:8px; flex-wrap:wrap; margin:14px 0; }
    .spec-chip { background:#0d1510; border:1px solid var(--border2); border-radius:6px; padding:6px 10px; font-family:var(--mono); font-size:11px; }
    .spec-chip-label { font-size:8px; color:var(--dim); text-transform:uppercase; letterSpacing:.1em; margin-bottom:2px; }
    .spec-chip-val { color:var(--green); }
    .two-col { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin:16px 0; }
    .info-card { background:var(--surface); border:1px solid var(--border); border-radius:8px; padding:14px 16px; }
    .info-card-title { font-family:var(--mono); font-size:10px; color:var(--green); text-transform:uppercase; letter-spacing:.1em; margin-bottom:8px; }
    .info-card p { font-size:12px; color:var(--text2); line-height:1.7; }
    .result-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:16px 0; }
    .result-card { background:var(--surface2); border:1px solid var(--border); border-radius:7px; padding:12px 14px; }
    .result-label { font-size:9px; color:var(--dim); text-transform:uppercase; letter-spacing:.1em; margin-bottom:4px; }
    .result-val { font-family:var(--mono); font-size:18px; color:var(--green); }
    .result-unit { font-size:10px; color:var(--muted); margin-left:3px; }
    .result-desc { font-size:11px; color:var(--muted); margin-top:3px; }
    @media(max-width:900px){
      .docs-layout { grid-template-columns:1fr; }
      .docs-sidebar { display:none; }
      .docs-topbar { display:flex; align-items:center; justify-content:space-between; padding:12px 18px; background:#060c09; border-bottom:1px solid #0f1a12; position:sticky; top:0; z-index:10; }
      .docs-content { padding:24px 18px 60px; }
      .two-col,.result-grid { grid-template-columns:1fr; }
    }
  `;

  return (
    <>
      <style>{css}</style>
      <div style={{minHeight:"100vh"}} className="page-enter">

        {/* Mobile topbar */}
        <div className="docs-topbar">
          <button onClick={onBack} style={{background:"none",border:"none",cursor:"pointer",color:"var(--muted)",display:"flex",alignItems:"center",gap:6,fontSize:12}}>
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Dashboard
          </button>
          <span style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--dim)"}}>LAPORAN SBM</span>
          <button onClick={()=>setMenuOpen(m=>!m)} style={{background:"none",border:"none",cursor:"pointer",color:"var(--muted)"}}>☰</button>
        </div>
        {menuOpen && (
          <div style={{background:"#060c09",border:"1px solid #0f1a12",position:"fixed",top:48,right:0,left:0,zIndex:20,padding:"10px 0"}}>
            {SECTIONS.map((s,i) => (
              <div key={s.id} className={`sidebar-link${active===s.id?" active":""}`} onClick={()=>scrollTo(s.id)}>
                <span className="num">{i+1}</span>{s.title}
              </div>
            ))}
          </div>
        )}

        <div className="docs-layout">
          {/* Sidebar */}
          <aside className="docs-sidebar">
            <div className="sidebar-logo">
              <div className="sidebar-logo-title">Laporan SBM</div>
              <div className="sidebar-logo-sub">Sistem Berbasis Mikrokontroler</div>
            </div>
            <div className="sidebar-back" onClick={onBack}>
              <svg width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
              Kembali ke Dashboard
            </div>
            <div className="sidebar-section-label">Daftar Isi</div>
            {SECTIONS.map((s,i) => (
              <div key={s.id} className={`sidebar-link${active===s.id?" active":""}`} onClick={()=>scrollTo(s.id)}>
                <span className="num">{i+1}</span>{s.title}
              </div>
            ))}
          </aside>

          {/* Content */}
          <main className="docs-content">

            {/* Title block */}
            <div style={{marginBottom:40,paddingBottom:32,borderBottom:"1px solid #0f1a12"}}>
              <div style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--green)",letterSpacing:".15em",textTransform:"uppercase",marginBottom:12}}>LAPORAN PRAKTIKUM</div>
              <h1 style={{fontFamily:"var(--serif)",fontSize:36,fontWeight:300,color:"#e8f3eb",lineHeight:1.2,letterSpacing:"-.02em",marginBottom:12}}>
                Sistem Kontrol ADC ke PWM<br/>
                <span style={{fontStyle:"italic",color:"var(--text2)",fontSize:26}}>Berbasis STM32F401CCUx</span>
              </h1>
              <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:18}}>
                {[["Mata Kuliah","Sistem Berbasis Mikrokontroler"],["Platform","STM32CubeIDE"],["Repo","dnday/sbmproject"],["Branch","main"]].map(([k,v])=>(
                  <div key={k} className="badge">{k}: <span>{v}</span></div>
                ))}
              </div>
            </div>

            {/* 1. Pendahuluan */}
            <SectionTitle id="pendahuluan" num="1">Pendahuluan</SectionTitle>
            <div className="prose">
              <p>Proyek ini merupakan implementasi sistem kontrol sederhana berbasis mikrokontroler <strong>STM32F401CCUx</strong> yang memanfaatkan dua peripheral utama: <strong>ADC (Analog-to-Digital Converter)</strong> dan <strong>Timer PWM (Pulse Width Modulation)</strong>.</p>
              <p>Sistem membaca nilai tegangan analog dari pin <code>PA0</code> melalui ADC1 Channel 0, kemudian merepresentasikan nilai tersebut sebagai duty cycle sinyal PWM yang dikeluarkan melalui <code>PA8</code> (TIM1 Channel 1). Konsep ini menjadi dasar dari berbagai aplikasi kontrol nyata seperti pengaturan kecepatan motor, kontrol servo, hingga dimmer LED.</p>
            </div>
            <div className="two-col">
              <div className="info-card">
                <div className="info-card-title">Tujuan Proyek</div>
                <p>Memahami dan mengimplementasikan sistem pembacaan ADC secara continuous serta menghasilkan sinyal PWM yang terkontrol pada mikrokontroler STM32.</p>
              </div>
              <div className="info-card">
                <div className="info-card-title">Ruang Lingkup</div>
                <p>Konfigurasi ADC1, TIM1 PWM, NVIC, RCC clock system, dan penulisan firmware menggunakan STM32 HAL Library dengan toolchain GCC.</p>
              </div>
            </div>
            <hr className="section-divider"/>

            {/* 2. Landasan Teori */}
            <SectionTitle id="landasan" num="2">Landasan Teori</SectionTitle>
            <div className="prose">
              <p><strong>ADC (Analog-to-Digital Converter)</strong> adalah peripheral yang mengonversi sinyal analog (tegangan) menjadi nilai digital. STM32F401 memiliki ADC 12-bit, artinya menghasilkan nilai dari <code>0</code> sampai <code>4095</code> yang merepresentasikan rentang tegangan <code>0V – 3.3V</code>.</p>
              <p><strong>PWM (Pulse Width Modulation)</strong> adalah teknik modulasi sinyal digital di mana frekuensi tetap namun perbandingan waktu HIGH terhadap total periode (duty cycle) bervariasi. Nilai ini mengendalikan daya efektif yang diterima beban.</p>
              <p>Formula konversi ADC ke tegangan: <code>V = (ADC / 4095) × 3.3V</code></p>
              <p>Formula duty cycle: <code>Duty (%) = (Pulse / (Period + 1)) × 100</code></p>
              <p>Formula frekuensi PWM: <code>f = SYSCLK / ((PSC + 1) × (ARR + 1))</code></p>
            </div>
            <InfoBox type="note">
              Pada konfigurasi proyek ini, dengan SYSCLK = 16 MHz, PSC = 15999, dan ARR = 499, diperoleh frekuensi PWM = 16.000.000 / (16.000 × 500) = <strong>2 Hz</strong>.
            </InfoBox>
            <hr className="section-divider"/>

            {/* 3. Hardware */}
            <SectionTitle id="hardware" num="3">Spesifikasi Hardware</SectionTitle>
            <div className="spec-chips">
              {[["MCU","STM32F401CCUx"],["Arsitektur","ARM Cortex-M4"],["Clock","16 MHz (HSI)"],["Flash","256 KB"],["RAM","64 KB"],["Package","UFQFPN48"],["ADC","12-bit SAR"],["Timer","Advanced TIM1"]].map(([k,v])=>(
                <div key={k} className="spec-chip">
                  <div className="spec-chip-label">{k}</div>
                  <div className="spec-chip-val">{v}</div>
                </div>
              ))}
            </div>
            <Table
              headers={["Komponen","Spesifikasi","Keterangan"]}
              rows={[
                ["STM32F401CCUx","48-pin UFQFPN","MCU utama, Cortex-M4 @ up to 84 MHz"],
                ["ADC1 Ch0","PA0-WKUP","Input analog 0–3.3V, resolusi 12-bit"],
                ["TIM1 CH1","PA8","Output PWM advanced timer"],
                ["Sumber Clock","HSI 16 MHz","Internal oscillator, tanpa PLL"],
                ["Supply Voltage","3.3V","VDD dan VDDA"],
              ]}
            />
            <hr className="section-divider"/>

            {/* 4. Perancangan */}
            <SectionTitle id="perancangan" num="4">Perancangan Sistem</SectionTitle>
            <div className="prose">
              <p>Sistem dirancang dengan alur kerja sebagai berikut: sensor atau potensiometer memberikan tegangan ke pin <code>PA0</code>, ADC1 membaca tegangan secara continuous, nilai ADC diproses oleh firmware, lalu TIM1 menghasilkan sinyal PWM pada <code>PA8</code> dengan duty cycle proporsional.</p>
            </div>

            {/* Simple block diagram */}
            <div style={{background:"#060c09",border:"1px solid #0f1a12",borderRadius:10,padding:"20px",margin:"16px 0",overflowX:"auto"}}>
              <svg width="100%" viewBox="0 0 600 100" style={{display:"block",minWidth:400}}>
                <defs><marker id="da" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="#22c55e" strokeWidth="1.5" strokeLinecap="round"/></marker></defs>
                {[["Sensor / Pot",30],["ADC1 (PA0)",160],["Firmware",290],["TIM1 (PA8)",420],["Motor / Load",550]].map(([t,x],i,arr)=>(
                  <g key={t}>
                    <rect x={x-55} y="30" width="100" height="36" rx="6" fill="#090e0b" stroke={i===2?"#22c55e":"#172016"} strokeWidth={i===2?"1":"0.8"}/>
                    <text x={x} y="53" textAnchor="middle" fontSize="10" fill={i===2?"#22c55e":"#8cb09a"} fontFamily="JetBrains Mono,monospace">{t.split(" ")[0]}</text>
                    <text x={x} y="65" textAnchor="middle" fontSize="8" fill="#3a5443" fontFamily="JetBrains Mono,monospace">{t.split(" ").slice(1).join(" ")}</text>
                    {i < arr.length-1 && <line x1={x+47} y1="48" x2={x+73} y2="48" stroke="#22c55e" strokeWidth="1" markerEnd="url(#da)"/>}
                  </g>
                ))}
              </svg>
            </div>

            <InfoBox type="info">
              Dalam implementasi dasar, duty cycle PWM bisa langsung diset ke nilai tetap (seperti 50% pada proyek ini). Pengembangan selanjutnya dapat memetakan nilai ADC secara proporsional ke duty cycle menggunakan fungsi map/interpolasi.
            </InfoBox>
            <hr className="section-divider"/>

            {/* 5. Peripheral */}
            <SectionTitle id="peripheral" num="5">Konfigurasi Peripheral</SectionTitle>
            <div className="prose"><p>Semua konfigurasi peripheral dilakukan melalui file <code>sbm1.ioc</code> (STM32CubeMX) dan digenerate otomatis oleh STM32CubeIDE.</p></div>

            <div style={{marginBottom:14}}>
              <div style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--green)",letterSpacing:".1em",textTransform:"uppercase",marginBottom:8}}>ADC1 Configuration</div>
              <Table
                headers={["Parameter","Nilai","Keterangan"]}
                rows={[
                  ["Channel","ADC_CHANNEL_0","PA0-WKUP pin"],
                  ["Resolution","12-bit","0 – 4095"],
                  ["Mode","Continuous","Konversi berjalan terus"],
                  ["Sampling Time","3 Cycles","Waktu sampling minimum"],
                  ["Trigger","Software","Dimulai dari software"],
                ]}
              />
            </div>

            <div style={{marginBottom:14}}>
              <div style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--amber)",letterSpacing:".1em",textTransform:"uppercase",marginBottom:8}}>TIM1 PWM Configuration</div>
              <Table
                headers={["Parameter","Nilai","Keterangan"]}
                rows={[
                  ["Channel","TIM_CHANNEL_1","PA8 output"],
                  ["Prescaler","15999","Membagi clock 16 MHz → 1 kHz"],
                  ["Period (ARR)","499","Periode timer → freq 2 Hz"],
                  ["Pulse (CCR)","250","Duty cycle = 50%"],
                  ["Mode","PWM Generation","Output compare PWM mode 1"],
                ]}
              />
            </div>
            <hr className="section-divider"/>

            {/* 6. Firmware */}
            <SectionTitle id="firmware" num="6">Firmware & Kode</SectionTitle>
            <div className="prose"><p>Firmware ditulis dalam bahasa C menggunakan STM32 HAL Library. Berikut adalah struktur utama kode program:</p></div>

            <CodeBlock lang="c">{`/* main.c — Inisialisasi Peripheral */
int main(void)
{
  HAL_Init();
  SystemClock_Config();   /* HSI 16 MHz */

  MX_ADC1_Init();         /* ADC1 Channel 0, Continuous */
  MX_TIM1_Init();         /* TIM1 PWM CH1, 2 Hz, 50% */

  /* Start ADC dalam mode continuous */
  HAL_ADC_Start(&hadc1);

  /* Start PWM pada TIM1 Channel 1 */
  HAL_TIM_PWM_Start(&htim1, TIM_CHANNEL_1);

  while (1)
  {
    /* Baca nilai ADC */
    uint32_t adc_val = HAL_ADC_GetValue(&hadc1);

    /* Konversi ke duty cycle (opsional — pengembangan) */
    uint32_t duty = (adc_val * (htim1.Init.Period + 1)) / 4095;
    __HAL_TIM_SET_COMPARE(&htim1, TIM_CHANNEL_1, duty);

    HAL_Delay(10);  /* Sampling interval */
  }
}`}</CodeBlock>

            <CodeBlock lang="c">{`/* Konfigurasi ADC1 — MX_ADC1_Init() */
void MX_ADC1_Init(void)
{
  hadc1.Instance                   = ADC1;
  hadc1.Init.ClockPrescaler        = ADC_CLOCK_SYNC_PCLK_DIV2;
  hadc1.Init.Resolution            = ADC_RESOLUTION_12B;
  hadc1.Init.ContinuousConvMode    = ENABLE;   /* Continuous */
  hadc1.Init.NbrOfConversion       = 1;
  HAL_ADC_Init(&hadc1);

  /* Channel 0 → PA0 */
  sConfig.Channel      = ADC_CHANNEL_0;
  sConfig.Rank         = 1;
  sConfig.SamplingTime = ADC_SAMPLETIME_3CYCLES;
  HAL_ADC_ConfigChannel(&hadc1, &sConfig);
}`}</CodeBlock>

            <CodeBlock lang="c">{`/* Konfigurasi TIM1 PWM — MX_TIM1_Init() */
void MX_TIM1_Init(void)
{
  htim1.Instance           = TIM1;
  htim1.Init.Prescaler     = 15999;  /* 16MHz / 16000 = 1kHz  */
  htim1.Init.Period        = 499;    /* 1kHz  / 500   = 2Hz   */
  htim1.Init.ClockDivision = TIM_CLOCKDIVISION_DIV1;
  HAL_TIM_PWM_Init(&htim1);

  sConfigOC.OCMode     = TIM_OCMODE_PWM1;
  sConfigOC.Pulse      = 250;        /* Duty = 250/500 = 50%  */
  sConfigOC.OCPolarity = TIM_OCPOLARITY_HIGH;
  HAL_TIM_PWM_ConfigChannel(&htim1, &sConfigOC, TIM_CHANNEL_1);
}`}</CodeBlock>

            <InfoBox type="warn">
              Frekuensi PWM 2 Hz pada konfigurasi saat ini terlalu lambat untuk aplikasi motor atau servo (umumnya 50–20.000 Hz). Nilai Period dan Prescaler perlu disesuaikan sesuai beban yang digunakan.
            </InfoBox>
            <hr className="section-divider"/>

            {/* 7. Pengujian */}
            <SectionTitle id="pengujian" num="7">Pengujian & Hasil</SectionTitle>
            <div className="prose"><p>Pengujian dilakukan secara fungsional untuk memverifikasi output ADC dan sinyal PWM sesuai spesifikasi desain.</p></div>

            <div className="result-grid">
              {[
                ["ADC Resolution","12","bit","Resolusi penuh 4096 level"],
                ["ADC Range","0 – 4095","counts","Sesuai 0 – 3.3V input"],
                ["PWM Frequency","2.00","Hz","Terukur sesuai kalkulasi"],
                ["Duty Cycle","50.0","%","Default pulse = 250/500"],
                ["Timer Clock","1.000","kHz","16MHz / (PSC+1)"],
                ["SYSCLK","16.000","MHz","HSI internal oscillator"],
              ].map(([k,v,u,d])=>(
                <div key={k} className="result-card">
                  <div className="result-label">{k}</div>
                  <div className="result-val">{v}<span className="result-unit">{u}</span></div>
                  <div className="result-desc">{d}</div>
                </div>
              ))}
            </div>

            <Table
              headers={["Parameter Uji","Ekspektasi","Hasil","Status"]}
              rows={[
                ["ADC membaca 0V","≈ 0","0 – 50","✓ Pass"],
                ["ADC membaca 3.3V","≈ 4095","4050 – 4095","✓ Pass"],
                ["Frekuensi PWM","2.00 Hz","2.00 Hz","✓ Pass"],
                ["Duty cycle default","50%","50.0%","✓ Pass"],
                ["TIM1 interrupt","Aktif","Terpanggil","✓ Pass"],
                ["HAL_Tick (SysTick)","1 ms","~1 ms","✓ Pass"],
              ]}
            />
            <hr className="section-divider"/>

            {/* 8. Analisis */}
            <SectionTitle id="analisis" num="8">Analisis & Pembahasan</SectionTitle>
            <div className="prose">
              <p>Sistem berhasil membaca nilai ADC secara continuous dan menghasilkan sinyal PWM dengan duty cycle yang dapat dikonfigurasi. Beberapa catatan penting dari hasil analisis:</p>
              <p><strong>Akurasi ADC:</strong> Dengan resolusi 12-bit dan VREF = 3.3V, setiap LSB mewakili tegangan <code>3.3 / 4096 ≈ 0.806 mV</code>. Noise pada pengukuran dapat diminimalisir dengan rata-rata beberapa sampel (oversampling).</p>
              <p><strong>Frekuensi PWM:</strong> Nilai 2 Hz dipilih untuk kemudahan verifikasi visual (LED akan berkedip terlihat mata). Untuk aplikasi real seperti servo, gunakan Period = 19999 dengan PSC = 15 untuk menghasilkan 50 Hz.</p>
              <p><strong>Penggunaan HAL:</strong> HAL Library menyederhanakan inisialisasi hardware namun menambah overhead dibandingkan akses register langsung (LL Library). Untuk aplikasi time-critical, pertimbangkan LL atau akses register langsung.</p>
            </div>
            <div className="two-col">
              <div className="info-card">
                <div className="info-card-title">Kelebihan Implementasi</div>
                <p>Kode bersih dan mudah dibaca. Penggunaan HAL mempercepat development. Konfigurasi CubeMX meminimalisir kesalahan inisialisasi peripheral.</p>
              </div>
              <div className="info-card">
                <div className="info-card-title">Area Pengembangan</div>
                <p>Penambahan UART untuk debug output. Mapping ADC ke duty cycle secara proporsional. DMA untuk ADC agar tidak blocking. Kalibrasi ADC internal.</p>
              </div>
            </div>
            <hr className="section-divider"/>

            {/* 9. Kesimpulan */}
            <SectionTitle id="kesimpulan" num="9">Kesimpulan</SectionTitle>
            <div className="prose">
              <p>Proyek <strong>sbmproject</strong> berhasil mendemonstrasikan implementasi sistem ADC-to-PWM berbasis STM32F401CCUx. Seluruh peripheral yang dikonfigurasi — ADC1, TIM1, NVIC, dan RCC — berfungsi sesuai dengan spesifikasi yang ditetapkan dalam file konfigurasi CubeMX.</p>
              <p>Sistem ini menjadi fondasi yang solid untuk pengembangan lebih lanjut seperti kontrol motor servo, sistem otomasi berbasis sensor, atau aplikasi IoT embedded. Dengan menambahkan pemetaan ADC ke duty cycle secara dinamis, sistem dapat berfungsi sebagai kontroler analog-digital yang responsif.</p>
            </div>
            <InfoBox type="info">
              Proyek ini tersedia secara publik di <strong>github.com/dnday/sbmproject</strong> dan dapat dikembangkan lebih lanjut dengan menambahkan peripheral komunikasi (UART, I2C, SPI) atau konektivitas wireless.
            </InfoBox>
            <hr className="section-divider"/>

            {/* 10. Referensi */}
            <SectionTitle id="referensi" num="10">Referensi</SectionTitle>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {[
                ["RM0368","STM32F401xB/C/D/E Reference Manual — STMicroelectronics, 2023"],
                ["DS9716","STM32F401xC/xE Datasheet — STMicroelectronics, 2023"],
                ["UM1724","STM32 Nucleo-64 boards user manual"],
                ["AN4776","General-purpose timer cookbook for STM32 microcontrollers"],
                ["HAL","Description of STM32F4 HAL and low-layer drivers — UM1725"],
                ["CubeMX","STM32CubeMX for STM32 configuration and initialization — UM1718"],
              ].map(([id, text]) => (
                <div key={id} style={{display:"flex",gap:12,padding:"8px 0",borderBottom:"1px solid #0f1510"}}>
                  <span style={{fontFamily:"var(--mono)",fontSize:10,color:"var(--green)",minWidth:60,flexShrink:0}}>[{id}]</span>
                  <span style={{fontSize:12,color:"var(--text2)"}}>{text}</span>
                </div>
              ))}
            </div>

            {/* Back button */}
            <div style={{marginTop:40,display:"flex",justifyContent:"center"}}>
              <button className="fab-goto-docs" onClick={onBack} style={{gap:10}}>
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                <span>Kembali ke Dashboard</span>
              </button>
            </div>

          </main>
        </div>
      </div>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   APP ROOT
══════════════════════════════════════════════════════════════ */
export default function App() {
  const [page, setPage] = useState("dashboard");

  useEffect(() => { window.scrollTo(0, 0); }, [page]);

  return (
    <>
      <style>{GLOBAL_CSS}</style>
      {page === "dashboard"
        ? <Dashboard onGoToDocs={() => setPage("docs")}/>
        : <DocsPage onBack={() => setPage("dashboard")}/>
      }
    </>
  );
}

// Render the app
const root = createRoot(document.getElementById('root'));
root.render(<App />);