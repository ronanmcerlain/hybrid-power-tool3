import React, { useState, useEffect, useRef } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, ComposedChart, ReferenceLine } from "recharts";
import { Sun, Battery, Zap, AlertTriangle, Download, Upload, ChevronDown, ChevronRight, Settings, DollarSign, BarChart3, FileText, Fuel, Leaf, TrendingUp, Info, Share2, Save } from "lucide-react";

import {
  runQuick, defaultConfig, defaultThermalOverrides, monthlyIrradiance, CURVE_LOADS,
  LOCATIONS, LOAD_PATTERNS, THERMAL_MODELS, BATTERY_TYPES, PV_TYPES, TRACKING,
} from "./engine/index.js";
import { saveLocal, loadLocal, shareUrl, fromLocation, exportFile, importFile } from "./state/projectFile.js";

const fmtK = (v) => { const a = Math.abs(v), sg = v < 0 ? '-' : ''; return a >= 1e6 ? sg + '$' + (a/1e6).toFixed(1) + 'M' : a >= 1e3 ? sg + '$' + (a/1e3).toFixed(0) + 'K' : sg + '$' + Math.round(a); };
const fmtN = (v) => typeof v === 'number' ? v.toLocaleString('en-AU') : v;
const C = { solar:'#f59e0b', battery:'#3b82f6', diesel:'#ef4444', load:'#10b981', card:'#1e293b' };

const inp = { background:'#0f172a', border:'1px solid #334155', borderRadius:6, color:'#f1f5f9', padding:'6px 8px', fontSize:13, width:'100%' };
const sel = { ...inp };

function Collapsible({ title, icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ borderRadius:10, border:'1px solid #334155', overflow:'hidden', background:C.card, marginBottom:12 }}>
      <button onClick={()=>setOpen(!open)} style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 18px', background:'none', border:'none', color:'#e2e8f0', cursor:'pointer', fontSize:14, fontWeight:600 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>{icon}{title}</div>
        {open ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}
      </button>
      {open && <div style={{ padding:'4px 18px 18px' }}>{children}</div>}
    </div>
  );
}

function Stat({ label, value, sub, color='#10b981' }) {
  return (
    <div style={{ background:'#0f172a', borderRadius:10, padding:'14px 16px', border:`1px solid ${color}44` }}>
      <div style={{ fontSize:20, fontWeight:700, color, fontFamily:'monospace' }}>{value}</div>
      <div style={{ fontSize:12, color:'#94a3b8', marginTop:2 }}>{label}</div>
      {sub && <div style={{ fontSize:11, color:'#64748b', marginTop:2 }}>{sub}</div>}
    </div>
  );
}

function TooltipHint({ text }) {
  const [show, setShow] = useState(false);
  return (
    <span style={{ position:'relative', display:'inline-block', marginLeft:4 }}>
      <Info size={12} style={{ color:'#475569', cursor:'help', verticalAlign:'middle' }} onMouseEnter={()=>setShow(true)} onMouseLeave={()=>setShow(false)}/>
      {show && <span style={{ position:'absolute', zIndex:99, background:'#1e293b', border:'1px solid #475569', color:'#cbd5e1', fontSize:11, borderRadius:6, padding:'8px 10px', width:220, top:-4, left:18, boxShadow:'0 4px 20px #000', whiteSpace:'normal' }}>{text}</span>}
    </span>
  );
}

function IF({ label, value, onChange, unit, hint, step, min, max }) {
  return (
    <div style={{ marginBottom:10 }}>
      <label style={{ fontSize:11, color:'#94a3b8', display:'flex', alignItems:'center', marginBottom:3 }}>{label}{hint && <TooltipHint text={hint}/>}</label>
      <div style={{ display:'flex', alignItems:'center', gap:4 }}>
        <input type="number" value={value} onChange={onChange} step={step} min={min} max={max} style={{ ...inp, flex:1 }}/>
        {unit && <span style={{ fontSize:11, color:'#64748b', whiteSpace:'nowrap' }}>{unit}</span>}
      </div>
    </div>
  );
}

const g = (cols, gap=10) => ({ display:'grid', gridTemplateColumns:`repeat(${cols},1fr)`, gap });
const btnStyle = (on) => ({ padding:'5px 10px', borderRadius:6, border:'none', cursor:'pointer', fontSize:11, fontWeight:500, background:on?'#059669':'#1e293b', color:on?'#fff':'#94a3b8', marginRight:4, marginBottom:4 });
const ttStyle = { background:'#0f172a', border:'1px solid #334155', borderRadius:8 };


// Interactive part-load curve: chart with draggable dots + editable table
function PartLoadCurve({ curve, setCurve, fuelUnit }) {
  const chartRef = useRef(null);
  const [dragging, setDragging] = useState(null); // index being dragged

  const chartData = CURVE_LOADS.map((pct, i) => ({ load: pct + '%', sfc: curve[i] }));

  // Fine-grained interpolated line (every 5%)
  const lineData = [];
  for (let p = 20; p <= 100; p += 5) {
    const idx = Math.min(3, Math.floor((p - 20) / 20));
    const lo = CURVE_LOADS[idx], hi = CURVE_LOADS[Math.min(4, idx + 1)];
    const t = lo === hi ? 0 : (p - lo) / (hi - lo);
    const sfc = curve[idx] + (curve[Math.min(4, idx + 1)] - curve[idx]) * t;
    lineData.push({ load: p + '%', sfc: parseFloat(sfc.toFixed(4)) });
  }

  const updatePoint = (i, val) => {
    const v = Math.max(0.1, Math.min(1.0, parseFloat(val) || curve[i]));
    const next = [...curve]; next[i] = parseFloat(v.toFixed(4)); setCurve(next);
  };

  // Custom dot that responds to drag
  const DraggableDot = (props) => {
    const { cx, cy, index } = props;
    return (
      <circle
        cx={cx} cy={cy} r={7}
        fill={dragging === index ? '#fbbf24' : '#ef4444'}
        stroke="#fff" strokeWidth={2}
        style={{ cursor:'ns-resize', userSelect:'none' }}
        onMouseDown={e => { e.preventDefault(); setDragging(index); }}
      />
    );
  };

  useEffect(() => {
    if (dragging === null) return;
    const onMove = (e) => {
      const chart = chartRef.current;
      if (!chart) return;
      const rect = chart.getBoundingClientRect();
      // Chart inner area approx — recharts leaves ~10px top, ~25px bottom margin
      const chartH = rect.height - 35;
      const y = Math.max(0, Math.min(chartH, (e.clientY || e.touches?.[0]?.clientY) - rect.top - 10));
      // Map pixel y to SFC value — need to know domain
      const allV = curve;
      const minV = Math.min(...allV) * 0.85;
      const maxV = Math.max(...allV) * 1.15;
      const sfc = maxV - (y / chartH) * (maxV - minV);
      updatePoint(dragging, sfc);
    };
    const onUp = () => setDragging(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [dragging, curve]);

  const minV = Math.min(...curve) * 0.85;
  const maxV = Math.max(...curve) * 1.15;

  return (
    <div style={{ background:'#0f172a', borderRadius:8, padding:'14px 16px', marginTop:10 }}>
      <div style={{ fontSize:11, color:'#64748b', marginBottom:10 }}>
        Part-Load Fuel Consumption Curve ({fuelUnit}/kWh) — drag points or edit table below
      </div>

      {/* Chart */}
      <div ref={chartRef} style={{ userSelect:'none', touchAction:'none' }}>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={lineData} margin={{ top:10, right:16, bottom:4, left:0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b"/>
            <XAxis dataKey="load" tick={{ fill:'#64748b', fontSize:10 }}/>
            <YAxis domain={[minV, maxV]} tick={{ fill:'#64748b', fontSize:10 }} width={42}
              tickFormatter={v => v.toFixed(3)}/>
            <Tooltip contentStyle={ttStyle} formatter={v => [parseFloat(v).toFixed(4) + ' ' + fuelUnit + '/kWh', 'SFC']}/>
            {/* smooth interpolated line */}
            <Line dataKey="sfc" stroke="#ef444466" strokeWidth={2} dot={false} strokeDasharray="4 2"/>
          </LineChart>
        </ResponsiveContainer>
        {/* Overlay draggable dots using absolute positioned SVG over chart */}
        <div style={{ marginTop:-160, height:160, position:'relative', pointerEvents:'none' }}>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={chartData} margin={{ top:10, right:16, bottom:4, left:0 }}>
              <XAxis dataKey="load" tick={false} axisLine={false} tickLine={false}/>
              <YAxis domain={[minV, maxV]} tick={false} axisLine={false} tickLine={false} width={42}/>
              <Line dataKey="sfc" stroke="transparent" strokeWidth={0}
                dot={(props) => <DraggableDot {...props} index={props.index}/>}
                activeDot={false}
                style={{ pointerEvents:'all' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Editable table */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:6, marginTop:10 }}>
        {CURVE_LOADS.map((pct, i) => (
          <div key={pct} style={{ textAlign:'center' }}>
            <div style={{ fontSize:10, color:'#64748b', marginBottom:3 }}>{pct}% load</div>
            <input
              type="number" step="0.001" min="0.1" max="1.0"
              value={curve[i]}
              onChange={e => updatePoint(i, e.target.value)}
              style={{ ...inp, textAlign:'center', fontSize:12, padding:'5px 4px',
                borderColor: dragging === i ? '#fbbf24' : '#334155' }}
            />
            <div style={{ fontSize:9, color:'#475569', marginTop:2 }}>{fuelUnit}/kWh</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Editable service & efficiency fields for selected thermal model
function ThermalEditors({ overrides, setOverrides, model }) {
  const o = overrides;
  const field = (label, key, unit, hint, step='any') => (
    <div style={{ marginBottom:10 }}>
      <label style={{ fontSize:11, color:'#94a3b8', display:'flex', alignItems:'center', marginBottom:3 }}>
        {label}{hint && <TooltipHint text={hint}/>}
      </label>
      <div style={{ display:'flex', alignItems:'center', gap:4 }}>
        <input
          type="number" step={step} min="0"
          value={o[key]}
          onChange={e => setOverrides({ ...o, [key]: parseFloat(e.target.value) || 0 })}
          style={{ ...inp, flex:1 }}
        />
        {unit && <span style={{ fontSize:11, color:'#64748b', whiteSpace:'nowrap' }}>{unit}</span>}
      </div>
    </div>
  );
  return (
    <div style={{ background:'#0f172a', borderRadius:8, padding:'14px 16px', marginTop:10 }}>
      <div style={{ fontSize:11, color:'#64748b', marginBottom:12 }}>
        Efficiency &amp; Service Costs — editing overrides model defaults
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:10 }}>
        {field('CO₂ Factor',     'co2Factor',        `kg/${model.fuelUnit}`, 'CO₂ emissions per fuel unit', '0.01')}
        {field('O&M Cost',       'maintCost',        '$/kW/yr', 'Annualised maintenance cost used in financial model')}
        {field('Service Interval',    'serviceInterval',  'hr', 'Hours between scheduled minor services')}
        {field('Minor Service Cost',  'minorServiceCost', '$',  'Cost per minor service event')}
        {field('Overhaul Interval',   'overhaulInterval', 'hr', 'Hours between major overhauls')}
        {field('Major Overhaul Cost', 'majorServiceCost', '$',  'Cost per major overhaul')}
      </div>
      {model.notes && (
        <div style={{ marginTop:10, fontSize:11, color:'#64748b', fontStyle:'italic' }}>ℹ {model.notes}</div>
      )}
    </div>
  );
}

// ---- config ↔ UI view mapping ------------------------------------------------
// The UI keeps its v2.1 field names; these maps bind them to the engine Configuration.
const getPath = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
const ADV_MAP = {
  pr: 'pv.prBase', soiling: 'pv.soilingPct', mismatch: 'pv.mismatchPct', inverterEff: 'pv.inverterEffPct', dcacRatio: 'pv.dcacRatio',
  minPV: 'pv.minKWp', maxPV: 'pv.maxKWp', hours: 'battery.hours', crate: 'battery.cRate', minBatt: 'battery.minKWh', maxBatt: 'battery.maxKWh',
  maxPow: 'battery.maxKW', battChargeSrc: 'battery.chargeSource', battReplacementYear: 'battery.calendarLifeYr', replCostPct: 'battery.replacementCostPct',
  renewDays: 'targets.renewDays', dfStart: 'targets.dfStart', dfEnd: 'targets.dfEnd',
  dieselSize: 'thermal.setSizeKW', dieselQty: 'thermal.qty', autoSize: 'thermal.autoSize', dieselMinLoad: 'thermal.minLoadPct',
  spinningResvPct: 'thermal.spinningReservePct', maintBasis: 'thermal.maintBasis',
};
const COSTS_MAP = { pv: 'costs.pv', batt: 'costs.batt', diesel: 'costs.diesel', fuel: 'costs.fuel', bos: 'costs.bosPct', epc: 'costs.epcPct', land: 'costs.land' };
const OPEX_MAP = {
  pvOM: 'opex.pvOM', battOM: 'opex.battOM', dieselOM: 'opex.dieselOM', dieselOMauto: 'opex.dieselOMauto', insurance: 'opex.insurancePct',
  siteManagement: 'opex.siteManagement', networkFees: 'opex.networkFees', spares: 'opex.spares', envCompliance: 'opex.envCompliance',
  waterChem: 'opex.waterChem', remoteMonitoring: 'opex.remoteMonitoring',
};
const FIN_MAP = {
  fuelEsc: 'finance.fuelEscPct', discount: 'finance.discountPct', projectLife: 'finance.projectLifeYr', inflationRate: 'finance.inflationPct',
  baseCapexFactor: 'baseline.capexFactor', baseMaintFactor: 'baseline.maintFactor',
};
const viewOf = (cfg, map) => Object.fromEntries(Object.entries(map).map(([k, p]) => [k, getPath(cfg, p)]));
const CAPEX_FILL = { 'Solar PV': C.solar, Battery: C.battery, Thermal: C.diesel, BOS: '#8b5cf6', EPC: '#10b981', Land: '#64748b' };

export default function HybridPowerSizing() {
  const [cfg, setCfg]                 = useState(() => defaultConfig());
  const [results, setResults]         = useState(null);
  const [tab, setTab]                 = useState('config');
  const [subTab, setSubTab]           = useState('overview');
  const [warnings, setWarnings]       = useState([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [toast, setToast]             = useState('');
  const [activeSeason, setActiveSeason]   = useState(0);

  const showToast = (msg, dur=2500) => { setToast(msg); setTimeout(()=>setToast(''), dur); };

  // Immutable update of one or more config paths
  const patch = (pairs) => setCfg(prev => { const next = structuredClone(prev); for (const [p, v] of pairs) setPath(next, p, v); return next; });
  const setterFor = (map) => (obj) => patch(Object.entries(map).filter(([k]) => k in obj).map(([k, p]) => [p, obj[k]]));

  // v2.1-shaped views and setters used by the JSX below
  const loads = cfg.load.profile24, loadScale = cfg.load.loadScale, renewable = cfg.targets.renewablePct;
  const location = cfg.site, pvType = cfg.pv.typeIndex, tracking = cfg.pv.trackingIndex, battType = cfg.battery.typeIndex;
  const thermalModel = cfg.thermal.modelIndex, thermalOverrides = cfg.thermal.overrides, projectInfo = cfg.projectInfo;
  const adv = viewOf(cfg, ADV_MAP), costs = viewOf(cfg, COSTS_MAP), opex = viewOf(cfg, OPEX_MAP), finance = viewOf(cfg, FIN_MAP);
  const setAdv = setterFor(ADV_MAP), setCosts = setterFor(COSTS_MAP), setOpex = setterFor(OPEX_MAP), setFinance = setterFor(FIN_MAP);
  const setLoads = (v) => patch([['load.profile24', v]]);
  const setLoadScale = (v) => patch([['load.loadScale', v]]);
  const setRenewable = (v) => patch([['targets.renewablePct', v]]);
  const setPvType = (v) => patch([['pv.typeIndex', v]]);
  const setTracking = (v) => patch([['pv.trackingIndex', v]]);
  const setBattType = (v) => patch([['battery.typeIndex', v]]);
  const setThermalModel = (v) => patch([['thermal.modelIndex', v]]);
  const setThermalOverrides = (v) => patch([['thermal.overrides', v]]);
  const mkOverrides = defaultThermalOverrides;
  const setProjectInfo = (v) => patch([['projectInfo', v]]);
  // Editing lat/lon away from a preset turns the site into "Custom"
  const setLocation = (loc) => {
    const preset = LOCATIONS.find(l => l.name === loc.name);
    const moved = preset && preset.name !== 'Custom' && (preset.lat !== loc.lat || preset.lon !== loc.lon);
    patch([['site', { name: moved ? 'Custom' : loc.name, lat: loc.lat, lon: loc.lon }]]);
  };

  const setPattern = (key) => setLoads([...LOAD_PATTERNS[key].data]);

  const downloadTemplate = () => {
    let csv="Hour,Load_kW\n"; for(let i=0;i<24;i++) csv+=`${i},${loads[i]}\n`;
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='load_template.csv'; a.click();
  };

  const handleCSV = (e) => {
    const file=e.target.files[0]; if(!file) return;
    const reader=new FileReader();
    reader.onload=(ev)=>{
      const lines=ev.target.result.trim().split('\n').slice(1);
      const vals=lines.map(l=>{const v=parseFloat(l.split(',')[1]);return isNaN(v)?500:Math.max(0,v);}).slice(0,24);
      while(vals.length<24) vals.push(500);
      setLoads(vals); showToast('✅ CSV loaded');
    };
    reader.readAsText(file);
  };

  const applyLoaded = (res, label) => {
    if (!res) return;
    setCfg(res.config); setResults(null); setTab('config');
    showToast(res.notices.length ? `⚠️ ${label}: ${res.notices.join(' ')}` : `✅ ${label}`, res.notices.length ? 8000 : 2500);
  };

  const saveProject = () => {
    try { saveLocal(cfg); showToast('✅ Saved to browser (all inputs)'); } catch { showToast('❌ Browser storage unavailable', 4000); }
  };

  const shareLink = async () => {
    try {
      const { url, tooLong } = await shareUrl(cfg, window.location.href);
      if (tooLong) { showToast('⚠️ Configuration too large for a link — use Export instead', 5000); return; }
      await navigator.clipboard.writeText(url); showToast('🔗 Link copied!', 3000);
    } catch { showToast('❌ Could not create link', 4000); }
  };

  const exportProject = () => { exportFile(cfg); showToast('📁 Project file downloaded'); };
  const importProject = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    applyLoaded(await importFile(file), 'Project loaded'); e.target.value = '';
  };

  // On load: a share link wins over the browser save
  useEffect(()=>{
    (async () => {
      try {
        const fromLink = await fromLocation(window.location);
        if (fromLink) { applyLoaded(fromLink, 'Loaded shared configuration'); return; }
        const saved = loadLocal();
        if (saved) { setCfg(saved.config); if (saved.notices.length) showToast('⚠️ ' + saved.notices.join(' '), 8000); }
      } catch {}
    })();
  },[]);

  const calc = async () => {
    setIsCalculating(true); setWarnings([]);
    await new Promise(r=>setTimeout(r,60));
    try {
      const r = runQuick(cfg);
      setWarnings(r.warnings.map(w => w.message));
      setResults({ ...r, capexBreakdown: r.capexBreakdown.map(d => ({ ...d, fill: CAPEX_FILL[d.name] || '#64748b' })) });
      setTab('results'); setSubTab('overview'); showToast('✅ Calculation complete');
    } catch(err) { showToast('❌ '+(err.message||'Error'), 6000); }
    finally { setIsCalculating(false); }
  };

  const generateReport = () => {
    if(!results) return;
    const r=results,pi=projectInfo,bt=BATTERY_TYPES[battType],pt=PV_TYPES[pvType],tr=TRACKING[tracking],dm=THERMAL_MODELS[thermalModel];
    const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${pi.name}</title>
<style>body{font-family:system-ui,sans-serif;color:#1e293b;margin:0}
.cover{background:linear-gradient(135deg,#0f172a,#1e3a5f 50%,#064e3b);color:#fff;padding:60px;min-height:35vh;display:flex;flex-direction:column;justify-content:flex-end}
.cover h1{font-size:32px;font-weight:700;margin:0 0 8px}.cover h2{font-size:16px;font-weight:300;opacity:.85;margin:0 0 32px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:13px;opacity:.8}.meta span{font-weight:600}
.content{padding:40px 60px;max-width:860px;margin:0 auto}
h2{font-size:20px;border-bottom:3px solid #10b981;padding-bottom:6px;margin:36px 0 16px}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:13px}
th{background:#f1f5f9;padding:9px 11px;text-align:left;font-weight:600;border-bottom:2px solid #e2e8f0}
td{padding:7px 11px;border-bottom:1px solid #f1f5f9}
.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0}
.card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;text-align:center}
.card .v{font-size:22px;font-weight:700}.card .l{font-size:12px;color:#64748b;margin-top:3px}
.hl{background:linear-gradient(135deg,#ecfdf5,#f0fdf4);border:1px solid #86efac;border-radius:8px;padding:18px;margin:16px 0}
.disc{font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:16px;margin-top:32px}
</style></head><body>
<div class="cover"><h1>${pi.name}</h1>
<h2>${location.name} — ${r.pv} kWp | ${r.batt} kWh Battery | ${r.diesel} kW ${dm.fuelType}</h2>
<div class="meta">
${pi.client?`<div>Client: <span>${pi.client}</span></div>`:''}
${pi.engineer?`<div>Prepared by: <span>${pi.engineer}</span></div>`:''}
<div>Date: <span>${pi.date}</span></div><div>Revision: <span>${pi.revision}</span></div>
</div></div>
<div class="content">
<h2>1. Executive Summary</h2>
<div class="grid4">
<div class="card"><div class="v">${fmtN(r.pv)} kWp</div><div class="l">Solar PV</div></div>
<div class="card"><div class="v">${fmtN(r.batt)} kWh</div><div class="l">Battery</div></div>
<div class="card"><div class="v">${fmtN(r.diesel)} kW</div><div class="l">${dm.fuelType} Generator</div></div>
<div class="card"><div class="v">${r.payback} yr</div><div class="l">Simple Payback</div></div>
</div>
<div class="hl"><div style="font-size:24px;font-weight:700;color:#059669">${fmtK(r.npv)} NPV Savings over ${finance.projectLife} Years</div>
<p style="color:#065f46;margin-top:6px">Annual savings: <strong>${fmtK(r.savings)}</strong> · CO₂ reduction: <strong>${fmtN(r.co2S)} t/yr</strong></p></div>
<h2>2. System Design</h2>
<table><tr><th>Component</th><th>Specification</th></tr>
<tr><td>Solar PV</td><td>${fmtN(r.pv)} kWp DC / ${fmtN(r.pvInverter)} kW AC · ${pt.name} · ${tr.name}</td></tr>
<tr><td>Battery</td><td>${fmtN(r.batt)} kWh / ${fmtN(r.pow)} kW · ${bt.name} · DoD ${bt.dod*100}%</td></tr>
<tr><td>Thermal Generation</td><td>${fmtN(r.diesel)} kW · ${dm.name} · SFC ${r.sfcEff} ${dm.fuelUnit}/kWh</td></tr>
<tr><td>Service Interval</td><td>${dm.serviceInterval.toLocaleString()} hr minor · ${dm.overhaulInterval.toLocaleString()} hr overhaul</td></tr>
<tr><td>Performance Ratio</td><td>${r.effectivePR}%</td></tr></table>
<h2>3. Financial</h2>
<table><tr><th></th><th>Hybrid</th><th>Thermal Only</th></tr>
<tr><td>CAPEX</td><td>${fmtK(r.hCap)}</td><td>${fmtK(r.dCap2)}</td></tr>
<tr><td>Avg OPEX/yr</td><td>${fmtK(r.hOpex)}</td><td>${fmtK(r.dOpex)}</td></tr>
<tr><td>LCOE</td><td>$${r.lcoeH}/kWh</td><td>$${r.lcoeD}/kWh</td></tr>
<tr><td>NPV / Payback</td><td colspan="2">${fmtK(r.npv)} · ${r.payback} years</td></tr></table>
<h2>4. Environmental</h2>
<table><tr><th>Metric</th><th>Value</th></tr>
<tr><td>CO₂ Thermal Only</td><td>${fmtN(r.co2D)} t/yr</td></tr>
<tr><td>CO₂ Hybrid</td><td>${fmtN(r.co2H)} t/yr</td></tr>
<tr><td>CO₂ Reduction</td><td>${fmtN(r.co2S)} t/yr</td></tr>
<tr><td>Fuel Saved</td><td>${fmtN(r.dieselOnlyFuelAnn-r.dieselFuelAnn)} ${dm.fuelUnit}/yr (${Math.round((1-r.dieselFuelAnn/r.dieselOnlyFuelAnn)*100)}%)</td></tr></table>
<div class="disc">Preliminary feasibility estimate only. Generated ${new Date().toLocaleDateString('en-AU',{year:'numeric',month:'long',day:'numeric'})} | Rev ${pi.revision}</div>
</div></body></html>`;
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));
    a.download=pi.name.replace(/[^a-zA-Z0-9]/g,'_')+'_Rev'+pi.revision+'.html'; a.click();
    showToast('📄 Report downloaded');
  };

  const r=results;
  const tS=(id)=>({padding:'9px 18px',borderRadius:6,border:'none',cursor:'pointer',fontSize:13,fontWeight:500,background:tab===id?'#059669':'#1e293b',color:tab===id?'#fff':'#94a3b8',marginRight:4});
  const stS=(id)=>({padding:'6px 14px',borderRadius:6,border:'none',cursor:'pointer',fontSize:12,fontWeight:500,background:subTab===id?'#334155':'transparent',color:subTab===id?'#f1f5f9':'#64748b',marginRight:4});
  const peakL=loads.length?Math.max(...loads.map(l=>l*loadScale)):1;
  const currentThermal = THERMAL_MODELS[thermalModel];

  return (
    <div style={{minHeight:'100vh',background:'linear-gradient(145deg,#0b1120,#0f1a2e 40%,#0a1628)',color:'#e2e8f0',fontFamily:'system-ui,sans-serif'}}>

      {isCalculating&&(
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.92)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center'}}>
          <div style={{textAlign:'center'}}>
            <div style={{width:64,height:64,border:'8px solid #059669',borderTopColor:'transparent',borderRadius:'50%',animation:'spin 0.8s linear infinite',margin:'0 auto'}}/>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p style={{marginTop:24,fontSize:18,color:'#34d399',fontWeight:600}}>Running {finance.projectLife}-year simulation…</p>
            <p style={{color:'#64748b',marginTop:8}}>Please wait</p>
          </div>
        </div>
      )}
      {toast&&<div style={{position:'fixed',top:16,right:16,zIndex:300,background:'#065f46',color:'#fff',padding:'12px 20px',borderRadius:12,fontSize:14,fontWeight:500,boxShadow:'0 8px 32px rgba(0,0,0,0.4)'}}>{toast}</div>}

      <div style={{maxWidth:1200,margin:'0 auto',padding:'24px 16px'}}>
        {/* Header */}
        <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:24}}>
          <div>
            <h1 style={{fontSize:26,fontWeight:700,background:'linear-gradient(90deg,#34d399,#22d3ee)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',marginBottom:4}}>⚡ Hybrid Power System Sizing</h1>
            <p style={{color:'#475569',fontSize:12}}>v2.2 · Quick mode · Solar · Battery · Thermal Generation · Remote Australia</p>
          </div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            {r&&<button onClick={generateReport} style={{display:'flex',alignItems:'center',gap:6,padding:'9px 14px',background:'#059669',border:'none',borderRadius:8,color:'#fff',cursor:'pointer',fontSize:13,fontWeight:600}}><Download size={14}/>Export Report</button>}
            <button onClick={saveProject} style={{display:'flex',alignItems:'center',gap:6,padding:'9px 12px',background:'#1e293b',border:'1px solid #334155',borderRadius:8,color:'#94a3b8',cursor:'pointer',fontSize:12}}><Save size={13}/>Save</button>
            <button onClick={shareLink} style={{display:'flex',alignItems:'center',gap:6,padding:'9px 12px',background:'#1e293b',border:'1px solid #334155',borderRadius:8,color:'#94a3b8',cursor:'pointer',fontSize:12}}><Share2 size={13}/>Share</button>
            <button onClick={exportProject} title="Download the full project as a .json file" style={{display:'flex',alignItems:'center',gap:6,padding:'9px 12px',background:'#1e293b',border:'1px solid #334155',borderRadius:8,color:'#94a3b8',cursor:'pointer',fontSize:12}}><Download size={13}/>Export Project</button>
            <label title="Open a project .json file" style={{display:'flex',alignItems:'center',gap:6,padding:'9px 12px',background:'#1e293b',border:'1px solid #334155',borderRadius:8,color:'#94a3b8',cursor:'pointer',fontSize:12}}><Upload size={13}/>Import Project<input type="file" accept=".json,application/json" onChange={importProject} style={{display:'none'}}/></label>
          </div>
        </div>

        {warnings.length>0&&(
          <div style={{background:'rgba(251,191,36,.1)',border:'1px solid rgba(251,191,36,.4)',borderRadius:8,padding:'10px 14px',marginBottom:16}}>
            {warnings.map((w,i)=><div key={i} style={{display:'flex',gap:8,alignItems:'center',fontSize:13,color:'#fbbf24',marginBottom:i<warnings.length-1?4:0}}><AlertTriangle size={13}/>{w}</div>)}
          </div>
        )}

        {/* Main tabs */}
        <div style={{display:'flex',gap:4,marginBottom:20}}>
          <button style={tS('config')} onClick={()=>setTab('config')}><Settings size={13} style={{verticalAlign:'middle',marginRight:4}}/>Configuration</button>
          <button style={tS('results')} onClick={()=>{if(r)setTab('results');}}><BarChart3 size={13} style={{verticalAlign:'middle',marginRight:4}}/>Results{!r&&' (calc first)'}</button>
        </div>

        {/* ═══ CONFIG ═══ */}
        {tab==='config'&&(
          <div>
            <Collapsible title="Project Information" icon={<FileText size={15} style={{color:'#64748b'}}/>}>
              <div style={g(3)}>
                {[['Project Name','name'],['Client','client'],['Reference','reference'],['Engineer','engineer']].map(([l,k])=>(
                  <div key={k}><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>{l}</label><input value={projectInfo[k]} onChange={e=>setProjectInfo({...projectInfo,[k]:e.target.value})} style={inp}/></div>
                ))}
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Date</label><input type="date" value={projectInfo.date} onChange={e=>setProjectInfo({...projectInfo,date:e.target.value})} style={inp}/></div>
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Revision</label><input value={projectInfo.revision} onChange={e=>setProjectInfo({...projectInfo,revision:e.target.value})} style={inp}/></div>
              </div>
            </Collapsible>

            <Collapsible title="Site Location" icon={<Sun size={15} style={{color:'#f59e0b'}}/>} defaultOpen>
              <div style={g(4)}>
                <div style={{gridColumn:'span 2'}}>
                  <label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Preset Location</label>
                  <select value={LOCATIONS.findIndex(l=>l.name===location.name)} onChange={e=>setLocation({...LOCATIONS[+e.target.value]})} style={sel}>
                    {LOCATIONS.map((l,i)=><option key={i} value={i}>{l.name} ({l.lat.toFixed(1)}°)</option>)}
                  </select>
                </div>
                <IF label="Latitude" value={location.lat} onChange={e=>setLocation({...location,lat:parseFloat(e.target.value)||0})}/>
                <IF label="Longitude" hint="Not yet modelled in Quick mode — used for hourly weather data in Detailed mode (spec 002)" value={location.lon} onChange={e=>setLocation({...location,lon:parseFloat(e.target.value)||0})}/>
              </div>
              <div style={{background:'#0f172a',borderRadius:8,padding:'12px 16px',marginTop:10}}>
                <div style={{fontSize:11,color:'#64748b',marginBottom:8}}>Monthly Peak Sun Hours</div>
                <div style={{display:'flex',gap:3,alignItems:'flex-end',height:56}}>
                  {Array.from({length:12},(_,i)=>{const v=monthlyIrradiance(i,location.lat);return(
                    <div key={i} style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',gap:2}}>
                      <div style={{fontSize:9,color:'#f59e0b',fontWeight:600}}>{v.toFixed(1)}</div>
                      <div style={{width:'100%',background:'linear-gradient(to top,#f59e0b,#fbbf24)',borderRadius:2,height:(v/8*36)+'px'}}/>
                      <div style={{fontSize:9,color:'#64748b'}}>{'JFMAMJJASOND'[i]}</div>
                    </div>
                  );})}
                </div>
              </div>
            </Collapsible>

            <Collapsible title="Load Profile" icon={<Zap size={15} style={{color:'#10b981'}}/>} defaultOpen>
              <div style={{marginBottom:10}}>
                {Object.entries(LOAD_PATTERNS).map(([k,v])=><button key={k} onClick={()=>setPattern(k)} style={btnStyle(false)}>{v.label}</button>)}
              </div>
              <div style={{display:'flex',gap:8,marginBottom:12}}>
                <button onClick={downloadTemplate} style={{display:'flex',alignItems:'center',gap:5,padding:'6px 10px',background:'#1e293b',border:'1px solid #334155',borderRadius:6,color:'#94a3b8',cursor:'pointer',fontSize:12}}><Download size={12}/>CSV Template</button>
                <label style={{display:'flex',alignItems:'center',gap:5,padding:'6px 10px',background:'#1e293b',border:'1px solid #334155',borderRadius:6,color:'#94a3b8',cursor:'pointer',fontSize:12}}>
                  <Upload size={12}/>Upload CSV<input type="file" accept=".csv" onChange={handleCSV} style={{display:'none'}}/>
                </label>
              </div>
              <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:12}}>
                <span style={{fontSize:12,color:'#94a3b8',whiteSpace:'nowrap'}}>Scale:</span>
                <input type="range" min="0.1" max="5" step="0.1" value={loadScale} onChange={e=>setLoadScale(parseFloat(e.target.value))} style={{flex:1,accentColor:'#10b981'}}/>
                <span style={{fontFamily:'monospace',color:'#10b981',fontWeight:700,width:36}}>{loadScale}×</span>
              </div>
              <div style={{background:'#0f172a',borderRadius:8,padding:12,marginBottom:10,position:'relative',height:150,overflow:'hidden'}}>
                <svg width="100%" height="100%" viewBox={`0 0 ${loads.length*20} 120`} preserveAspectRatio="none" style={{position:'absolute',top:0,left:0}}>
                  <defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10b981" stopOpacity="0.4"/><stop offset="100%" stopColor="#10b981" stopOpacity="0.05"/></linearGradient></defs>
                  <path d={'M 0 120 '+loads.map((v,i)=>`L ${i*20} ${120-v*loadScale/peakL*100}`).join(' ')+` L ${(loads.length-1)*20} 120 Z`} fill="url(#lg)"/>
                  <polyline points={loads.map((v,i)=>`${i*20},${120-v*loadScale/peakL*100}`).join(' ')} fill="none" stroke="#10b981" strokeWidth="2"/>
                </svg>
                <div style={{position:'absolute',top:8,left:12,fontSize:11,color:'#64748b'}}>Peak: {Math.round(peakL)} kW · Avg: {Math.round(loads.reduce((a,b)=>a+b,0)/24*loadScale)} kW</div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(12,1fr)',gap:3}}>
                {loads.map((l,i)=><div key={i} style={{textAlign:'center'}}>
                  <div style={{fontSize:9,color:'#64748b',marginBottom:1}}>{i}h</div>
                  <input type="number" value={Math.round(l*loadScale)} onChange={e=>{const n=[...loads];n[i]=Math.max(0,(parseFloat(e.target.value)||0)/loadScale);setLoads(n);}} style={{width:'100%',background:'#1e293b',border:'1px solid #334155',borderRadius:4,color:'#e2e8f0',padding:'3px 1px',fontSize:10,textAlign:'center'}}/>
                </div>)}
              </div>
            </Collapsible>

            <Collapsible title={`Renewable Target: ${renewable}%`} icon={<Leaf size={15} style={{color:'#22c55e'}}/>} defaultOpen>
              <input type="range" min="0" max="100" value={renewable} onChange={e=>setRenewable(+e.target.value)} style={{width:'100%',accentColor:'#22c55e',marginBottom:6}}/>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'#475569'}}><span>0% Thermal Only</span><span>50% Hybrid</span><span>100% Solar+Battery</span></div>
            </Collapsible>

            <Collapsible title="Solar PV Technology" icon={<Sun size={15} style={{color:'#f59e0b'}}/>}>
              <div style={g(2)}>
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>PV Technology</label>
                  <select value={pvType} onChange={e=>setPvType(+e.target.value)} style={sel}>{PV_TYPES.map((t,i)=><option key={i} value={i}>{t.name} ({(t.efficiency*100).toFixed(0)}% eff)</option>)}</select></div>
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Tracking</label>
                  <select value={tracking} onChange={e=>setTracking(+e.target.value)} style={sel}>{TRACKING.map((t,i)=><option key={i} value={i}>{t.name} (×{t.factor})</option>)}</select></div>
              </div>
              <div style={g(4)}>
                <IF label="Base PR (other losses)" value={adv.pr} onChange={e=>setAdv({...adv,pr:parseFloat(e.target.value)||0.93})} step="0.01" hint="System losses not listed separately: DC/AC cabling, availability, LID, near shading. Typical 0.90–0.95. Soiling, mismatch, inverter and temperature are applied on top."/>
                <IF label="Soiling Loss" value={adv.soiling} onChange={e=>setAdv({...adv,soiling:+e.target.value})} unit="%" hint="Remote sites typically 3-8%"/>
                <IF label="Mismatch Loss" value={adv.mismatch} onChange={e=>setAdv({...adv,mismatch:+e.target.value})} unit="%"/>
                <IF label="Inverter Eff" value={adv.inverterEff} onChange={e=>setAdv({...adv,inverterEff:+e.target.value})} unit="%" step="0.5"/>
                <IF label="DC:AC Ratio" value={adv.dcacRatio} onChange={e=>setAdv({...adv,dcacRatio:+e.target.value})} step="0.05" hint="1.2-1.4 typical"/>
                <IF label="Min PV (kWp)" value={adv.minPV} onChange={e=>setAdv({...adv,minPV:+e.target.value})}/>
                <IF label="Max PV (kWp)" value={adv.maxPV} onChange={e=>setAdv({...adv,maxPV:+e.target.value})}/>
              </div>
            </Collapsible>

            <Collapsible title="Battery Storage" icon={<Battery size={15} style={{color:'#3b82f6'}}/>}>
              <div style={g(2)}>
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Battery Type</label>
                  <select value={battType} onChange={e=>setBattType(+e.target.value)} style={sel}>{BATTERY_TYPES.map((t,i)=><option key={i} value={i}>{t.name}</option>)}</select></div>
                <div><label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:3}}>Charge Source</label>
                  <select value={adv.battChargeSrc} onChange={e=>setAdv({...adv,battChargeSrc:e.target.value})} style={sel}><option value="both">Solar + Thermal</option><option value="pv">Solar Only</option><option value="diesel">Thermal Only</option></select></div>
              </div>
              <div style={g(4)}>
                <IF label="Storage Hours" value={adv.hours} onChange={e=>setAdv({...adv,hours:+e.target.value})} unit="hr" hint="Hours of average load (2-8 typical)"/>
                <IF label="C-Rate" value={adv.crate} onChange={e=>setAdv({...adv,crate:+e.target.value})} hint="Power/energy ratio (0.25-1.0)"/>
                <IF label="Calendar Life" value={adv.battReplacementYear} onChange={e=>setAdv({...adv,battReplacementYear:+e.target.value})} unit="yr" hint="Replacement happens at the first of: calendar life, rated cycle life, or capacity fade to 80 %."/>
                <IF label="Replacement Cost" value={adv.replCostPct} onChange={e=>setAdv({...adv,replCostPct:+e.target.value})} unit="% of initial" hint="Battery replacement cost as % of initial battery CAPEX (default 70 %)"/>
                <IF label="Thermal-Free Days" value={adv.renewDays} onChange={e=>setAdv({...adv,renewDays:+e.target.value})} hint="Consecutive thermal-free days target"/>
              </div>
            </Collapsible>

            {/* ═══ THERMAL GENERATION — expanded ═══ */}
            <Collapsible title="Thermal Generation" icon={<Fuel size={15} style={{color:'#ef4444'}}/>} defaultOpen>

              {/* Generator type selector */}
              <div style={{marginBottom:12}}>
                <label style={{fontSize:11,color:'#94a3b8',display:'block',marginBottom:4}}>
                  Generator Type
                  <TooltipHint text="Select from diesel, gas, dual-fuel, LPG, HFO, and biodiesel models. SFC and service data are pre-populated from manufacturer benchmarks."/>
                </label>
                <select value={thermalModel} onChange={e=>{const idx=+e.target.value;setThermalModel(idx);setThermalOverrides(mkOverrides(idx));}} style={{...sel, fontSize:12}}>
                  {THERMAL_MODELS.map((m,i)=>(
                    <option key={i} value={i}>{m.name} — {m.fuelType} · {m.sfcBase} {m.fuelUnit}/kWh @ rated</option>
                  ))}
                </select>
              </div>

              {/* Fuel type badge */}
              <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
                {[
                  ['Fuel', currentThermal.fuelType],
                  ['20% SFC', `${thermalOverrides.sfcCurve[0]} ${currentThermal.fuelUnit}/kWh`],
                  ['60% SFC', `${thermalOverrides.sfcCurve[2]} ${currentThermal.fuelUnit}/kWh`],
                  ['100% SFC', `${thermalOverrides.sfcCurve[4]} ${currentThermal.fuelUnit}/kWh`],
                  ['CO₂ Factor', `${thermalOverrides.co2Factor} kg/${currentThermal.fuelUnit}`],
                ].map(([k,v])=>(
                  <div key={k} style={{background:'#0f172a',borderRadius:6,padding:'6px 10px',border:'1px solid #334155'}}>
                    <div style={{fontSize:9,color:'#64748b'}}>{k}</div>
                    <div style={{fontSize:12,fontWeight:600,color:'#e2e8f0'}}>{v}</div>
                  </div>
                ))}
              </div>

              {/* Editable part-load curve */}
              <PartLoadCurve
                curve={thermalOverrides.sfcCurve}
                setCurve={c => setThermalOverrides({...thermalOverrides, sfcCurve: c})}
                fuelUnit={currentThermal.fuelUnit}
              />

              {/* Editable efficiency & service fields */}
              <ThermalEditors overrides={thermalOverrides} setOverrides={setThermalOverrides} model={currentThermal}/>

              {/* Sizing options */}
              <div style={{borderTop:'1px solid #334155',marginTop:14,paddingTop:12}}>
                <div style={g(2)}>
                  <div style={{display:'flex',alignItems:'center'}}>
                    <label style={{fontSize:12,color:'#94a3b8',display:'flex',alignItems:'center',gap:6,cursor:'pointer'}}>
                      <input type="checkbox" checked={adv.autoSize} onChange={e=>setAdv({...adv,autoSize:e.target.checked})} style={{accentColor:'#10b981'}}/>Auto-size: one set at peak load + spinning reserve
                    </label>
                  </div>
                </div>
                {!adv.autoSize&&<div style={{...g(3),marginTop:10}}><IF label="Unit Size (kW)" value={adv.dieselSize} onChange={e=>setAdv({...adv,dieselSize:+e.target.value})}/><IF label="Quantity" value={adv.dieselQty} onChange={e=>setAdv({...adv,dieselQty:+e.target.value})} min="1"/></div>}
                <div style={{...g(3),marginTop:10}}>
                  <IF label="Min Load Factor" value={adv.dieselMinLoad} onChange={e=>setAdv({...adv,dieselMinLoad:+e.target.value})} unit="%" hint="Minimum before shutdown — typically 25-35%. Gas sets can run lower."/>
                  <IF label="Spinning Reserve" value={adv.spinningResvPct} onChange={e=>setAdv({...adv,spinningResvPct:+e.target.value})} unit="%" hint="Headroom above peak load: sets the auto-sized generator rating and caps battery power"/>
                </div>
              </div>


            </Collapsible>

            <Collapsible title="Capital & Operating Costs" icon={<DollarSign size={15} style={{color:'#22c55e'}}/>}>
              <div style={g(4)}>
                <IF label="PV ($/kWp)" value={costs.pv} onChange={e=>setCosts({...costs,pv:+e.target.value})} hint="Remote WA: $1000-1400/kWp"/>
                <IF label="Battery ($/kWh)" value={costs.batt} onChange={e=>setCosts({...costs,batt:+e.target.value})} hint="LFP installed: $700-1000/kWh"/>
                <IF label="Generator ($/kW)" value={costs.diesel} onChange={e=>setCosts({...costs,diesel:+e.target.value})}/>
                <IF label={`Fuel (${currentThermal.fuelUnit==='m³'?'$/m³':'$/L'})`} value={costs.fuel} onChange={e=>setCosts({...costs,fuel:+e.target.value})} hint="Remote diesel: $1.80-3.00/L · Gas: $0.40-0.80/m³"/>
                <IF label="BOS %" value={costs.bos} onChange={e=>setCosts({...costs,bos:+e.target.value})} unit="% of PV+Batt"/>
                <IF label="EPC %" value={costs.epc} onChange={e=>setCosts({...costs,epc:+e.target.value})} unit="% of all"/>
                <IF label="Land ($)" value={costs.land} onChange={e=>setCosts({...costs,land:+e.target.value})}/>
              </div>
              <div style={{borderTop:'1px solid #334155',paddingTop:10,marginTop:6}}>
                <div style={{fontSize:12,color:'#64748b',marginBottom:8}}>Annual OPEX</div>
                <div style={g(4)}>
                  <IF label="PV O&M ($/kWp/yr)" value={opex.pvOM} onChange={e=>setOpex({...opex,pvOM:+e.target.value})}/>
                  <IF label="Batt O&M ($/kWh/yr)" value={opex.battOM} onChange={e=>setOpex({...opex,battOM:+e.target.value})}/>
                  <IF label="Insurance %" value={opex.insurance} onChange={e=>setOpex({...opex,insurance:+e.target.value})} unit="% CAPEX/yr"/>
                  <IF hint="Incremental cost of the hybrid over thermal-only, per month" label="Site Mgmt ($/mo)" value={opex.siteManagement} onChange={e=>setOpex({...opex,siteManagement:+e.target.value})}/>
                  <IF hint="Incremental cost of the hybrid over thermal-only, per month" label="Remote Monitor ($/mo)" value={opex.remoteMonitoring} onChange={e=>setOpex({...opex,remoteMonitoring:+e.target.value})}/>
                  <IF hint="Incremental cost of the hybrid over thermal-only, per month" label="Spares ($/mo)" value={opex.spares} onChange={e=>setOpex({...opex,spares:+e.target.value})}/>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,marginTop:6}}>
                  <span style={{fontSize:12,color:'#94a3b8'}}>Thermal maintenance basis:</span>
                  <select value={adv.maintBasis} onChange={e=>setAdv({...adv,maintBasis:e.target.value})} style={{...sel,width:'auto',fontSize:12}}>
                    <option value="perKW">$/kW/yr rate × running hours</option>
                    <option value="hours">Service intervals &amp; costs (hours)</option>
                  </select>
                </div>
                <label style={{fontSize:12,color:'#94a3b8',display:'flex',alignItems:'center',gap:6,cursor:'pointer',marginTop:6}}>
                  <input type="checkbox" checked={opex.dieselOMauto} onChange={e=>setOpex({...opex,dieselOMauto:e.target.checked})} style={{accentColor:'#10b981'}}/>Auto thermal O&M from generator class ({currentThermal.maintCost} $/kW/yr)
                </label>
                {!opex.dieselOMauto&&<div style={{marginTop:8}}><IF label="Manual Thermal O&M ($/kW/yr)" value={opex.dieselOM} onChange={e=>setOpex({...opex,dieselOM:+e.target.value})}/></div>}
              </div>
            </Collapsible>

            <Collapsible title="Financial Parameters" icon={<TrendingUp size={15} style={{color:'#a78bfa'}}/>}>
              <div style={g(4)}>
                <IF label="Discount Rate" value={finance.discount} onChange={e=>setFinance({...finance,discount:+e.target.value})} unit="%" hint="Real WACC, typically 6-12%"/>
                <IF label="Fuel Escalation" value={finance.fuelEsc} onChange={e=>setFinance({...finance,fuelEsc:+e.target.value})} unit="% p.a."/>
                <IF label="Inflation" value={finance.inflationRate} onChange={e=>setFinance({...finance,inflationRate:+e.target.value})} unit="% p.a."/>
                <IF label="Project Life" value={finance.projectLife} onChange={e=>setFinance({...finance,projectLife:+e.target.value})} unit="years"/>
                <IF label="Thermal-Only CAPEX Factor" value={finance.baseCapexFactor} step="0.05" onChange={e=>setFinance({...finance,baseCapexFactor:+e.target.value})} unit="×" hint="Multiplier on the thermal-only CAPEX (same fleet and $/kW as the hybrid). 1.0 = like-for-like."/>
                <IF label="Thermal-Only Maint. Factor" value={finance.baseMaintFactor} step="0.05" onChange={e=>setFinance({...finance,baseMaintFactor:+e.target.value})} unit="×" hint="Multiplier on thermal-only maintenance. 1.0 = same rates as the hybrid's generators."/>
              </div>
            </Collapsible>

            <button onClick={calc} style={{width:'100%',background:'linear-gradient(90deg,#059669,#0284c7)',border:'none',borderRadius:10,color:'#fff',padding:'16px',fontSize:17,fontWeight:700,cursor:'pointer',marginTop:8,letterSpacing:1}}>
              ⚡ CALCULATE SYSTEM
            </button>
          </div>
        )}

        {/* ═══ RESULTS ═══ */}
        {tab==='results'&&r&&(
          <div>
            <div style={{display:'flex',gap:4,marginBottom:16,flexWrap:'wrap'}}>
              {['overview','energy','operations','financial','sensitivity','environmental'].map(id=>(
                <button key={id} style={stS(id)} onClick={()=>setSubTab(id)}>{id.charAt(0).toUpperCase()+id.slice(1)}</button>
              ))}
            </div>

            {/* OVERVIEW */}
            {subTab==='overview'&&(
              <div>
                <div style={{...g(4),marginBottom:14}}>
                  <Stat label="Solar PV Array" value={`${fmtN(r.pv)} kWp`} sub={`${fmtN(r.pvInverter)} kW AC inverter`} color="#f59e0b"/>
                  <Stat label="Battery Storage" value={`${fmtN(r.batt)} kWh`} sub={`${fmtN(r.pow)} kW power`} color="#3b82f6"/>
                  <Stat label="Thermal Backup" value={`${fmtN(r.diesel)} kW`} sub={`${r.thermalFuelType} · LF ${r.lf}%`} color="#ef4444"/>
                  <Stat label="Renewable Fraction" value={`${r.renewAchievedPct}%`} sub={`${fmtN(r.renew)} kWh/yr · target ${renewable}%`} color="#10b981"/>
                </div>
                <div style={{...g(4),marginBottom:14}}>
                  <Stat label="Total CAPEX" value={fmtK(r.hCap)} sub={`vs ${fmtK(r.dCap2)} thermal-only`} color="#a78bfa"/>
                  <Stat label="NPV Savings" value={fmtK(r.npv)} sub={`over ${finance.projectLife} years`} color="#22c55e"/>
                  <Stat label="Simple Payback" value={r.payback==='n/a'?'n/a':`${r.payback} yr`} sub="undiscounted, on extra CAPEX" color="#22d3ee"/>
                  <Stat label="LCOE Hybrid" value={`$${r.lcoeH}/kWh`} sub={`vs $${r.lcoeD}/kWh thermal · levelised`} color="#fb923c"/>
                </div>
                <div style={g(2)}>
                  <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                    <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>CAPEX Breakdown</div>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart><Pie data={r.capexBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({name,percent})=>`${name} ${(percent*100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                        {r.capexBreakdown.map((d,i)=><Cell key={i} fill={d.fill}/>)}
                      </Pie><Tooltip formatter={v=>'$'+fmtN(v)} contentStyle={ttStyle}/></PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                    <div style={{fontSize:13,fontWeight:600,marginBottom:10,color:'#94a3b8'}}>Key Metrics</div>
                    <table style={{width:'100%',fontSize:13,borderCollapse:'collapse'}}>
                      {[['Avg Load',fmtN(r.avg)+' kW'],['Peak Load',fmtN(r.peak)+' kW'],['Annual Energy',fmtN(r.annual)+' kWh'],['Load Factor',r.loadFactor+'%'],['PV/Load Ratio',r.pvToLoad+'×'],['PV Cap Factor',r.pvCF+'%'],['Effective PR',r.effectivePR+'%'],['Thermal SFC (hybrid / thermal-only)',r.sfcEff+' / '+r.sfcBaseline+' '+r.thermalFuelUnit+'/kWh'],['Thermal LF running (hybrid / thermal-only)',r.lf+'% / '+r.lfBaseline+'%'],['Specific Yield',fmtN(r.yieldPerKWp)+' kWh/kWp/yr'],['PV Array Area',fmtN(r.pvAreaM2)+' m²'],['Battery Life',(r.battery.lifeYr??'—')+' yr ('+r.battery.limitedBy+')'],['Battery Cycles',fmtN(r.battery.cyclesPerYear)+' /yr'],['Annual Fuel',fmtN(r.dieselFuelAnn)+' '+r.thermalFuelUnit],['Thermal-Only Fuel',fmtN(r.dieselOnlyFuelAnn)+' '+r.thermalFuelUnit]].map(([k,v],i)=>(
                        <tr key={i} style={{borderBottom:'1px solid #334155'}}>
                          <td style={{padding:'5px 0',color:'#94a3b8'}}>{k}</td>
                          <td style={{padding:'5px 0',textAlign:'right',color:'#e2e8f0',fontWeight:500}}>{v}</td>
                        </tr>
                      ))}
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ENERGY */}
            {subTab==='energy'&&(
              <div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Monthly Energy Production</div>
                  <ResponsiveContainer width="100%" height={260}><BarChart data={r.mon}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="month" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis tickFormatter={v=>Math.round(v/1000)+'MWh'} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip formatter={(v,n)=>[fmtN(v)+' kWh',n]} contentStyle={ttStyle}/><Legend/>
                    <Bar dataKey="solar" name="Solar" fill={C.solar} stackId="a"/>
                    <Bar dataKey="diesel" name="Thermal" fill={C.diesel} stackId="a" radius={[3,3,0,0]}/>
                  </BarChart></ResponsiveContainer>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Monthly Renewable %</div>
                  <ResponsiveContainer width="100%" height={160}><AreaChart data={r.mon}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="month" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis unit="%" domain={[0,100]} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip contentStyle={ttStyle}/>
                    <Area dataKey="renewFraction" name="RE%" fill="#10b98133" stroke="#10b981" strokeWidth={2}/>
                  </AreaChart></ResponsiveContainer>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:12}}>
                    <div style={{fontSize:13,fontWeight:600,color:'#94a3b8'}}>Seasonal Dispatch</div>
                    <div>{r.seasons.map((s,i)=><button key={i} onClick={()=>setActiveSeason(i)} style={btnStyle(activeSeason===i)}>{s.name}</button>)}</div>
                  </div>
                  {r.seasons[activeSeason]&&(<>
                    <div style={{display:'flex',gap:16,marginBottom:10,flexWrap:'wrap'}}>
                      <span style={{fontSize:12,color:C.solar}}>☀ {fmtN(r.seasons[activeSeason].totalSolar)} kWh</span>
                      <span style={{fontSize:12,color:C.diesel}}>⚙ {fmtN(r.seasons[activeSeason].totalDiesel)} kWh</span>
                      <span style={{fontSize:12,color:'#10b981'}}>RE {r.seasons[activeSeason].renewFraction}%</span>
                      <span style={{fontSize:12,color:'#8b5cf6'}}>Curtailed {fmtN(r.seasons[activeSeason].totalCurtailed)} kWh</span>
                    </div>
                    <ResponsiveContainer width="100%" height={230}><ComposedChart data={r.seasons[activeSeason].data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                      <XAxis dataKey="hour" tickFormatter={h=>h+'h'} tick={{fill:'#94a3b8',fontSize:11}}/>
                      <YAxis tick={{fill:'#94a3b8',fontSize:11}}/>
                      <Tooltip contentStyle={ttStyle}/><Legend/>
                      <Bar dataKey="solar" name="Solar" fill={C.solar} stackId="a"/>
                      <Bar dataKey="battDischarge" name="Battery" fill={C.battery} stackId="a"/>
                      <Bar dataKey="diesel" name="Thermal" fill={C.diesel} stackId="a"/>
                      <Bar dataKey="curtailed" name="Curtailed" fill="#8b5cf6" stackId="a"/>
                      <Line dataKey="load" name="Load" stroke="#10b981" strokeWidth={2} dot={false}/>
                      <Line dataKey="soc" name="SOC%" stroke="#22d3ee" strokeWidth={1.5} dot={false} strokeDasharray="5 3"/>
                    </ComposedChart></ResponsiveContainer>
                  </>)}
                </div>
              </div>
            )}

            {/* OPERATIONS */}
            {subTab==='operations'&&(
              <div>
                <div style={{...g(4),marginBottom:14}}>
                  <Stat label="Thermal Run Hours" value={fmtN(r.dieselRunHrs)+' hr'} sub={`LF ${r.lf}% · SFC ${r.sfcEff} ${r.thermalFuelUnit}/kWh (thermal-only: LF ${r.lfBaseline}%, SFC ${r.sfcBaseline})`} color="#ef4444"/>
                  <Stat label={`Annual Fuel (Hybrid)`} value={fmtN(r.dieselFuelAnn)+' '+r.thermalFuelUnit} color="#ef4444"/>
                  <Stat label={`Annual Fuel (Thermal Only)`} value={fmtN(r.dieselOnlyFuelAnn)+' '+r.thermalFuelUnit} color="#ef4444"/>
                  <Stat label="Fuel Saved" value={fmtN(r.dieselOnlyFuelAnn-r.dieselFuelAnn)+' '+r.thermalFuelUnit} sub={Math.round((1-r.dieselFuelAnn/r.dieselOnlyFuelAnn)*100)+'% reduction'} color="#10b981"/>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Monthly Fuel Consumption ({r.thermalFuelUnit})</div>
                  <ResponsiveContainer width="100%" height={210}><BarChart data={r.mon}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="month" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip contentStyle={ttStyle}/><Bar dataKey="fuelLitres" name={`Fuel (${r.thermalFuelUnit})`} fill="#ef4444" radius={[4,4,0,0]}/>
                  </BarChart></ResponsiveContainer>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Monthly Fuel Cost ($)</div>
                  <ResponsiveContainer width="100%" height={190}><BarChart data={r.mon}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="month" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis tickFormatter={v=>'$'+Math.round(v/1000)+'K'} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip formatter={v=>['$'+fmtN(v),'Fuel Cost']} contentStyle={ttStyle}/>
                    <Bar dataKey="fuelCost" name="Fuel Cost" fill="#f97316" radius={[4,4,0,0]}/>
                  </BarChart></ResponsiveContainer>
                </div>
              </div>
            )}

            {/* FINANCIAL */}
            {subTab==='financial'&&(
              <div>
                <div style={{...g(4),marginBottom:14}}>
                  <Stat label="Hybrid CAPEX" value={fmtK(r.hCap)} color="#a78bfa"/>
                  <Stat label="Avg Annual OPEX" value={fmtK(r.hOpex)} color="#a78bfa"/>
                  <Stat label="Annual Savings" value={fmtK(r.savings)} color="#22c55e"/>
                  <Stat label="NPV Benefit" value={fmtK(r.npv)} color="#22c55e"/>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Cumulative Cash Flow</div>
                  <ResponsiveContainer width="100%" height={270}><ComposedChart data={r.cf}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="year" tick={{fill:'#94a3b8',fontSize:11}}/>
                    <YAxis tickFormatter={v=>fmtK(v)} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip formatter={(v,n)=>[fmtK(v),n]} contentStyle={ttStyle}/><Legend/>
                    <ReferenceLine y={0} stroke="#475569" strokeDasharray="4 2"/>
                    <Area dataKey="hybridCumulative" name="Hybrid" fill="#a78bfa22" stroke="#a78bfa" strokeWidth={2}/>
                    <Area dataKey="dieselCumulative" name="Thermal Only" fill="#ef444422" stroke="#ef4444" strokeWidth={2}/>
                    <Line dataKey="savings" name="Cumulative Savings" stroke="#22c55e" strokeWidth={2} dot={false}/>
                  </ComposedChart></ResponsiveContainer>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:10,color:'#94a3b8'}}>Basis of Financial Results</div>
                  <table style={{width:'100%',fontSize:13,borderCollapse:'collapse'}}><tbody>
                    {[['Discount rate',r.basis.discountPct+' %'],['Fuel escalation',r.basis.fuelEscPct+' % p.a.'],['Inflation (O&M, replacements)',r.basis.inflationPct+' % p.a.'],['Project life',r.basis.projectLifeYr+' years'],['NPV','Hybrid vs thermal-only, discounted, year-0 CAPEX'],['LCOE','Levelised: discounted life-cycle cost ÷ discounted energy served'],['Payback','Simple (undiscounted) on the extra CAPEX'],['Battery',r.basis.replacements],['Thermal maintenance',r.basis.maintBasis],['Thermal-only adjustments',r.basis.baselineFactors]].map(([k,v],i)=>(
                      <tr key={i} style={{borderBottom:'1px solid #334155'}}><td style={{padding:'5px 0',color:'#94a3b8',width:'38%'}}>{k}</td><td style={{padding:'5px 0',color:'#e2e8f0'}}>{v}</td></tr>
                    ))}
                  </tbody></table>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:10,color:'#94a3b8'}}>Year 1 OPEX Detail</div>
                  <table style={{width:'100%',fontSize:13,borderCollapse:'collapse'}}>
                    <thead><tr style={{borderBottom:'1px solid #475569'}}>
                      <th style={{textAlign:'left',padding:'6px 0',color:'#64748b',fontWeight:600}}>Item</th>
                      <th style={{textAlign:'right',padding:'6px 0',color:'#64748b',fontWeight:600}}>Hybrid</th>
                      <th style={{textAlign:'right',padding:'6px 0',color:'#64748b',fontWeight:600}}>Thermal Only</th>
                    </tr></thead>
                    <tbody>
                      {[['PV O&M',fmtK(r.y1pvOM),'—'],['Battery O&M',fmtK(r.y1bOM),'—'],['Thermal O&M',fmtK(r.y1dOM),fmtK(r.y1DM)],['Fuel',fmtK(r.y1Fuel),fmtK(r.y1DF)],['Insurance',fmtK(r.y1Ins),fmtK(r.y1DI)],['Site/Fixed',fmtK(r.y1Site),'—']].map(([k,h,d],i)=>(
                        <tr key={i} style={{borderBottom:'1px solid #1e293b'}}>
                          <td style={{padding:'5px 0',color:'#94a3b8'}}>{k}</td>
                          <td style={{padding:'5px 0',textAlign:'right',color:'#e2e8f0'}}>{h}</td>
                          <td style={{padding:'5px 0',textAlign:'right',color:'#94a3b8'}}>{d}</td>
                        </tr>
                      ))}
                      <tr style={{borderTop:'1px solid #475569',fontWeight:700}}>
                        <td style={{padding:'7px 0',color:'#e2e8f0'}}>Total Year 1 OPEX</td>
                        <td style={{padding:'7px 0',textAlign:'right',color:'#22c55e'}}>{fmtK(r.y1HO)}</td>
                        <td style={{padding:'7px 0',textAlign:'right',color:'#ef4444'}}>{fmtK(r.y1DO)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SENSITIVITY */}
            {subTab==='sensitivity'&&(
              <div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Fuel Price Sensitivity</div>
                  <ResponsiveContainer width="100%" height={230}><ComposedChart data={r.sensFuel}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="fuelPrice" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis yAxisId="l" tick={{fill:'#94a3b8',fontSize:11}}/>
                    <YAxis yAxisId="r" orientation="right" tickFormatter={v=>'$'+v+'K'} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip contentStyle={ttStyle}/><Legend/>
                    <Line yAxisId="l" dataKey="hybridLCOE" name="Hybrid LCOE" stroke="#22c55e" strokeWidth={2} dot/>
                    <Line yAxisId="l" dataKey="dieselLCOE" name="Thermal LCOE" stroke="#ef4444" strokeWidth={2} dot/>
                    <Bar yAxisId="r" dataKey="savings" name="Savings ($K)" fill="#a78bfa44" stroke="#a78bfa"/>
                  </ComposedChart></ResponsiveContainer>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155'}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Renewable % Sensitivity</div>
                  <ResponsiveContainer width="100%" height={210}><ComposedChart data={r.sensRenew}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="renewPct" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis yAxisId="s" tick={{fill:'#94a3b8',fontSize:11}}/>
                    <YAxis yAxisId="c" orientation="right" tickFormatter={v=>'$'+v+'K'} tick={{fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip contentStyle={ttStyle}/><Legend/>
                    <Bar yAxisId="s" dataKey="pvSize" name="PV (kWp)" fill={C.solar+'88'} stroke={C.solar}/>
                    <Bar yAxisId="s" dataKey="battSize" name="Battery (kWh)" fill={C.battery+'88'} stroke={C.battery}/>
                    <Line yAxisId="c" dataKey="capex" name="CAPEX ($K)" stroke="#a78bfa" strokeWidth={2} dot/>
                  </ComposedChart></ResponsiveContainer>
                </div>
              </div>
            )}

            {/* ENVIRONMENTAL */}
            {subTab==='environmental'&&(
              <div>
                <div style={{...g(4),marginBottom:14}}>
                  <Stat label="CO₂ Thermal Only" value={fmtN(r.co2D)+' t/yr'} color="#ef4444"/>
                  <Stat label="CO₂ Hybrid" value={fmtN(r.co2H)+' t/yr'} color="#fb923c"/>
                  <Stat label="CO₂ Reduction" value={fmtN(r.co2S)+' t/yr'} color="#22c55e"/>
                  <Stat label="Tree Equivalent" value={fmtN(r.treesEquiv)+' trees'} sub="per year" color="#22c55e"/>
                </div>
                <div style={{background:'#1e293b',borderRadius:10,padding:16,border:'1px solid #334155',marginBottom:14}}>
                  <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:'#94a3b8'}}>Monthly CO₂ Comparison</div>
                  <ResponsiveContainer width="100%" height={210}><BarChart data={r.mon.map(m=>({month:m.month,thermalOnly:m.co2Baseline,hybrid:m.co2Hybrid}))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="month" tick={{fill:'#94a3b8',fontSize:12}}/>
                    <YAxis tick={{fill:'#94a3b8',fontSize:11}} label={{value:'tCO₂',angle:-90,position:'insideLeft',fill:'#94a3b8',fontSize:11}}/>
                    <Tooltip contentStyle={ttStyle}/><Legend/>
                    <Bar dataKey="thermalOnly" name="Thermal Only" fill="#ef4444" radius={[3,3,0,0]}/>
                    <Bar dataKey="hybrid" name="Hybrid" fill="#10b981" radius={[3,3,0,0]}/>
                  </BarChart></ResponsiveContainer>
                </div>
                <div style={{background:'linear-gradient(135deg,#064e3b,#065f46)',borderRadius:10,padding:20,border:'1px solid #059669'}}>
                  <div style={{fontSize:16,fontWeight:700,color:'#34d399',marginBottom:12}}>🌿 Lifetime Environmental Impact</div>
                  <div style={g(3)}>
                    <div><div style={{fontSize:22,fontWeight:700,color:'#34d399'}}>{fmtN(r.co2S*finance.projectLife)} t</div><div style={{fontSize:12,color:'#6ee7b7'}}>CO₂ avoided over {finance.projectLife} years</div></div>
                    <div><div style={{fontSize:22,fontWeight:700,color:'#34d399'}}>{fmtN((r.dieselOnlyFuelAnn-r.dieselFuelAnn)*finance.projectLife)} {r.thermalFuelUnit}</div><div style={{fontSize:12,color:'#6ee7b7'}}>Fuel saved over {finance.projectLife} years</div></div>
                    <div><div style={{fontSize:22,fontWeight:700,color:'#34d399'}}>{fmtN(r.treesEquiv*finance.projectLife)}</div><div style={{fontSize:12,color:'#6ee7b7'}}>Tree-equivalent offset</div></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab==='results'&&!r&&(
          <div style={{textAlign:'center',padding:'80px 0',color:'#475569'}}>
            <Settings size={48} style={{opacity:0.3,margin:'0 auto 16px',display:'block'}}/>
            <p style={{fontSize:16}}>Configure your system and click <strong style={{color:'#34d399'}}>Calculate System</strong> to see results.</p>
          </div>
        )}
      </div>
    </div>
  );
}
