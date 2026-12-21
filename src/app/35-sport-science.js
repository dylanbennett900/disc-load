// ── SPORT SCIENCE (was: cumulative chart) ──
var SS_METRICS=[
  {key:"dist",label:"Distance",   color:"#0284c7"},
  {key:"hsr", label:"HSR",        color:"#059669"},
  {key:"vhsr",label:"VHSR",       color:"#b45309"},
  {key:"acc", label:"Accels",     color:"#7c3aed"},
  {key:"acl", label:"Accel Load", color:"#dc2626"}
];

// ACR zones (DBSP-defined: <0.8 Low Load, 0.8–0.9 Taper/Recovery, 0.9–1.1 Sweet Spot, 1.1–1.3 Build, 1.3–1.5 High Load, >1.5 Spike)
function ssZone(ratio,hasData){
  if(!hasData||!isFinite(ratio))return{cls:"ss-zone-na",label:"—"};
  if(ratio<0.8) return{cls:"ss-zone-detrain",label:"Low Load"};
  if(ratio<0.9) return{cls:"ss-zone-taper",  label:"Taper/Recovery"};
  if(ratio<=1.1)return{cls:"ss-zone-sweet",  label:"Sweet Spot"};
  if(ratio<=1.3)return{cls:"ss-zone-build",  label:"Build"};
  if(ratio<=1.5)return{cls:"ss-zone-high",   label:"High Load"};
  return{cls:"ss-zone-danger",label:"Spike"};
}

// Build a daily load array for a given metric ending today (most recent day at end).
// Returns {daily:[42 days array], firstDay: Date, weeksOfData: number}
function ssBuildDailySeries(metricKey,daysBack){
  daysBack=daysBack||42;
  var today=new Date();today.setHours(0,0,0,0);
  var start=new Date(today);start.setDate(today.getDate()-(daysBack-1));
  var daily=new Array(daysBack).fill(0);
  var earliest=null;
  sessions.forEach(function(s){
    if(!s.date)return;
    var sd=new Date(s.date);sd.setHours(0,0,0,0);
    if(!earliest||sd<earliest)earliest=sd;
    var diff=Math.round((sd-start)/86400000);
    if(diff>=0&&diff<daysBack)daily[diff]+=(s[metricKey]||0);
  });
  var weeksOfData=earliest?Math.max(0,Math.floor((today-earliest)/(7*86400000))+1):0;
  return{daily:daily,firstDay:start,weeksOfData:weeksOfData};
}

// EWMA acute:chronic (lambda 2/(N+1): N=7 acute, N=28 chronic).
// New players: a ratio needs a baseline, so nothing is rated until the first log is 21+ days old AND logs fall in 3+ different weeks.
// The EWMA starts at the player's first log (up to 90 days back) seeded with their average daily load over the first 14 days,
// instead of starting from zero, which made every new player read as a spike (one session alone = ratio ~3.6).
var ACWR_MIN_DAYS=21,ACWR_MIN_WEEKS=3;
function ssDailyFromFirst(metricKey){
  var today=new Date();today.setHours(0,0,0,0);var first=null,wks={};
  sessions.forEach(function(x){if(!x.date)return;var d=new Date(x.date+'T00:00:00');if(d>today)return;
    if(!first||d<first)first=d;var w=new Date(d);w.setDate(d.getDate()-((d.getDay()+6)%7));wks[w.toDateString()]=1;});
  if(!first)return{daily:[],age:0,weeks:0,ready:false};
  var age=Math.round((today-first)/86400000),n=Math.min(age+1,90),start=new Date(today);start.setDate(today.getDate()-(n-1));
  var daily=new Array(n).fill(0);
  sessions.forEach(function(x){if(!x.date)return;var d=new Date(x.date+'T00:00:00');var k=Math.round((d-start)/86400000);if(k>=0&&k<n)daily[k]+=(x[metricKey]||0);});
  var weeks=Object.keys(wks).length;
  return{daily:daily,age:age,weeks:weeks,ready:age>=ACWR_MIN_DAYS&&weeks>=ACWR_MIN_WEEKS};
}
function ssRunEWMA(daily){
  var la=2/(7+1),lc=2/(28+1),m=Math.min(14,daily.length),seed=0;
  for(var i=0;i<m;i++)seed+=daily[i];seed=m?seed/m:0;
  var a=seed,c=seed,A=[],C=[];
  daily.forEach(function(v){a=v*la+a*(1-la);c=v*lc+c*(1-lc);A.push(a*7);C.push(c*7)});
  return{A:A,C:C};
}
// Returns {acute, chronic, ratio, ready, age, weeksOfData, daysToGo}
function ssCalcEWMA(metricKey){
  var s=ssDailyFromFirst(metricKey),r=ssRunEWMA(s.daily);
  var acute=r.A.length?r.A[r.A.length-1]:0,chronic=r.C.length?r.C[r.C.length-1]:0;
  return{acute:acute,chronic:chronic,ratio:s.ready&&chronic>0?acute/chronic:0,ready:s.ready&&chronic>0,age:s.age,weeksOfData:s.weeks,
    daysToGo:Math.max(0,ACWR_MIN_DAYS-s.age),weeksToGo:Math.max(0,ACWR_MIN_WEEKS-s.weeks)};
}

// 6-week acute & chronic series, sampled weekly for the chart (same seeded EWMA)
function ssBuildWeeklySeries(metricKey){
  var r=ssRunEWMA(ssDailyFromFirst(metricKey).daily),pad=Math.max(0,42-r.A.length);
  var A=new Array(pad).fill(0).concat(r.A.slice(-42)),C=new Array(pad).fill(0).concat(r.C.slice(-42)),acuteWk=[],chronicWk=[];
  for(var i=0;i<42;i++)if((i+1)%7===0){acuteWk.push(A[i]);chronicWk.push(C[i]);}
  return{acute:acuteWk,chronic:chronicWk};
}

function fmtLoad(v,key){
  if(v==null||!isFinite(v))return "—";
  if(key==="dist")return v>=1000?(v/1000).toFixed(1)+"k":Math.round(v);
  if(key==="hsr"||key==="vhsr")return Math.round(v);
  if(key==="acc")return Math.round(v);
  if(key==="acl")return Math.round(v);
  return Math.round(v);
}

function renderSportScience(){
  var el=document.getElementById("ss-content");
  if(!el)return;

  // Empty state — no sessions logged at all
  if(!sessions.length){
    el.innerHTML="<div class='ss-empty'>"
      +"<div class='ss-empty-icon'>📊</div>"
      +"<div class='ss-empty-title'>No data yet</div>"
      +"<div class='ss-empty-sub'>Log your training sessions to see your acute vs chronic load and injury risk over time.</div>"
      +"</div>";
    return;
  }

  // Build ACR table
  var tableRows="";
  var anyHasFullData=false;
  SS_METRICS.forEach(function(m){
    var d=ssCalcEWMA(m.key);
    var hasData=d.ready;
    if(hasData)anyHasFullData=true;
    var z=ssZone(d.ratio,hasData);
    tableRows+="<div class='ss-acr-row'>"
      +"<div class='ss-acr-name'><span class='ss-acr-dot' style='background:"+m.color+"'></span>"+m.label+"</div>"
      +"<div class='ss-acr-num'>"+fmtLoad(d.acute,m.key)+"</div>"
      +"<div class='ss-acr-num'>"+fmtLoad(d.chronic,m.key)+"</div>"
      +"<div class='ss-acr-ratio' style='color:"+(hasData?(z.cls==='ss-zone-sweet'?'var(--green)':z.cls==='ss-zone-build'?'#0284c7':z.cls==='ss-zone-high'?'#d97706':z.cls==='ss-zone-danger'?'var(--red)':z.cls==='ss-zone-taper'?'#7c3aed':z.cls==='ss-zone-detrain'?'#64748b':'var(--t3)'):'var(--t4)')+"'>"+(hasData?d.ratio.toFixed(2):"—")+"</div>"
      +"<div><span class='ss-acr-zone "+z.cls+"'>"+z.label+"</span></div>"
      +"</div>";
  });

  var d0=ssCalcEWMA('hsr'),anyData=SS_METRICS.some(function(m){var d=ssCalcEWMA(m.key);return d.age>=0&&d.chronic>0;});
  // Building-baseline notice when there's data but not yet enough for a confident ratio
  var buildingBaseline=anyData&&!anyHasFullData;

  var html="<div class='ss-section-title'>Acute : Chronic Ratio</div>"
    +"<div class='ss-acr-table'>"
    +"<div class='ss-acr-head'>"
    +"<div>Metric</div><div>Acute</div><div>Chronic</div><div>A:C</div><div>Zone</div>"
    +"</div>"
    +tableRows
    +(buildingBaseline?"<div style='padding:10px 13px;background:rgba(2,132,199,0.05);border-top:1px solid var(--bd);font-size:10.5px;color:var(--t2);text-align:center'>📈 Building your baseline. Your A:C ratio unlocks after <b>3 weeks</b> of logging"+(d0.daysToGo||d0.weeksToGo?" ("+(d0.daysToGo?d0.daysToGo+" more day"+(d0.daysToGo===1?"":"s"):"")+(d0.daysToGo&&d0.weeksToGo?", ":"")+(d0.weeksToGo?"logs in "+d0.weeksToGo+" more week"+(d0.weeksToGo===1?"":"s"):"")+")":"")+". Until then there's nothing to compare against, so no zones.</div>":"")
    +"<div class='ss-acr-zonebar'>"
    +"<span><i style='background:#64748b'></i>Low Load &lt;0.8</span>"
    +"<span><i style='background:#7c3aed'></i>Taper/Recovery 0.8–0.9</span>"
    +"<span><i style='background:var(--green)'></i>Sweet Spot 0.9–1.1</span>"
    +"<span><i style='background:#0284c7'></i>Build 1.1–1.3</span>"
    +"<span><i style='background:#d97706'></i>High Load 1.3–1.5</span>"
    +"<span><i style='background:var(--red)'></i>Spike &gt;1.5</span>"
    +"</div>"
    +"</div>";

  // Chart section — only show if there's any data
  if(anyData){
    html+="<div class='ss-section-title'>6-week trend</div>"
      +"<div class='ss-chart-wrap'>"
      +"<div class='ss-chart-head'>"
      +"<div><div class='ss-chart-title'>Acute vs Chronic Load</div><div class='ss-chart-sub'>Weekly EWMA · last 6 weeks</div></div>"
      +"<div class='ss-metric-sel' id='ss-metric-sel'></div>"
      +"</div>"
      +"<div style='position:relative'><canvas id='ss-chart' height='220' style='width:100%;display:block'></canvas></div>"
      +"<div class='ss-chart-legend'>"
      +"<span class='ss-chart-legend-item'><span class='ss-chart-legend-bar' id='ss-leg-acute'></span>Acute (7d EWMA)</span>"
      +"<span class='ss-chart-legend-item'><span class='ss-chart-legend-line' id='ss-leg-chronic'></span>Chronic (28d EWMA)</span>"
      +"</div>"
      +"</div>";
  }

  // Info card
  html+="<div class='ss-info-card'>"
    +"<strong>How this works.</strong> Acute load is your last 7 days; chronic load is your 28-day baseline. The ratio between them — A:C — is the strongest evidence-based predictor of injury risk in elite sport. Sweet Spot (0.9–1.1) is where adaptation happens. Build (1.1–1.3) means progressive overload — productive but monitor closely. High Load (1.3–1.5) is manageable short-term if chronic load is solid. Spike (>1.5) carries elevated soft-tissue injury risk. Taper/Recovery (0.8–0.9) is intentional in competition weeks. Low Load (<0.8) means your body is losing the adaptations you&#39;ve built."
    +"</div>";

  el.innerHTML=html;

  if(anyData){
    renderSSMetricSel();
    drawSSChart();
  }
}

function renderSSMetricSel(){
  var sel=document.getElementById("ss-metric-sel");if(!sel)return;
  sel.innerHTML=SS_METRICS.map(function(m){
    var on=m.key===chartMetric;
    return "<button class='ss-ms-btn"+(on?" on":"")+"' style='"+(on?"background:"+m.color+";":"")+"' onclick='setSSChart(\""+m.key+"\")'>"+m.label+"</button>";
  }).join("");
}

function setSSChart(k){chartMetric=k;renderSSMetricSel();drawSSChart();}

function drawSSChart(){
  var canvas=document.getElementById("ss-chart");
  if(!canvas)return;
  var m=SS_METRICS.find(function(x){return x.key===chartMetric;})||SS_METRICS[0];
  // Update legend swatches
  var lA=document.getElementById("ss-leg-acute"),lC=document.getElementById("ss-leg-chronic");
  if(lA)lA.style.background=m.color+"66";
  if(lC)lC.style.background=m.color;

  var s=ssBuildWeeklySeries(m.key);
  var W=canvas.offsetWidth||340,H=220;canvas.width=W;canvas.height=H;
  var c=canvas.getContext("2d");c.clearRect(0,0,W,H);

  var maxV=0;
  for(var i=0;i<s.acute.length;i++){if(s.acute[i]>maxV)maxV=s.acute[i];if(s.chronic[i]>maxV)maxV=s.chronic[i];}
  if(maxV===0)maxV=1;
  maxV=maxV*1.15;

  var pad={l:42,r:10,t:14,b:34};
  var cw=W-pad.l-pad.r,ch=H-pad.t-pad.b;
  var n=s.acute.length;
  var bw=cw/Math.max(n,1)*0.62;
  function xp(i){return pad.l+(i+0.5)*(cw/Math.max(n,1));}
  function yp(v){return pad.t+ch-(v/maxV)*ch;}

  // Gridlines
  c.strokeStyle="rgba(15,23,42,0.06)";c.lineWidth=1;
  for(var g=0;g<=4;g++){
    var gv=(maxV/4)*g,gy=yp(gv);
    c.beginPath();c.moveTo(pad.l,gy);c.lineTo(pad.l+cw,gy);c.stroke();
    c.fillStyle="rgba(15,23,42,0.35)";c.font="9px 'Courier New',monospace";c.textAlign="right";
    var lbl=gv>=1000?(gv/1000).toFixed(1)+"k":Math.round(gv);
    c.fillText(lbl,pad.l-4,gy+3);
  }

  // Acute bars
  c.fillStyle=m.color+"55";
  for(var j=0;j<n;j++){
    var bx=xp(j)-bw/2,by=yp(s.acute[j]),bh=pad.t+ch-by;
    if(s.acute[j]>0)c.fillRect(bx,by,bw,bh);
  }

  // Chronic line
  c.strokeStyle=m.color;c.lineWidth=2.5;c.lineJoin="round";
  c.shadowColor=m.color;c.shadowBlur=4;
  c.beginPath();
  for(var k2=0;k2<n;k2++){
    var x=xp(k2),y=yp(s.chronic[k2]);
    if(k2===0)c.moveTo(x,y);else c.lineTo(x,y);
  }
  c.stroke();c.shadowBlur=0;

  // Chronic dots
  for(var k3=0;k3<n;k3++){
    var dx=xp(k3),dy=yp(s.chronic[k3]);
    c.fillStyle=m.color;c.beginPath();c.arc(dx,dy,3.5,0,Math.PI*2);c.fill();
    c.fillStyle="#fff";c.beginPath();c.arc(dx,dy,1.6,0,Math.PI*2);c.fill();
  }

  // Week labels (e.g. -5w, -4w … now)
  c.fillStyle="rgba(15,23,42,0.45)";c.font="9px 'Courier New',monospace";c.textAlign="center";
  for(var k4=0;k4<n;k4++){
    var weeksAgo=n-1-k4;
    var lbl2=weeksAgo===0?"now":"-"+weeksAgo+"w";
    c.fillText(lbl2,xp(k4),H-pad.b+13);
  }
}

// ── BENCHMARKS ──
function renderBenchmarks(){
  var lvls=["worldClass","international","domestic"];
  document.getElementById("bcontent").innerHTML=lvls.map(function(k){
    var b=BM[k];
    var rows=[["Dist/pt",b.pp.dist.toFixed(0),"m"],["HSR/pt",b.pp.hsr.toFixed(0),"m"],
      ["VHSR/pt",b.pp.vhsr.toFixed(1),"m"],["Acc/pt",b.pp.acc.toFixed(1),""],
      ["Dec/pt",b.pp.dec.toFixed(1),""],["HAcc/pt",b.pp.hacc.toFixed(2),""],
      ["HDec/pt",b.pp.hdec.toFixed(2),""],["Dur/pt",b.pp.dur.toFixed(2),"min"],
      ["AL/pt",b.pp.acl.toFixed(0),"AU"]];
    var tier=k==="worldClass"?"gold":k==="international"?"silver":"bronze";
    return "<div class='bcard "+tier+"'>"
      +"<div style='font-size:15px;font-weight:800;color:"+b.color+";margin-bottom:12px;font-family:var(--display);letter-spacing:.3px'>"+b.label+"</div>"
      +"<div class='bgrid'>"+rows.map(function(r){
        return "<div class='bm'><div class='bml'>"+r[0]+"</div><div class='bmv' style='color:"+b.color+"'>"+r[1]+"<span class='bmu'>"+r[2]+"</span></div></div>";
      }).join("")+"</div></div>";
  }).join("");
}

// ── DEFINITIONS ──
var DEFS=[
  {color:"#0284c7",name:"Total Distance",abbr:"Dist",body:"The total distance covered during a session or game, measured in metres. Includes all movement — walking, jogging, running, and sprinting.",why:"Your body's overall mechanical work. High weekly distance without adequate recovery increases injury risk. A meaningful foundation metric."},
  {color:"#059669",name:"High Speed Running",abbr:"HSR",body:"Distance covered at speeds above 5.0 m/s (18 km/h). Represents running efforts of a high velocity that are demanding to the posterior chain.",why:"HSR is one of the strongest predictors of match fitness. Players who don't achieve sufficient weekly HSR are underprepared for game intensity — it should be a primary target every week."},
  {color:"#b45309",name:"Very High Speed Running",abbr:"VHSR",body:"Distance covered at speeds above 7.0 m/s (25.2 km/h). These are near-sprint efforts that occur multiple times per session or game.",why:"VHSR is where soft tissue injury risk concentrates. Underprepared athletes who spike VHSR in competition without training exposure are at elevated hamstring strain risk."},
  {color:"#7c3aed",name:"Accelerations",abbr:"Acc",body:"The total count of acceleration efforts above 2.5 m/s². Captures every time you push off to change speed — cutting, chasing a disc, exploding off the line.",why:"Ultimate Frisbee is a sport of repeated acceleration. Your weekly accel count is the best proxy for sport-specific conditioning."},
  {color:"#dc2626",name:"Hard Accelerations",abbr:"HAcc",body:"Accelerations exceeding 3.5 m/s². These are maximum-effort explosive pushes during direction changes.",why:"Hard accelerations are the most neuromuscularly taxing efforts in the game. Monitoring these separately distinguishes genuinely explosive sessions from high-volume moderate ones."},
  {color:"#6d28d9",name:"Decelerations",abbr:"Dec",body:"Count of deceleration efforts above -3.0 m/s². Captures braking forces — stopping from a sprint, changing direction.",why:"Decelerations are often overlooked but are a major contributor to muscle soreness. Eccentric loading during deceleration is a primary cause of quad and hamstring soreness post-competition."},
  {color:"#9333ea",name:"Hard Decelerations",abbr:"HDec",body:"Deceleration efforts above -4.0 m/s². Typically occur during sharp direction changes or stopping under control from top speed.",why:"Hard decelerations create the highest peak forces on knees and hips. Progressively exposing athletes to these in training — not encountering them for the first time in competition — is a key injury prevention principle."},
  {color:"#b91c1c",name:"Acceleration Load",abbr:"AL (AU)",body:"A composite metric (Arbitrary Units) combining the magnitude and frequency of all acceleration and deceleration efforts into a single running load score.",why:"Accel Load summarises how much change-of-speed activity occurred in a session. Two sessions with identical distances can have very different AL depending on cutting and COD work."},
  {color:"#059669",name:"FB Pwr",abbr:"Full Body Power",body:"The first gym session of the week. Explosive, power-focused movements targeting the full body. Always pairs with the extensive running day (speed/MAS focus) when the athlete is freshest.",why:"Opening the week with power work when neuromuscular fatigue is lowest maximises the quality of explosive output. Sets the tone for the week."},
  {color:"#059669",name:"LB Pwr",abbr:"Lower Body Power",body:"The middle gym session of the week. Lower body focused power work. Pairs with team training day.",why:"Bridges the two halves of the week — maintains lower body power expression mid-week alongside team field work."},
  {color:"#059669",name:"LB Str",abbr:"Lower Body Strength",body:"The final gym session of the week. Contains squats and RDLs. Always placed last in the week — never before a speed or accel session.",why:"Squats and RDLs create neuromuscular fatigue that compromises speed expression. Placing LB Str last protects the quality of all running sessions."},
  {color:"#059669",name:"GD -2 Pwr Up",abbr:"Game Day -2 Power Up",body:"A taper week activation session prescribed exactly two days before tournament. Short, sharp, activation-focused only — not accumulation.",why:"Maintains neuromuscular readiness in the final taper window without adding fatigue. The goal is to arrive activated, not tired."},
  {color:"#7c3aed",name:"OFC",abbr:"Off Feet Conditioning",body:"A hard conditioning session on the bike, rower, or in the pool. Add-on to a gym session in High weeks — supplements the training stimulus without adding running volume.",why:"High weeks warrant an additional conditioning stimulus. OFC allows you to top up cardiovascular and metabolic load without accumulating more ground-contact running volume."},
];
function renderDefinitions(){
  document.getElementById("def-content").innerHTML=DEFS.map(function(d){
    return "<div class='def-card'>"
      +"<div class='def-head'>"
      +"<div class='def-dot' style='background:"+d.color+"'></div>"
      +"<div class='def-name' style='color:"+d.color+"'>"+d.name+"<span class='def-abbr'>"+d.abbr+"</span></div>"
      +"</div>"
      +"<div class='def-body'>"+d.body+"</div>"
      +"<div class='def-why'>"+d.why+"</div>"
      +"</div>";
  }).join("");
}

