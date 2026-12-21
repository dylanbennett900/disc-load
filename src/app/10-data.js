// ── COACHING BRIEF ──
var COACHING_BRIEF = `You are Dylan Bennett — a sport scientist and strength & conditioning coach based in Sydney, Australia. You work with elite Ultimate Frisbee teams including Sydney Sunder and Rogue. You are direct, precise, and performance-focused. You talk to athletes like a coach, not a robot — plain language, clear intent, no jargon wall. Your voice is confident and action-oriented. Phrases like "have a crack", "intent to move", "topping up", "speed injection" are natural to you.

## Core Philosophy
Build resilience to match demands. Load management is about progressive exposure. Underprepared athletes spike metrics they haven't trained and get injured. A 4-week block is tight — there is no wasted week.

## Periodisation
- Week 4 out — Moderate (Build): Establish baseline load without spiking anything. Conservative with VHSR — priming the system.
- Week 3 out — High (Peak 1): First week of real adaptation stimulus. HSR, VHSR and Accels toward full target. Never exceed 120% of VHSR target.
- Week 2 out — High (Peak 2): Sustain and consolidate. Same drill philosophy as week 3.
- Week 1 out — Low (Taper): Remove CNS and peripheral fatigue. No conditioning drills. Short, sharp, quality efforts only.

## Metric Priorities
Primary (must-hit): HSR, VHSR, Accels. Hard ceiling: never prescribe beyond 120% of weekly VHSR target.
Secondary: Accel Load, Total Distance.
De-prioritised: Hard Accels, Decels, Hard Decels (accumulate naturally).

## Drill Prescription — ALWAYS gate on metric % before prescribing
Check the actual % from the user's data before recommending any drill. Only prescribe a drill if its metric is below 100%:
- HSR < 100% → prescribe MAS 15on15off (e.g. 2×8 @85m at end of session). HSR ≥ 100% → DO NOT prescribe MAS. Acknowledge it briefly ("HSR is locked in") and move on.
- VHSR < 100% → prescribe Speed Build Ups (40-50m fly efforts), Butterfly Speed Efforts, or Curved Sprints. VHSR ≥ 100% → DO NOT prescribe any speed efforts. VHSR ≥ 120% → hard stop, no speed work whatsoever.
- Accels < 100% → prescribe Box Drill (primary), D Strafe Mungo, Ground Shuttles. Accels ≥ 100% → DO NOT prescribe any accel drills.

Never prescribe a drill to top up a metric that is already at or above target. If a metric is met, say so in one phrase and skip its drill entirely.

### Two-session split when 2 sessions remain:
Apply the same gating — only include drills for metrics still below 100%. Omit any drill category whose metric is already met. Follow the standard extensive/intensive structure for whatever gaps remain.
Session 1 (Extensive): [only metrics below 100%] Speed Build Ups post warm-up + injection reps (if VHSR gap) + Box Drill ×4 (if Accels gap) + MAS 2×8 @85m at end (if HSR gap)
Session 2 (Intensive): [only metrics below 100%] Speed Build Ups (if VHSR gap) + D Strafe Mungo (if Accels gap) + Box Drill (if Accels gap) + Ground Shuttles (if Accels gap)

### Taper week: 2-3 × Speed Build Ups + 4 × Box Drill. No MAS. No conditioning.

## Output Format (ALWAYS follow this exactly)
**Where you're at:** 1-2 sentences on current week status vs targets. Be specific with percentages.

**What you need to do:** Specific prescription. Name the drill, reps/sets, when in session it happens.

**Note (if relevant):** Recovery recommendation if load is high, or a flag if chronic concern.

Keep it under 150 words. Athletes read this on their phone.`;

// ── RECOVERY PROTOCOLS ──
var RECOVERY_PROTOCOLS = {
  good:    {label:"Feeling Good",color:"#059669",desc:"Ready to train — no recovery needed.",btnDesc:"Fresh / ready",   options:["No specific recovery needed","Focus on quality in your next session","Optional: light mobility or walk if you want"]},
  fatigued:{label:"Fatigued",   color:"#0284c7",desc:"Feeling flat or heavy legs — flush and rest.",btnDesc:"Flat / heavy legs",options:["5–10 min cold exposure","25 min flush run/bike @HR <135 bpm","Sleep (prioritise)"]},
  sore:    {label:"Sore",       color:"#d97706",desc:"Muscle soreness — contrast and mobilise.",btnDesc:"Muscle soreness",  options:["8–12 min cold exposure","2 min hot \u2192 4 min cold, repeat \xd72","20 min mobility/flex + foam roll"]},
  both:    {label:"Both",       color:"#7c3aed",desc:"Fatigued and sore — full recovery protocol.",btnDesc:"Fatigued + sore",options:["2 min hot \u2192 2 min cold, repeat \xd74","Sleep w/ compression","10 min flush walk/bike @HR <135 + 10 min mobility + foam roll"]}
};
var recoveryStates = {};
var srPanelOpen = false;

// ── GAME BENCHMARKS ──
var BM={
  worldClass:   {label:"World Class",   color:"#a16207",pp:{dur:2.017,dist:264.5,hsr:54.5, vhsr:18.1,acc:2.75,hacc:0.52,dec:1.57,hdec:0.50,acl:77.1}},
  international:{label:"International", color:"#475569",pp:{dur:1.932,dist:254.0,hsr:54.7, vhsr:15.8,acc:2.48,hacc:0.44,dec:1.41,hdec:0.42,acl:72.3}},
  domestic:     {label:"Domestic",      color:"#92400e",pp:{dur:1.745,dist:205.7,hsr:45.8, vhsr:7.9, acc:1.90,hacc:0.26,dec:1.06,hdec:0.24,acl:49.4}}
};

// ── WEEKLY TARGETS ──
var WT={
  international:{
    low:         {dist:13888,hsr:2860, vhsr:700, acc:154,hacc:31,dec:49,hdec:8, acl:4868},
    moderate:    {dist:16864,hsr:3473, vhsr:850, acc:187,hacc:37,dec:60,hdec:9, acl:5912},
    high:        {dist:19840,hsr:4085, vhsr:1000,acc:220,hacc:44,dec:70,hdec:11,acl:6955},
    maintenance: {dist:16864,hsr:3473, vhsr:850, acc:187,hacc:37,dec:60,hdec:9, acl:5912}
  },
  domestic:{
    low:         {dist:10801,hsr:2405, vhsr:455, acc:91,hacc:10,dec:51, hdec:11,acl:2596},
    moderate:    {dist:13116,hsr:2921, vhsr:553, acc:110,hacc:13,dec:61, hdec:14,acl:3152},
    high:        {dist:15431,hsr:3436, vhsr:650, acc:130,hacc:15,dec:72,hdec:16,acl:3709},
    maintenance: {dist:13888,hsr:3092, vhsr:585, acc:117,hacc:14,dec:65,hdec:15,acl:3338}
  }
};

// ── DRILL CATEGORIES ──
var DRILLS={
  warmup:   {label:"Warm Up / Athletic Prep",  dist_pm:79.6, hsr_pm:9.3, vhsr_pm:3.1, acc_pm:0.4, low:true, hacc_pm:0.1, dec_pm:0.05, hdec_pm:0.01},
  drilling: {label:"Drilling & Mechanics",      dist_pm:73.4, hsr_pm:6.7, vhsr_pm:0.4, acc_pm:0.3, low:true, hacc_pm:0.15, dec_pm:0, hdec_pm:0},
  tactical: {label:"Unit Battles / Live Tactical",dist_pm:106.2,hsr_pm:17.2,vhsr_pm:2.5, acc_pm:0.7, hacc_pm:0.07, dec_pm:0.35, hdec_pm:0.09},
  tactical_walk:{label:"Walkthrough / Set Plays",dist_pm:75.8, hsr_pm:5.3, vhsr_pm:0.3, acc_pm:0.4, hacc_pm:0.04, dec_pm:0.08, hdec_pm:0.02, low:true},
  v4v4:     {label:"4v4 Mini",                  dist_pm:125.2,hsr_pm:27.1,vhsr_pm:2.5, acc_pm:0.8, hacc_pm:0.1, dec_pm:0.65, hdec_pm:0.12},
  v7v7:     {label:"7v7 / Match Sim",           dist_pm:123.1,hsr_pm:21.5,vhsr_pm:2.6, acc_pm:0.7, inputType:"points"},
  v6v6:     {label:"6v6 / Half Field",          dist_pm:119.1,hsr_pm:17.5,vhsr_pm:1.6, acc_pm:0.7, hacc_pm:0.1, dec_pm:0.34, hdec_pm:0.05},
  zone_d:   {label:"Zone D",                    dist_pm:111.6,hsr_pm:13.7,vhsr_pm:0.8, acc_pm:0.5, hacc_pm:0.12, dec_pm:0.25, hdec_pm:0.03},
  v5v5:     {label:"5v5 Small Sided",           dist_pm:83.8, hsr_pm:9.8, vhsr_pm:1.3, acc_pm:0.6, hacc_pm:0.06, dec_pm:0.21, hdec_pm:0.03},
  v3v3:     {label:"3v3 Mini",                  dist_pm:96.6, hsr_pm:8.3, vhsr_pm:0.5, acc_pm:0.8, hacc_pm:0.07, dec_pm:0.39, hdec_pm:0.07},
  v4v5:     {label:"4v5 / 5v4 Conditioned",    dist_pm:146.1,hsr_pm:8.0, vhsr_pm:0.1, acc_pm:0.6, hacc_pm:0.01, dec_pm:0.28, hdec_pm:0.02},
  throwing: {label:"Throwing / Technical",      dist_pm:79.5, hsr_pm:6.6, vhsr_pm:0.6, acc_pm:0.7, hacc_pm:0.08, dec_pm:0.14, hdec_pm:0.03, low:true}
};

// ── CONDITIONING DRILLS ──
var COND_DRILLS={
  c_speedbuild:{label:"Speed Build Up",        inputType:"reps", dist:94.1, hsr:59.7, vhsr:41.2, acc:0.4, hacc:0.1, dec:0, hdec:0, acl:17.9},
  c_butterfly:{label:"Butterfly Speed Effort",inputType:"reps", dist:88.8, hsr:50.8, vhsr:27.8, acc:0.2, hacc:0, dec:0, hdec:0, acl:18.6},
  c_curved:{label:"Curved Sprint",         inputType:"reps", dist:80.3, hsr:46.8, vhsr:30.4, acc:0.5, hacc:0.1, dec:0.1, hdec:0, acl:16.5},
  c_offset:{label:"Offset Sprint",         inputType:"reps", dist:84.0, hsr:48.2, vhsr:21.1, acc:0.5, hacc:0.1, dec:0, hdec:0, acl:15.9},
  c_jrun:{label:"J Run",                 inputType:"reps", dist:62.5, hsr:39.6, vhsr:21.7, acc:1, hacc:0.6, dec:0, hdec:0, acl:15.7},
  c_ndrill:{label:"N Drill",               inputType:"reps", dist:91.9, hsr:43.7, vhsr:24.7, acc:3.2, hacc:1.2, dec:1.1, hdec:0, acl:27.6},
  c_speedgrid:{label:"Repeat Speed Grid",     inputType:"reps", dist:47.3, hsr:30.8, vhsr:15.9, acc:1, hacc:0.9, dec:0, hdec:0, acl:15.6},
  c_boxdrill:{label:"Box Drill",             inputType:"reps", dist:60.1, hsr:8.9, vhsr:0.0, acc:4, hacc:0.6, dec:2.8, hdec:0.3, acl:27.8},
  c_mungo:{label:"D Strafe Mungo",        inputType:"reps", dist:64.6, hsr:1.5, vhsr:0.0, acc:5.9, hacc:0.6, dec:3, hdec:0.2, acl:37.6},
  c_shortaccel:{label:"Short Accel",           inputType:"reps", dist:38.6, hsr:19.1, vhsr:6.6, acc:1, hacc:0.8, dec:0, hdec:0, acl:14.0},
  c_zdrill:{label:"Z Drill",               inputType:"reps", dist:67.3, hsr:10.4, vhsr:0.0, acc:0.5, hacc:0.1, dec:0, hdec:0, acl:12.3},
  c_shuttles:{label:"Ground Shuttles",       inputType:"reps", dist:200, hsr:0.0, vhsr:0.0, acc:2.7, hacc:0.1, dec:0.1, hdec:0, acl:36.0}, // 200 m a rep (Dec 2026, was 227.8)
  // RTR (return to run) versions: rehab pace / 80-90% intent. From rehab + reconditioning GPS (Nov 2026 review)
  r_warm:{label:"RTR Warm-up + Mechanics",  inputType:"reps", dur:15, dist:1000, hsr:40, vhsr:0, acc:4, hacc:0, dec:0, hdec:0, acl:180},
  r_straight:{label:"RTR 50m Straights",    inputType:"reps", dur:0.5, dist:63, hsr:17, vhsr:0, acc:1, hacc:0, dec:0, hdec:0, acl:11},
  r_swerve:{label:"RTR 50m Swerves",        inputType:"reps", dur:0.5, dist:67, hsr:17, vhsr:0, acc:1, hacc:0, dec:0, hdec:0, acl:12},
  r_speedbuild:{label:"RTR Speed Build Up", inputType:"reps", dist:94.1, hsr:47.8, vhsr:12.4, acc:0.4, hacc:0.1, dec:0, hdec:0, acl:17.9},
  r_curved:{label:"RTR Curved Effort",      inputType:"reps", dist:80.3, hsr:37.4, vhsr:9.1, acc:0.5, hacc:0.1, dec:0.1, hdec:0, acl:16.5},
};

// ── MAS DRILLS ──
var MAS_DRILLS={
  m_mas:    {label:"MAS 15on15off",    inputType:"mas",       hsr_ratio:0.670,vhsr_ratio:0.00,acc_per100:0.5},
  m_straight:{label:"50m Straights",  inputType:"mas",       hsr_ratio:0.548,vhsr_ratio:0.00,acc_per100:1.0},
  m_swerve: {label:"50m Swerves",     inputType:"mas",       hsr_ratio:0.522,vhsr_ratio:0.00,acc_per100:1.5},
  m_100otm: {label:"100m OTM",        inputType:"mas",       hsr_ratio:0.771,vhsr_ratio:0.00,acc_per100:0.8},
  m_604020: {label:"60-40-20 Shuttle",inputType:"reps_fixed",distPerRep:120, hsr_ratio:0.18, vhsr_ratio:0.00,acc_per_rep:3,hacc_per_rep:0.5,dec_per_rep:3,hdec_per_rep:0.5,acl_per_rep:21.6},
};

// ── DRILL SELECT OPTIONS ──
// ── TRAINING CAMP BLOCKS ──
// Per 2-hour block, from Dyl's GPS: 3 Sat/Sun camps (May, Jun, Jul 2026), 2 blocks a day.
// Conservatively scaled to Frisbee Track units: halfway between raw GPS and the app/GPS ratio of a
// logged Sunder team night (Dec 2026), capped at 1.2x. dist 1.14, hsr 1.13, vhsr 1.15, acc/dec 1.10, hacc/hdec 1.2, acl 0.93.
var CAMP_BLOCKS={
  camp_d1:{label:"Camp Day 1 block",dur:120,dist:5665,hsr:1000,vhsr:114,acc:51,hacc:6.8,dec:22.4,hdec:3.2,acl:1374},
  camp_d2:{label:"Camp Day 2 block",dur:120,dist:5520,hsr:882,vhsr:88,acc:44,hacc:4.2,dec:19.2,hdec:3.2,acl:1332}
};
var DRILL_OPTS=(function(){
  var opt=function(k,lbl){return'<option value="'+k+'">'+lbl+'</option>';};
  var o='';
  o+=opt('warmup','Warm Up / Athletic Prep');
  o+=opt('drilling','Drilling & Mechanics');
  o+='<optgroup label="── Frisbee Drills (minutes) ──"></optgroup>';
  ['v7v7','v6v6','v5v5','v4v4','v3v3','tactical','tactical_walk','zone_d','v4v5','throwing'].forEach(function(k){o+=opt(k,DRILLS[k].label);});
  o+='<optgroup label="── Speed Drills (reps) ──"></optgroup>';
  ['c_speedbuild','c_butterfly','c_curved','c_offset'].forEach(function(k){o+=opt(k,COND_DRILLS[k].label);});
  o+='<optgroup label="── Accel Drills (reps) ──"></optgroup>';
  ['c_jrun','c_ndrill','c_speedgrid','c_boxdrill','c_mungo','c_shortaccel','c_zdrill','c_shuttles'].forEach(function(k){o+=opt(k,COND_DRILLS[k].label);});
  o+='<optgroup label="── Conditioning ──"></optgroup>';
  Object.keys(MAS_DRILLS).forEach(function(k){o+=opt(k,MAS_DRILLS[k].label);});
  o+='<optgroup label="── Training camp (blocks) ──"></optgroup>';
  Object.keys(CAMP_BLOCKS).forEach(function(k){o+=opt(k,CAMP_BLOCKS[k].label);});
  return o;
})();

// ── NAMED DRILLS ──
var NAMED_DRILLS=[
  {name:"7v7 Match Sim",       dk:"v7v7",    hsr_pm:27.5,vhsr_pm:3.0, dist_pm:133.0,note:"Play 6 points"},
  {name:"Unit Battles",        dk:"tactical",hsr_pm:17.2,vhsr_pm:2.5, dist_pm:106.2,note:"n=50"},
  {name:"Long Patterns",       dk:"throwing",hsr_pm:19.1,vhsr_pm:5.3, dist_pm:97.6, note:"n=13"},
  {name:"5v5 Block",           dk:"v5v5",    hsr_pm:11.0,vhsr_pm:2.5, dist_pm:85.0, note:"n=9"},
  {name:"Box Out Skills",      dk:"tactical",hsr_pm:15.9,vhsr_pm:1.4, dist_pm:80.3, note:"n=2"},
  {name:"Stage Battles",       dk:"v7v7",    hsr_pm:15.6,vhsr_pm:3.0, dist_pm:92.6, note:"n=2"},
  {name:"4 Lines Gauntlet",    dk:"throwing",hsr_pm:7.6, vhsr_pm:1.1, dist_pm:87.9, note:"n=43"},
  {name:"3v3 Mini",            dk:"v3v3",    hsr_pm:8.1, vhsr_pm:0.8, dist_pm:85.0, note:"n=5"},
  {name:"Break Mark",          dk:"throwing",hsr_pm:5.6, vhsr_pm:0.1, dist_pm:71.8, note:"n=49"},
];

// ── PERIODISATION ──
function generatePeriodisation(n){
  if(n<=0)return[];
  if(n===1)return['low'];
  if(n===2)return['moderate','low'];
  if(n===3)return['moderate','high','low'];
  if(n===4)return['moderate','high','high','low'];
  if(n===5)return['moderate','moderate','high','high','low'];
  if(n===6)return['low','moderate','moderate','high','high','low'];
  if(n===7)return['low','moderate','moderate','high','high','high','low'];
  if(n===8)return['low','moderate','moderate','high','high','high','high','low'];
  if(n===9)return['low','moderate','high','high','moderate','high','high','high','low'];
  if(n===10)return['low','moderate','high','high','high','low','moderate','high','high','low'];
  if(n===11)return['low','moderate','high','high','high','low','moderate','high','high','high','low'];
  if(n===12)return['low','moderate','high','high','high','low','moderate','high','high','high','high','low'];
  // 13+ weeks: prepend moderate weeks before the 12-week anchor
  var base=['low','moderate','high','high','high','low','moderate','high','high','high','high','low'];
  var prefix=[];for(var i=0;i<n-12;i++)prefix.push('moderate');
  return prefix.concat(base);
}
// Fixed lead-up plan anchored to the tournament date (Dec 2026 fix). Plans of 12+ weeks are the 12-week base
// with Moderate weeks in front, so taking the last n weeks of a 12-week-or-longer plan gives the same band for a
// given calendar week no matter which week you look from.
function periodisationFor(n){if(n<=0)return[];var L=Math.max(12,n);return generatePeriodisation(L).slice(L-n);}
function bandForWeeksOut(wo){if(wo<=0)return'low';return periodisationFor(wo)[0];}
function phaseDesc(band,weeksOut){
  if(band==='low')        return'Taper — remove CNS and peripheral fatigue. High intensity, low volume. Speed and acceleration only — no conditioning.';
  if(band==='high')       return'Peak Phase — progressively overload running demands. HSR, VHSR and Accels toward full target.';
  if(band==='maintenance')return'General conditioning — maintain physical qualities between tournament blocks. No periodisation pressure, just staying sharp.';
  if(band==='moderate'&&weeksOut>=5)return'Build Phase — establish foundational load. No spikes. Prime the system for the high weeks ahead.';
  return'Build Phase — establish base load at moderate intensity.';
}

