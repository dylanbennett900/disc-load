var COACH_UID='c0b4da2f-8ee8-4926-8b27-0d095cab8e17';
var OFFER_LABEL={coaching:'Custom coaching',rehab:'Injury rehab',speed:'Speed sessions',selfserve:'Self-serve'};
var KEY_STORE='dbsp_roster_key',tab='client',teamMembers={},teamCodes=[],byUser={},rkey=null,clients=[],notes={},appUsers=[],loads={},filter='active',editing=null,progId=null,expanded={},todos=[],tFilter='open',tEditing=null,athletes={},sessBy={},ftOpen={},profiles={},ciBy={},teamSettings={},clientPhases={},teamBands={},teamRefs={},teamPlans={};
var main=document.getElementById('main');

function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function today(){var d=new Date();d.setHours(0,0,0,0);return d}
function parseD(s){if(!s)return null;var p=String(s).slice(0,10).split('-');return new Date(+p[0],+p[1]-1,+p[2])}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function daysUntil(s){var d=parseD(s);return d?Math.round((d-today())/86400000):null}
function fmtD(s){var d=parseD(s);return d?d.toLocaleDateString('en-AU',{weekday:'short',day:'numeric',month:'short'}):'—'}
function fmtShort(s){var d=parseD(s);return d?d.toLocaleDateString('en-AU',{day:'numeric',month:'short'}):'—'}
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},1800)}

// ── Runway: days of program left in TeamBuildr ──
function runway(c){
  var n=daysUntil(c.programmed_until);
  if(n===null)return{cls:'grey',n:null,txt:'Not set',rank:-1};
  if(n<0)return{cls:'red',n:n,txt:'Ran out '+(-n)+'d ago',rank:n};
  if(n<7)return{cls:'red',n:n,txt:n===0?'Last session today':n+'d left',rank:n};
  if(n<=14)return{cls:'amber',n:n,txt:n+'d left',rank:n};
  return{cls:'green',n:n,txt:n+'d left',rank:n};
}
// ── Where they're up to in the block ──
function blockPos(c){
  var s=parseD(c.block_start);if(!s)return null;
  var wk=Math.floor((today()-s)/(7*86400000))+1,len=+c.block_weeks||null;
  var end=null;if(len){end=new Date(s);end.setDate(s.getDate()+len*7-1);}
  if(wk<1)return{txt:'Starts '+fmtShort(c.block_start),end:end};
  if(len&&wk>len)return{txt:'Block finished',end:end,over:true};
  return{txt:'Week '+wk+(len?' of '+len:''),end:end};
}

// ── Load (same EWMA as Frisbee Track's Sport Sci tab) ──
// New players get no ratio (and so no spike / low flags) until their first log is 21+ days old and logs fall in 3+ weeks.
// EWMA runs from the first log (max 90 days) seeded with the average daily load of the first 14 days, not from zero.
var ACWR_MIN_DAYS=21,ACWR_MIN_WEEKS=3;
function acwr(pts,t){ // pts: [{d:Date,v:number}]
  var first=null,wks={};
  pts.forEach(function(p){if(!p.d||p.d>t)return;if(!first||p.d<first)first=p.d;var w=new Date(p.d);w.setDate(p.d.getDate()-((p.d.getDay()+6)%7));wks[w.toDateString()]=1});
  if(!first)return{ratio:null,baseline:false};
  var age=Math.round((t-first)/86400000),weeks=Object.keys(wks).length;
  if(age<ACWR_MIN_DAYS||weeks<ACWR_MIN_WEEKS)return{ratio:null,baseline:true,age:age,weeks:weeks};
  var n=Math.min(age+1,90),start=new Date(t);start.setDate(t.getDate()-(n-1));var daily=new Array(n).fill(0);
  pts.forEach(function(p){if(!p.d)return;var i=Math.round((p.d-start)/86400000);if(i>=0&&i<n)daily[i]+=p.v});
  var m=Math.min(14,n),seed=0;for(var i=0;i<m;i++)seed+=daily[i];seed/=m;
  var a=seed,c=seed;daily.forEach(function(v){a=v*(2/8)+a*(6/8);c=v*(2/29)+c*(27/29)});
  return{ratio:c>0?a/c:null,baseline:false};
}
function calcLoad(rows){
  var t=today(),start=new Date(t);start.setDate(t.getDate()-41);
  var daily=new Array(42).fill(0),wk={hsr:0,n:0},last=null;
  rows.forEach(function(r){
    var s=r.data||{};var d=parseD(s.date);if(!d)return;
    if(!last||d>last)last=d;
    var i=Math.round((d-start)/86400000);
    if(i>=0&&i<42)daily[i]+=(+s.hsr||0);
    if(i>=35&&i<42){wk.hsr+=(+s.hsr||0);wk.n++;}
  });
  var A=acwr(rows.map(function(r){var s=r.data||{};return{d:parseD(s.date),v:+s.hsr||0}}),t);
  return{wk:wk,ratio:A.ratio,baseline:A.baseline,last:last};
}
function zone(r){
  if(r===null||!isFinite(r))return{cls:'muted',l:'Building baseline'};
  if(r<0.8)return{cls:'amber',l:'Low load'};if(r<0.9)return{cls:'',l:'Taper/recovery'};
  if(r<=1.1)return{cls:'green',l:'Sweet spot'};if(r<=1.3)return{cls:'',l:'Build'};
  if(r<=1.5)return{cls:'amber',l:'High load'};return{cls:'red',l:'Spike'};
}

// ── API (passphrase-protected edge function) ──
async function api(action,payload){
  var res=await fetch(SUPABASE_URL+'/functions/v1/roster-api',{method:'POST',
    headers:{'Content-Type':'application/json','x-roster-key':rkey,'apikey':SUPABASE_ANON_KEY},
    body:JSON.stringify(Object.assign({action:action},payload||{}))});
  var j={};try{j=await res.json()}catch(e){}
  if(res.status===401){forget();throw new Error('Wrong passphrase')}
  if(!res.ok)throw new Error(j.error||('Error '+res.status));
  return j;
}
// ── Data ──
async function load(){
  var d;
  try{d=await api('list')}catch(e){if(rkey)main.innerHTML='<div class="empty">Couldn\'t load clients: '+esc(e.message)+'</div>';return}
  clients=d.clients||[];appUsers=d.users||[];
  notes={};(d.notes||[]).forEach(function(x){(notes[x.client_id]=notes[x.client_id]||[]).push(x)});
  teamMembers=d.teamMembers||{};teamCodes=d.teamCodes||[];todos=d.todos||[];dismissed={};(d.dismissals||[]).forEach(function(k){dismissed[k]=1});
  var by={};(d.sessions||[]).forEach(function(x){(by[x.user_id]=by[x.user_id]||[]).push(x)});sessBy=by;athletes=d.athletes||{};profiles=d.profiles||{};teamSettings=d.teamSettings||{};clientPhases=d.clientPhases||{};teamBands=d.teamBands||{};teamRefs=d.teamRefs||{};teamPlans=d.teamPlans||{};ciBy={};(d.checkins||[]).forEach(function(x){(ciBy[x.user_id]=ciBy[x.user_id]||[]).push(x)});
  loads={};
  clients.forEach(function(c){if(c.app_user_id)loads[c.app_user_id]=calcLoad(by[c.app_user_id]||[])});
  Object.keys(teamMembers).forEach(function(k){teamMembers[k].forEach(function(id){if(!loads[id])loads[id]=calcLoad(by[id]||[])})});
  document.getElementById('addBtn').style.display='';
  document.getElementById('tabs').style.display='flex';
  try{tab=localStorage.getItem('dbsp_roster_tab')||'today'}catch(e){}
  render();if(tdashId)renderTeamDash();if(sheetId)renderSheet();
}

function kindOf(c){return c.kind||'client'}
function setTab(t){tab=t;try{localStorage.setItem('dbsp_roster_tab',t)}catch(e){}render();window.scrollTo(0,0)}
function render(){
  if(tab==='todo')return renderTodos();
  if(tab==='today')return renderToday();
  main.classList.remove('wide');
  var isTeam=tab==='team',noun=isTeam?'team':'client';
  document.querySelectorAll('.tab').forEach(function(b){b.classList.toggle('on',b.dataset.t===tab)});
  document.getElementById('addBtn').textContent=isTeam?'+ Team':'+ Client';
  var hdr=document.querySelector('header');if(hdr)document.documentElement.style.setProperty('--hdrh',hdr.offsetHeight+'px');
  var all=clients.filter(function(c){return kindOf(c)===tab});
  var active=all.filter(function(c){return c.status==='active'});
  var rw=active.map(function(c){return{c:c,r:runway(c)}});
  var red=rw.filter(function(x){return x.r.cls==='red'}).length,amber=rw.filter(function(x){return x.r.cls==='amber'}).length,unset=rw.filter(function(x){return x.r.cls==='grey'}).length;
  var h='<div class="stats">'
   +'<div class="stat"><div class="k">Active '+noun+'s</div><div class="v">'+active.length+'</div></div>'
   +'<div class="stat"><div class="k">Program this week</div><div class="v '+(red?'red':'')+'">'+red+'</div></div>'
   +'<div class="stat"><div class="k">Due in 2 weeks</div><div class="v '+(amber?'amber':'')+'">'+amber+'</div></div>'
   +'<div class="stat"><div class="k">No date set</div><div class="v">'+unset+'</div></div></div>';
  var q=rw.filter(function(x){return x.r.cls!=='green'}).sort(function(a,b){return a.r.rank-b.r.rank});
  if(q.length){
    h+='<div class="sect">Needs programming</div><div class="queue">'+q.map(function(x){
      return '<div class="qrow" onclick="jump(\''+x.c.id+'\')"><span class="n">'+esc(x.c.name)+'</span>'
        +'<span class="d">'+(x.c.programmed_until?'to '+fmtShort(x.c.programmed_until):'')+'</span><span class="pill '+x.r.cls+'">'+x.r.txt+'</span></div>';
    }).join('')+'</div>';
  }
  if(!isTeam){
    var fl=active.filter(function(c){return c.app_user_id}).map(function(c){return{c:c,a:ftAnalyse(c)}}).filter(function(x){return x.a.flags.some(function(f){return f.cls!=='ok'})});
    if(fl.length){
      h+='<div class="sect">Frisbee Track flags</div><div class="queue">'+fl.map(function(x){
        var top=x.a.flags.filter(function(f){return f.cls!=='ok'})[0];
        return '<div class="qrow" onclick="jump(\''+x.c.id+'\')"><span class="n">'+esc(x.c.name)+'</span><span class="d">'+esc(top.t)+'</span><span class="pill '+(top.cls==='red'?'red':'amber')+'">'+x.a.flags.filter(function(f){return f.cls!=='ok'}).length+'</span></div>';
      }).join('')+'</div>';
    }
  }
  h+='<div class="bar">'+['active','paused','ended','all'].map(function(f){return '<button class="chip'+(filter===f?' on':'')+'" onclick="setFilter(\''+f+'\')">'+f+'</button>'}).join('')+'</div>';
  var list=all.filter(function(c){return filter==='all'||c.status===filter});
  if(!list.length)h+='<div class="empty">'+(all.length?'No '+filter+' '+noun+'s.':'No '+noun+'s yet. Tap <b>+ '+(isTeam?'Team':'Client')+'</b> to add your first one.')+'</div>';
  list.forEach(function(c){h+=card(c)});
  main.innerHTML=h;
}
function card(c){
  var r=runway(c),bp=blockPos(c),L=c.app_user_id?loads[c.app_user_id]:null,t=daysUntil(c.tournament_date);
  var ns=notes[c.id]||[],shown=expanded[c.id]?ns:ns.slice(0,2);
  return '<div class="card '+(c.status==='active'?r.cls:'off')+'" id="c-'+c.id+'"><div class="ctop"><div>'
    +'<div class="cname">'+esc(c.name)+'</div>'
    +'<div class="cmeta">'+(kindOf(c)==='team'
        ?'<span class="tag">Team</span>'+[c.team,c.squad_size?c.squad_size+' players':'',c.contact?'Contact: '+c.contact:''].filter(Boolean).map(esc).join(' · ')
        :'<span class="tag">'+esc(OFFER_LABEL[c.offer]||c.offer)+'</span>'+(c.team?esc(c.team):''))
      +(c.status!=='active'?' · '+esc(c.status):'')+'</div></div>'
    +'<div class="sp"></div><div class="acts">'+(kindOf(c)==='team'?'<button class="btn sm p" onclick="openTeam(\''+c.id+'\')">Squad dashboard</button>':'')+'<button class="btn sm'+(kindOf(c)==='team'?'':' p')+'" onclick="openProg(\''+c.id+'\')">Programmed to…</button><button class="btn sm" onclick="openEditor(\''+c.id+'\')">Edit</button></div></div>'
    +'<div class="grid">'
    +'<div class="cell"><div class="k">TeamBuildr runway</div><div class="v"><span class="big '+r.cls+'">'+r.txt+'</span>'
      +(c.programmed_until?'<br>Programmed to '+fmtD(c.programmed_until):'')+'</div></div>'
    +'<div class="cell"><div class="k">Where they\'re up to</div><div class="v">'
      +(c.block_name||c.phase||bp?(c.block_name?esc(c.block_name):'Current block')+(bp?' · <span class="'+(bp.over?'amber':'')+'">'+bp.txt+'</span>':'')
        +(c.phase?'<br>'+esc(c.phase):'')+(bp&&bp.end?'<br>Block ends '+fmtShort(iso(bp.end)):''):'<span class="muted">No block set</span>')
      +(c.next_tournament||c.tournament_date?'<br>'+esc(c.next_tournament||'Tournament')+(t!==null?' · '+(t>=0?t+'d out':'passed'):''):'')+'</div></div>'
    +(kindOf(c)==='team'?'<div class="cell"><div class="k">Frisbee Track squad</div><div class="v">'+teamLoadCell(c)+'</div></div>':'')
    +phaseCell(c)
    +'</div>'
    +(kindOf(c)==='client'?ftPanel(c):'')
    +clientTodos(c)
    +(c.goals?'<div class="goals"><b>Goals:</b> '+esc(c.goals)+'</div>':'')
    +'<div class="log"><div class="k">Change log</div>'
    +(shown.length?shown.map(function(x){return '<div class="note"><span class="dt">'+fmtShort(x.created_at)+'</span><span>'+esc(x.note)+'</span></div>'}).join(''):'<div class="note muted">No notes yet</div>')
    +(ns.length>2?'<button class="link" onclick="toggleNotes(\''+c.id+'\')">'+(expanded[c.id]?'Show less':'Show all '+ns.length)+'</button>':'')
    +'<form class="addnote" onsubmit="addNote(event,\''+c.id+'\')"><input placeholder="Add a note, e.g. swapped RDLs for hip thrusts (hamstring)" maxlength="300"><button class="btn sm">Add</button></form></div>'
    +'</div>';
}
function teamKeyOf(c){var t=teamCodes.find(function(x){return c.team_code&&String(x.code).toUpperCase()===String(c.team_code).toUpperCase()});return t&&t.team_key||null}
function phaseChips(cur,onclickArg){return [['p1','Phase 1'],['p2','Phase 2'],['p3','Phase 3']].map(function(o){return '<button class="chip'+(cur===o[0]?' on':'')+'" style="padding:5px 9px;margin:2px 4px 0 0" onclick="setFcPhase('+onclickArg+',\''+o[0]+'\')">'+o[1]+'</button>'}).join('')}
async function setFcPhase(kind,key,ph){
  try{await api('fc_phase',kind==='team'?{team_key:key,fc_phase:ph}:{user_id:key,fc_phase:ph})}catch(err){toast(err.message);return}
  toast('F&C phase set');await load();
}
function phaseCell(c){
  if(kindOf(c)==='team'){var tk=teamKeyOf(c);if(!tk)return '';
    return '<div class="cell"><div class="k">F&amp;C phase · whole team</div><div class="v">'+phaseChips(teamSettings[tk]||'p1','\'team\',\''+tk+'\'')+'</div></div>'
      +(tk!=='dbsp'?bandCell(c,tk):'');}
  if(!c.app_user_id)return '';
  var cur=clientPhases[c.app_user_id]||'p1';
  return '<div class="cell"><div class="k">F&amp;C phase (DBSP program)</div><div class="v">'+phaseChips(cur,'\'client\',\''+c.app_user_id+'\'')+'</div></div>';
}
// Coach-set lead-up: tap a week to cycle Auto, High, Build, Low, Auto. Saved for the whole team; the app uses it
// for every player's weekly band and targets. Auto weeks follow the plan anchored to the tournament date.
var BAND_CYCLE=[null,'high','moderate','low'];
function bandWeeks(c){
  var ws0=wkStart(today()),n=8;
  if(c.tournament_date){var wo=Math.ceil((parseD(c.tournament_date)-ws0)/(7*86400000));if(wo>0)n=Math.min(20,wo+1);}
  var out=[];for(var i=0;i<n;i++){var d=new Date(ws0);d.setDate(d.getDate()+7*i);out.push(d)}return out;
}
function bandCell(c,tk){
  var set=teamBands[tk]||{};
  var h='<div class="cell" style="grid-column:1/-1"><div class="k">Lead-up weeks · whole team <span class="muted" style="text-transform:none;letter-spacing:0">tap to set · dashed = auto</span></div><div class="v" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">';
  bandWeeks(c).forEach(function(d){var k=iso(d),b=set[k],auto=!b,eff=b||bandFor(d,c.tournament_date||null,null);
    var wo=c.tournament_date?Math.ceil((parseD(c.tournament_date)-d)/(7*86400000)):null;
    var col={high:'#059669',moderate:'#d97706',low:'#64748b',maintenance:'#0284c7'}[eff]||'#64748b';
    h+='<button class="chip" title="'+(auto?'Auto plan. Tap to set':'Set by you. Tap to change')+'" onclick="event.stopPropagation();cycleBand(\''+tk+'\',\''+k+'\')" style="padding:5px 8px;line-height:1.25;text-align:left;'+(auto?'opacity:.55;border-style:dashed;':'border-color:'+col+';')+'">'
      +'<span style="display:block;font-size:10px;color:var(--t3)">'+fmtShort(k)+(wo!==null&&wo<=0?' · event':'')+'</span><b style="color:'+col+'">'+esc((planFor(tk,d)||{}).label||bandName(eff,wo))+'</b></button>';});
  return h+'</div></div>';
}
async function cycleBand(tk,k){
  var wb=Object.assign({},teamBands[tk]||{}),cur=wb[k]||null,nx=BAND_CYCLE[(BAND_CYCLE.indexOf(cur)+1)%BAND_CYCLE.length];
  if(nx)wb[k]=nx;else delete wb[k];
  teamBands[tk]=wb;render();
  try{await api('week_bands',{team_key:tk,week_bands:wb});toast(nx?'Week set to '+bandName(nx,null):'Week back to auto')}catch(err){toast(err.message);await load()}
}
function teamLoadCell(c){
  if(!c.team_code)return '<span class="muted">No team code linked</span>';
  var ids=teamMembers[String(c.team_code).toUpperCase()]||[];
  if(!ids.length)return '<span class="muted">No players on '+esc(c.team_code)+' yet</span>';
  var Ls=ids.map(function(id){return loads[id]}).filter(Boolean);
  var active7=Ls.filter(function(L){return L.wk.n>0}).length;
  var rs=Ls.map(function(L){return L.ratio}).filter(function(r){return r!==null&&isFinite(r)});
  var avg=rs.length?rs.reduce(function(a,b){return a+b},0)/rs.length:null,z=zone(avg);
  var spike=rs.filter(function(r){return r>1.5}).length,low=rs.filter(function(r){return r<0.8}).length;
  return ids.length+' on app'+(c.squad_size?' of '+c.squad_size:'')+' · '+active7+' logged this week'
    +'<br>Avg ratio '+(avg!==null?avg.toFixed(2):'—')+' <span class="'+z.cls+'">'+z.l+'</span>'
    +(spike||low?'<br>'+(spike?'<span class="red">'+spike+' spiking</span>':'')+(spike&&low?' · ':'')+(low?'<span class="amber">'+low+' low</span>':''):'');
}
function loadCell(c,L){
  if(!c.app_user_id)return '<span class="muted">Not linked</span>';
  if(!L||!L.last)return '<span class="muted">No sessions logged</span>';
  var z=zone(L.ratio),ago=Math.round((today()-L.last)/86400000);
  return 'Last 7d: '+L.wk.n+' session'+(L.wk.n===1?'':'s')+' · HSR '+Math.round(L.wk.hsr)+'m'
    +'<br>Ratio '+(L.ratio!==null?L.ratio.toFixed(2):'—')+' <span class="'+z.cls+'">'+z.l+'</span>'
    +'<br><span class="'+(ago>7?'amber':'muted')+'">Last logged '+(ago===0?'today':ago+'d ago')+'</span>';
}
// ── Frisbee Track client dashboard (mirrors the app's targets + periodisation) ──
var FT_WT={
  international:{low:{dist:13888,hsr:2860,vhsr:700,acc:154,hacc:31,dec:49,hdec:8},moderate:{dist:16864,hsr:3473,vhsr:850,acc:187,hacc:37,dec:60,hdec:9},high:{dist:19840,hsr:4085,vhsr:1000,acc:220,hacc:44,dec:70,hdec:11},maintenance:{dist:16864,hsr:3473,vhsr:850,acc:187,hacc:37,dec:60,hdec:9}},
  domestic:{low:{dist:10801,hsr:2405,vhsr:455,acc:91,hacc:10,dec:51,hdec:11},moderate:{dist:13116,hsr:2921,vhsr:553,acc:110,hacc:13,dec:61,hdec:14},high:{dist:15431,hsr:3436,vhsr:650,acc:130,hacc:15,dec:72,hdec:16},maintenance:{dist:13888,hsr:3092,vhsr:585,acc:117,hacc:14,dec:65,hdec:15}}
};
var FT_METRICS=[['dist','Dist','m'],['hsr','HSR','m'],['vhsr','VHSR','m'],['acc','Acc',''],['hacc','H.Acc',''],['dec','Dec','']];
var BAND_LABEL={low:'Low',moderate:'Build',high:'Peak',maintenance:'Maintain'};
function bandName(b,wo){return b==='low'&&wo!==null&&wo<=1?'Taper':(BAND_LABEL[b]||b)}
function wkStart(d){var x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
function isoWk(d){var x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()+3-(x.getDay()+6)%7);var w1=new Date(x.getFullYear(),0,4);return 1+Math.round(((x-w1)/86400000-3+(w1.getDay()+6)%7)/7)}
function periodise(n){
  if(n<=0)return[];var P={1:['low'],2:['moderate','low'],3:['moderate','high','low'],4:['moderate','high','high','low'],5:['moderate','moderate','high','high','low'],6:['low','moderate','moderate','high','high','low'],7:['low','moderate','moderate','high','high','high','low'],8:['low','moderate','moderate','high','high','high','high','low'],9:['low','moderate','high','high','moderate','high','high','high','low'],10:['low','moderate','high','high','high','low','moderate','high','high','low'],11:['low','moderate','high','high','high','low','moderate','high','high','high','low']};
  if(P[n])return P[n];var base=['low','moderate','high','high','high','low','moderate','high','high','high','high','low'],pre=[];for(var i=0;i<n-12;i++)pre.push('moderate');return pre.concat(base);
}
function bandFor(ws,tourn,tk){
  var cb=tk&&teamBands[tk]&&teamBands[tk][iso(ws)];if(cb&&FT_WT.international[cb])return cb;
  if(!tourn)return['moderate','high','high','low'][isoWk(ws)%4];
  var wo=Math.ceil((parseD(tourn)-ws)/(7*86400000));
  if(wo<=0)return'low';var L=Math.max(12,wo);return periodise(L)[L-wo]; // fixed plan anchored to the tournament (Dec 2026 fix)
}
function num(v){return +v||0}
// ── Team plan targets (Dec 2026, mirrors the app's targetFor) ──
// Sunder / Rogue players: 100% = the team's full week in Frisbee Track units = team-night medians (teamRefs, last
// 28 days) + F&C speed and accel days (team median once 3+ logs, else the prescribed session) + conditioning done
// outside training (Rogue MAS, once). Scaled by band. Zones: under <60, light 60-80, on plan 80-115, above 115-135.
var BAND_FACTOR={low:0.70,moderate:0.85,high:1.00,maintenance:0.85};
var FC_PRESCRIBED={ // prescribed F&C session loads per team and phase, from the app's one-press logs
  sunder:{p1:{speed:{dist:3848,hsr:1727,vhsr:467,acc:19,hacc:4,dec:5,hdec:1},accel:{dist:2943,hsr:547,vhsr:162,acc:74,hacc:19,dec:41,hdec:5}},
          p2:{speed:{dist:3848,hsr:1727,vhsr:467,acc:19,hacc:4,dec:5,hdec:1},accel:{dist:2952,hsr:628,vhsr:229,acc:66,hacc:17,dec:33,hdec:4}},
          p3:{speed:{dist:3348,hsr:1419,vhsr:269,acc:15,hacc:4,dec:5,hdec:1},accel:{dist:2577,hsr:390,vhsr:99,acc:60,hacc:13,dec:33,hdec:4}}},
  rogue:{p1:{speed:{dist:2520,hsr:837,vhsr:467,acc:12,hacc:2,dec:1,hdec:0},accel:{dist:2583,hsr:482,vhsr:162,acc:65,hacc:17,dec:32,hdec:3}},
         p2:{speed:{dist:2520,hsr:837,vhsr:467,acc:12,hacc:2,dec:1,hdec:0},accel:{dist:2403,hsr:440,vhsr:165,acc:53,hacc:11,dec:24,hdec:2}},
         p3:{speed:{dist:2238,hsr:658,vhsr:343,acc:11,hacc:2,dec:1,hdec:0},accel:{dist:2403,hsr:440,vhsr:165,acc:53,hacc:11,dec:24,hdec:2}}}
};
var FC_OUTSIDE={rogue:{dist:1248,hsr:836,vhsr:0,acc:6,hacc:2,dec:3,hdec:1}}; // MAS 16 x 78 m, once a week outside team training
function teamNorm(tk){var R=tk&&tk!=='dbsp'&&teamRefs[tk];return !!(R&&R.nights&&Object.keys(R.nights).length)}
// Coach week plans (team_settings.week_plans, e.g. the Christmas break): only the listed team nights and F&C days,
// cond:false drops outside conditioning, factor replaces the band scaling. Mirrors the app.
function planFor(tk,ws){var p=(teamPlans[tk]||{})[iso(ws)];return p&&typeof p==='object'?p:null}
function teamTarget(tk,band,ws){
  var R=teamRefs[tk],W=ws?planFor(tk,ws):null,e={},add=function(x){if(x)FT_METRICS.forEach(function(m){e[m[0]]=(e[m[0]]||0)+num(x[m[0]])})};
  Object.keys(R.nights).forEach(function(k){if(!W||!W.nights||W.nights.indexOf(k)>=0)add(R.nights[k])});
  var P=(FC_PRESCRIBED[tk]||{})[teamSettings[tk]||'p1']||{};
  ['speed','accel'].forEach(function(t){if(W&&W.fc&&W.fc.indexOf(t)<0)return;add(R.fc&&R.fc[t]?R.fc[t]:P[t])});
  if(!(W&&W.cond===false))add(FC_OUTSIDE[tk]);
  var f=W&&W.factor?+W.factor:(BAND_FACTOR[band]||0.85),t={};FT_METRICS.forEach(function(m){t[m[0]]=Math.round((e[m[0]]||0)*f)});return t;
}
function okCut(norm){return norm?0.8:0.9}
function ftAnalyse(c){
  var uid=c.app_user_id,A=athletes[uid]||{},ctx='international'; // everyone on international targets (Nov 2026)
  var tk=c.team_key||null,norm=teamNorm(tk);
  var tourn=A.tournament&&A.tournament.date?A.tournament:(c.tournament_date&&daysUntil(c.tournament_date)>=0?{name:c.next_tournament||'Tournament',date:c.tournament_date}:null);
  var S=(sessBy[uid]||[]).map(function(r){var x=r.data||{};return{date:x.date,d:parseD(x.date),label:x.label||'',type:x.type||'',dist:num(x.dist),hsr:num(x.hsr),vhsr:num(x.vhsr),acc:num(x.acc),hacc:num(x.hacc),dec:num(x.dec),hdec:num(x.hdec),dur:num(x.dur)}}).filter(function(x){return x.d}).sort(function(a,b){return b.d-a.d});
  var t=today(),ws0=wkStart(t),weeks=[];
  function weekAt(off){
    var ws=new Date(ws0);ws.setDate(ws.getDate()-7*off);var we=new Date(ws);we.setDate(we.getDate()+7);
    var band=bandFor(ws,tourn?tourn.date:null,tk),tg=norm?teamTarget(tk,band,ws):FT_WT[ctx][band];
    var tot={dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,n:0},sess=[];
    S.forEach(function(x){if(x.d>=ws&&x.d<we){FT_METRICS.forEach(function(m){tot[m[0]]+=x[m[0]]});tot.n++;sess.push(x)}});
    // team training ticked in the app but not logged counts as the team median for that night
    if(norm&&A.gymDone){var R=teamRefs[tk];for(var dd=new Date(ws);dd<we&&dd<=today();dd.setDate(dd.getDate()+1)){var di=iso(dd);
      if(!A.gymDone[di+':team'])continue;
      if(sess.some(function(x){return x.date===di&&x.type==='training'&&!/Speed Day|Acceleration Day|^RTR|^rehab/i.test(x.label)}))continue;
      var nt=R.nights[String((dd.getDay()+6)%7+1)];
      if(!nt){var ks=Object.keys(R.nights);nt={};FT_METRICS.forEach(function(m){nt[m[0]]=ks.reduce(function(a,k){return a+num(R.nights[k][m[0]])},0)/ks.length})}
      FT_METRICS.forEach(function(m){tot[m[0]]+=num(nt[m[0]])});tot.n++;
      sess.push({date:di,d:new Date(dd),label:'Team training (ticked, not logged: team median)',type:'training',dist:num(nt.dist),hsr:num(nt.hsr),vhsr:num(nt.vhsr)});}}
    return{ws:ws,band:band,tg:tg,tot:tot,sess:sess,off:off};
  }
  for(var i=5;i>=0;i--)weeks.push(weekAt(i));
  var cur=weeks[5],last=S[0]||null,ago=last?Math.round((t-last.d)/86400000):null;
  // EWMA acute:chronic on HSR and VHSR (same constants as the app)
  function ewma(k){return acwr(S.map(function(x){return{d:x.d,v:x[k]}}),t)}
  var aH=ewma('hsr'),rH=aH.ratio,rV=ewma('vhsr').ratio,baseline=aH.baseline;
  var lastTop=S.filter(function(x){return x.vhsr>=50})[0],topAgo=lastTop?Math.round((t-lastTop.d)/86400000):null;
  var dow=(t.getDay()+6)%7,flags=[];
  // ── Daily check-ins ──
  var C=(ciBy[uid]||[]).slice().sort(function(a,b){return a.date<b.date?1:-1}),lastCi=C[0]||null,ciAgo=lastCi?Math.round((t-parseD(lastCi.date))/86400000):null;
  var activeNig=lastCi&&ciAgo<=3?(lastCi.niggles||[]):[];
  activeNig.forEach(function(n){if(+n.sev>=5)flags.push({cls:'red',t:'Niggle: '+nigTxt(n)})});
  if(lastCi){
    // same niggle area on 3+ consecutive days up to the latest check-in
    activeNig.forEach(function(n){var run=0,dd=parseD(lastCi.date);
      for(var k=0;k<C.length;k++){var cd=parseD(C[k].date),exp=new Date(dd);exp.setDate(dd.getDate()-run);
        if(cd.getTime()!==exp.getTime())break;if(!(C[k].niggles||[]).some(function(m){return m.area===n.area}))break;run++;}
      if(run>=3)flags.push({cls:'amber',t:'Niggle '+run+' days running: '+(n.side==='l'?'L ':n.side==='r'?'R ':'')+n.area});});
    var fr=0,dd2=parseD(lastCi.date);
    for(var k=0;k<C.length;k++){var cd=parseD(C[k].date),exp=new Date(dd2);exp.setDate(dd2.getDate()-fr);if(cd.getTime()!==exp.getTime()||C[k].feeling==='good')break;fr++;}
    if(fr>=3&&ciAgo<=1)flags.push({cls:'amber',t:'Fatigued or sore '+fr+' days running'});
    if(ciAgo>=5)flags.push({cls:'amber',t:'No check-in in '+ciAgo+' days'});
  }
  if(!S.length)flags.push({cls:'amber',t:'No sessions logged yet'});
  else{
    if(ago>=7)flags.push({cls:ago>=14?'red':'amber',t:'Nothing logged in '+ago+' days'});
    if(topAgo===null||topAgo>=10)flags.push({cls:'amber',t:topAgo===null?'No top speed exposure logged':'No top speed exposure in '+topAgo+' days'});
    if(rH!==null&&rH>1.5)flags.push({cls:'red',t:'HSR spike (ratio '+rH.toFixed(2)+')'});
    else if(rH!==null&&rH<0.8&&ago!==null&&ago<7)flags.push({cls:'amber',t:'HSR load dropping (ratio '+rH.toFixed(2)+')'});
    if(cur.band==='low'&&cur.tot.hsr>cur.tg.hsr)flags.push({cls:'amber',t:'Over HSR target in a '+(tourn&&Math.ceil((parseD(tourn.date)-wkStart(t))/(7*86400000))<=1?'taper':'low')+' week'});
    else if(dow>=3&&cur.band!=='low'&&cur.tot.hsr<cur.tg.hsr*0.4)flags.push({cls:'amber',t:'HSR well behind for the week ('+Math.round(cur.tot.hsr/cur.tg.hsr*100)+'%)'});
  }
  if(!flags.length&&baseline)flags.push({cls:'ok',t:'New: building a load baseline. Ratio shows after 3 weeks of logs'});
  if(!flags.length)flags.push({cls:'ok',t:'On track. Nothing to flag.'});
  return{norm:norm,tk:tk,baseline:baseline,weekAt:weekAt,C:C,lastCi:lastCi,ciAgo:ciAgo,activeNig:activeNig,ctx:ctx,tourn:tourn,weeks:weeks,cur:cur,S:S,last:last,ago:ago,rH:rH,rV:rV,flags:flags,dow:dow};
}
function ciSection(a){
  var h='<div class="ft-sec"><span>Daily check-ins · last 14 days</span><span>'+(a.lastCi?(a.ciAgo===0?'today':a.ciAgo+'d ago'):'none yet')+'</span></div>';
  var by={};(a.C||[]).forEach(function(x){by[x.date]=x});
  h+='<div class="ci-strip">';
  for(var i=13;i>=0;i--){var d=new Date(today());d.setDate(d.getDate()-i);var k=iso(d),x=by[k];
    h+='<span class="'+(x?x.feeling:'')+'" title="'+fmtShort(k)+(x?': '+esc(FEEL_LBL[x.feeling])+(x.sleep_hrs!=null?' · '+x.sleep_hrs+'h':'')+((x.niggles||[]).length?' · '+esc(x.niggles.map(nigTxt).join(', ')):''):': no check-in')+'">'+(x&&(x.niggles||[]).length?'<i></i>':'')+'</span>'}
  h+='</div><div class="ci-leg"><span><b style="background:var(--green-br)"></b>Good</span><span><b style="background:#38bdf8"></b>Fatigued</span><span><b style="background:#ffb400"></b>Sore</span><span><b style="background:#c084fc"></b>Both</span><span><b style="background:#ff6b5e;border-radius:50%"></b>Niggle</span></div>';
  if(a.lastCi){var x=a.lastCi;
    h+='<div class="ci-last"><b>'+(a.ciAgo===0?'Today':fmtShort(x.date))+':</b> '+esc(FEEL_LBL[x.feeling])+(x.sleep_hrs!=null?' · '+(+x.sleep_hrs<6?'<6':+x.sleep_hrs>=9?'9+':+x.sleep_hrs)+'h sleep':'')
      +((x.niggles||[]).length?' · <span class="nig">'+esc(x.niggles.map(nigTxt).join(', '))+'</span>':' · no niggles')
      +(x.note?'<br><span style="color:rgba(255,255,255,.6)">“'+esc(x.note)+'”</span>':'')+'</div>';}
  return h;
}
function ftPanel(c){
  if(!c.app_user_id)return '<div class="ft"><div class="ft-eb">Frisbee Track</div><div class="ft-empty">Not linked. Edit the client and pick their Frisbee Track account to see their load here.</div></div>';
  var a=ftAnalyse(c),cur=a.cur,z=zone(a.rH),wo=a.tourn?Math.ceil((parseD(a.tourn.date)-wkStart(today()))/(7*86400000)):null;
  var zc=z.cls==='red'?'#ff6b5e':z.cls==='amber'?'#ffb400':z.cls==='green'?'var(--green-br)':'#fff';
  var h='<div class="ft"><div class="ft-h"><div><div class="ft-eb">Frisbee Track · '+(a.norm?'Team plan targets':(a.ctx==='domestic'?'Domestic':'International')+' targets')+'</div>'
    +'<div class="ft-t">'+esc(bandName(cur.band,wo))+' <em>week</em></div>'
    +'<div class="ft-sub">'+(a.tourn?esc(a.tourn.name)+' · '+(wo<=0?'this week':wo+' wk'+(wo===1?'':'s')+' out'):'No tournament set · rolling cycle')
    +(a.last?' · last log '+(a.ago===0?'today':a.ago+'d ago'):'')+'</div></div>'
    +'<div class="ft-ratio"><div class="n" style="color:'+zc+'">'+(a.rH!==null?a.rH.toFixed(2):'—')+'</div><div class="l">HSR ratio · '+esc(z.l)+'</div>'
    +(a.rV!==null?'<div class="l">VHSR '+a.rV.toFixed(2)+'</div>':'')+'</div></div>';
  h+='<div class="ft-flags">'+a.flags.map(function(f){return '<div class="ft-flag '+f.cls+'">'+esc(f.t)+'</div>'}).join('')+'</div>';
  h+=ciSection(a);
  if(!a.S.length)return h+'</div>';
  var off=ftWk[c.id]||0,W=off?a.weekAt(off):cur,pace=off?1:Math.min(1,(a.dow+1)/7),maxOff=FT_MAXWK;
  var wkLbl=off===0?'This week':off===1?'Last week':'Week of '+fmtShort(iso(W.ws));
  var wo2=a.tourn?Math.ceil((parseD(a.tourn.date)-W.ws)/(7*86400000)):null;
  var wEnd=new Date(W.ws);wEnd.setDate(wEnd.getDate()+6);
  h+='<div class="ft-wknav" onclick="event.stopPropagation()"><button '+(off>=maxOff?'disabled':'')+' onclick="ftWeek(\''+c.id+'\','+(off+1)+')" title="Previous week">‹</button>'
    +'<div><b>'+wkLbl+'</b><span>'+fmtShort(iso(W.ws))+' to '+fmtShort(iso(wEnd))+' · '+esc(bandName(W.band,wo2))+' · '+W.tot.n+' session'+(W.tot.n===1?'':'s')+'</span></div>'
    +'<button '+(off<=0?'disabled':'')+' onclick="ftWeek(\''+c.id+'\','+(off-1)+')" title="Next week">›</button></div>';
  FT_METRICS.forEach(function(m){
    var v=W.tot[m[0]],g=W.tg[m[0]],pc=g?v/g:0,cls=pc>1.15?'over':pc>=okCut(a.norm)?'done':'';
    h+='<div class="ft-row"><span class="k">'+m[1]+'</span><div class="ft-bar"><i class="'+cls+'" style="width:'+Math.min(100,pc*100).toFixed(0)+'%"></i>'+(off?'':'<s style="left:'+(pace*100).toFixed(0)+'%" title="Where they should be by today"></s>')+'</div>'
      +'<span class="v"><b>'+Math.round(v).toLocaleString()+'</b> / '+Math.round(g).toLocaleString()+m[2]+'</span></div>';
  });
  if(off){
    h+='<div class="ft-sec"><span>Sessions that week</span><span>Dist · HSR · VHSR</span></div>'
      +(W.sess.length?W.sess.map(function(x){return '<div class="ft-sess"><span class="d">'+fmtShort(x.date)+'</span><span>'+esc(x.label||x.type||'Session')+'</span><span class="m">'+Math.round(x.dist).toLocaleString()+' · '+Math.round(x.hsr)+' · '+Math.round(x.vhsr)+'</span></div>'}).join(''):'<div class="ft-empty">Nothing logged that week.</div>');
  }
  if(ftOpen[c.id]){
    var mx=Math.max(1.3,Math.max.apply(null,a.weeks.map(function(w){return w.tg.hsr?w.tot.hsr/w.tg.hsr:0})));
    h+='<div class="ft-sec"><span>6-week HSR vs target</span><span>dashed = 100%</span></div><div class="ft-trend"><div class="line" style="bottom:'+(100/mx).toFixed(1)+'%"></div>'
      +a.weeks.map(function(w,i){var pc=w.tg.hsr?w.tot.hsr/w.tg.hsr:0;return '<div class="col" style="cursor:pointer" title="Open this week" onclick="event.stopPropagation();ftWeek(\''+c.id+'\','+(5-i)+')"><span class="p">'+Math.round(pc*100)+'%</span><div class="b'+((5-i)===off?' cur':'')+(pc>1.15?' hi':'')+'" style="height:'+Math.max(2,pc/mx*78).toFixed(0)+'%"></div></div>'}).join('')+'</div>'
      +'<div class="ft-wk">'+a.weeks.map(function(w,i){return '<span>'+(i===5?'Now':fmtShort(iso(w.ws)).replace(/ /,'&nbsp;'))+'<br>'+esc(bandName(w.band,a.tourn?Math.ceil((parseD(a.tourn.date)-w.ws)/(7*86400000)):null).slice(0,5))+'</span>'}).join('')+'</div>';
    h+='<div class="ft-sec"><span>Recent sessions</span><span>Dist · HSR · VHSR</span></div>'
      +a.S.slice(0,5).map(function(x){return '<div class="ft-sess"><span class="d">'+fmtShort(x.date)+'</span><span>'+esc(x.label||x.type||'Session')+'</span><span class="m">'+Math.round(x.dist).toLocaleString()+' · '+Math.round(x.hsr)+' · '+Math.round(x.vhsr)+'</span></div>'}).join('');
  }
  h+='<button class="ft-more" onclick="event.stopPropagation();ftToggle(\''+c.id+'\')">'+(ftOpen[c.id]?'Hide trend + sessions':'Show trend + sessions')+'</button>';
  return h+'</div>';
}
// ── Team squad dashboard ──
var tdashId=null,tdMetric='hsr',tdSort='attention',tdSel=null;
function playerName(uid){var pr=profiles[uid];if(pr&&pr.display_name)return pr.display_name;var u=appUsers.find(function(x){return x.user_id===uid});if(!u)return'Player';if(u.name)return u.name;return(u.email||'Player').split('@')[0]}
var POS_LBL={handler:'Handler',cutter:'Cutter',hybrid:'Hybrid'};
function nigTxt(n){return (n.side==='l'?'L ':n.side==='r'?'R ':n.side==='both'?'Both ':'')+n.area+' '+n.sev+'/10'}
var FEEL_LBL={good:'Good',fatigued:'Fatigued',sore:'Sore',both:'Fatigued + sore'};
async function savePlayer(uid){
  var g=function(id){var el=document.getElementById(id);return el?el.value.trim():''};
  try{await api('player_save',{user_id:uid,player:{display_name:g('ed-name'),jersey:g('ed-jersey'),position:g('ed-pos')}})}catch(err){toast(err.message);return}
  toast('Player saved');await load();
}
function openTeam(id){tdashId=id;tdSel=null;renderTeamDash();document.getElementById('tdash').classList.add('open');document.getElementById('tdash').scrollTop=0;document.body.style.overflow='hidden'}
function closeTeam(){tdashId=null;document.getElementById('tdash').classList.remove('open');document.body.style.overflow=''}
function tdSet(k,v){if(k==='m')tdMetric=v;else tdSort=v;renderTeamDash()}
function tdToggle(uid){tdSel=tdSel===uid?null:uid;renderTeamDash();if(tdSel){var el=document.getElementById('tdSel');if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}}
function pcCls(p,norm){return p===null?'lo':p>1.15?'hi':p>=okCut(norm)?'ok':'lo'}
function pcTxt(p){return p===null?'—':Math.round(p*100)+'%'}
function renderTeamDash(){
  var c=clients.find(function(x){return x.id===tdashId});if(!c){closeTeam();return}
  var ids=c.team_code?(teamMembers[String(c.team_code).toUpperCase()]||[]):[];
  var P=ids.map(function(uid){var pc={id:'p-'+uid,app_user_id:uid,tournament_date:c.tournament_date,next_tournament:c.next_tournament,team_key:teamKeyOf(c)};var a=ftAnalyse(pc);
    var real=a.flags.filter(function(f){return f.cls!=='ok'});
    var pct=function(k,w){w=w||a.cur;return w.tg[k]?w.tot[k]/w.tg[k]:null};
    return{uid:uid,pc:pc,a:a,name:playerName(uid),flags:real,sev:real.reduce(function(s,f){return s+(f.cls==='red'?3:1)},0),pct:pct}});
  var mLbl={dist:'Distance',hsr:'HSR',vhsr:'VHSR',acc:'Accels',hacc:'High accels',dec:'Decels'};
  var logged=P.filter(function(p){return p.a.cur.tot.n>0}).length,flagged=P.filter(function(p){return p.flags.length}).length;
  var rs=P.map(function(p){return p.a.rH}).filter(function(r){return r!==null&&isFinite(r)});
  var avgR=rs.length?rs.reduce(function(a,b){return a+b},0)/rs.length:null,z=zone(avgR);
  var dow=(today().getDay()+6)%7,pace=(dow+1)/7;
  var sorted=P.slice().sort(function(x,y){
    if(tdSort==='name')return x.name.localeCompare(y.name);
    if(tdSort==='metric')return(y.pct(tdMetric)||0)-(x.pct(tdMetric)||0);
    if(tdSort==='ratio')return(y.a.rH||0)-(x.a.rH||0);
    return y.sev-x.sev||(x.pct('hsr')||0)-(y.pct('hsr')||0)});
  var band=P.length?P[0].a.cur.band:bandFor(wkStart(today()),c.tournament_date||null,teamKeyOf(c));
  var wo=c.tournament_date?Math.ceil((parseD(c.tournament_date)-wkStart(today()))/(7*86400000)):null;
  var h='<div class="td-top"><button class="btn sm" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)" onclick="closeTeam()">← Back</button><div class="sp"></div><span class="hsub" style="margin:0">'+esc(c.team_code||'No code')+'</span></div>'
   +'<div class="td-main"><div class="td-hero"><div class="ft-eb">Squad dashboard · '+esc(c.team||'Frisbee Track')+'</div>'
   +'<div class="t" style="margin-top:4px">'+esc(c.name)+' <em>'+esc(bandName(band,wo))+' week</em></div>'
   +'<div class="ft-sub">'+(c.tournament_date?esc(c.next_tournament||'Tournament')+' · '+(wo<=0?'this week':wo+' wks out'):'No team tournament set (edit the team to add one)')+' · week starts Mon</div>'
   +'<div class="td-kpis">'
   +'<div class="td-kpi"><div class="k">On app</div><div class="v">'+P.length+(c.squad_size?'<small> / '+c.squad_size+'</small>':'')+'</div></div>'
   +'<div class="td-kpi"><div class="k">Logged this wk</div><div class="v">'+logged+'<small> / '+P.length+'</small></div></div>'
   +'<div class="td-kpi"><div class="k">Avg HSR ratio</div><div class="v" style="color:'+(z.cls==='red'?'#ff6b5e':z.cls==='amber'?'#ffb400':z.cls==='green'?'var(--green-br)':'var(--cyan)')+'">'+(avgR!==null?avgR.toFixed(2):'—')+'</div></div>'
   +'<div class="td-kpi"><div class="k">Flagged</div><div class="v" style="color:'+(flagged?'#ffb400':'var(--green-br)')+'">'+flagged+'</div></div>'
   +'</div></div>';
  if(!c.team_code){h+='<div class="td-card"><div class="empty">No team code linked. Edit the team and pick its Frisbee Track code.</div></div></div>';document.getElementById('tdash').innerHTML=h;return}
  if(!P.length){h+='<div class="td-card"><div class="empty">Nobody has signed up with <b>'+esc(c.team_code)+'</b> yet. Players appear here as soon as they redeem the code in Frisbee Track.</div></div></div>';document.getElementById('tdash').innerHTML=h;return}
  h+=tcRows(teamCheckins(ids));
  h+='<div class="mchips">'+['dist','hsr','vhsr','acc','hacc','dec'].map(function(k){return '<button class="chip'+(tdMetric===k?' on':'')+'" onclick="tdSet(\'m\',\''+k+'\')">'+mLbl[k]+'</button>'}).join('')+'</div>';
  // Chart 1: week to date per player
  var c1=P.slice().sort(function(x,y){return(y.pct(tdMetric)||0)-(x.pct(tdMetric)||0)});
  h+='<div class="td-grid"><div class="td-card"><h4>This week · '+mLbl[tdMetric]+' vs target <span>| = expected by today · faint line = 100%</span></h4>'
    +c1.map(function(p){var v=p.pct(tdMetric),w=v===null?0:Math.min(150,v*100)/1.5;var cls=v===null||!p.a.cur.tot.n?'none':v>1.15?'over':v>=okCut(p.a.norm)?'done':'';
      return '<div class="hb"><span class="n">'+esc(p.name)+'</span><div class="bar"><u style="left:66.7%"></u><i class="'+cls+'" style="width:'+w.toFixed(1)+'%"></i><s style="left:'+(pace*100/1.5).toFixed(1)+'%"></s></div><span class="v '+(v>1.15?'amber':'')+'">'+(p.a.cur.tot.n?pcTxt(v):'—')+'</span></div>'}).join('')
    +'</div>';
  // Chart 2: 6-week squad trend
  var wk=[0,1,2,3,4,5].map(function(i){var vals=P.map(function(p){var w=p.a.weeks[i];return w.tg[tdMetric]&&w.tot.n?w.tot[tdMetric]/w.tg[tdMetric]:null}).filter(function(v){return v!==null});
    var avg=vals.length?vals.reduce(function(a,b){return a+b},0)/vals.length:null;return{ws:P[0].a.weeks[i].ws,band:P[0].a.weeks[i].band,avg:avg,min:vals.length?Math.min.apply(null,vals):null,max:vals.length?Math.max.apply(null,vals):null,n:vals.length}});
  var mx=Math.max(1.3,Math.max.apply(null,wk.map(function(w){return w.max||0})));
  h+='<div class="td-card"><h4>Squad · 6-week '+mLbl[tdMetric]+' <span>avg % of target · line = range</span></h4><div class="vt"><div class="line" style="bottom:'+(100/mx*0.85).toFixed(1)+'%"></div>'
    +wk.map(function(w,i){if(w.avg===null)return '<div class="col"><span class="p" style="color:var(--t4)">—</span></div>';
      return '<div class="col"><span class="p">'+Math.round(w.avg*100)+'%</span><div class="b'+(i===5?' cur':'')+'" style="height:'+(w.avg/mx*85).toFixed(1)+'%"></div>'
      +'<div class="rg" style="bottom:'+(w.min/mx*85).toFixed(1)+'%;height:'+Math.max(1,(w.max-w.min)/mx*85).toFixed(1)+'%"></div></div>'}).join('')
    +'</div><div class="vt-l">'+wk.map(function(w,i){return '<span>'+(i===5?'Now':fmtShort(iso(w.ws)))+'<br>'+esc(bandName(w.band,c.tournament_date?Math.ceil((parseD(c.tournament_date)-w.ws)/(7*86400000)):null))+' · '+w.n+'</span>'}).join('')+'</div></div></div>';
  // Player table
  var th=function(k,l){return '<th onclick="tdSet(\'s\',\''+k+'\')">'+l+(tdSort===k?' ▾':'')+'</th>'};
  h+='<div class="td-card" style="margin-top:12px"><h4>Players <span>tap a player for their full panel</span></h4><div class="tbl-wrap"><table class="sq"><thead><tr>'
    +th('name','Player')+'<th>Sess</th><th>Dist</th><th>HSR</th><th>VHSR</th><th>Acc</th>'+th('ratio','Ratio')+'<th>Last log</th><th>Check-in</th><th>Niggle</th>'+th('attention','Flags')+'</tr></thead><tbody>'
    +sorted.map(function(p){var a=p.a,zz=zone(a.rH),top=p.flags[0];
      var dcls=(tdSel===p.uid?'':'')+(p.flags.some(function(f){return f.cls==='red'})?'red':p.flags.length?'amber':a.S.length?'':'grey');
      var row='<tr class="pl'+(tdSel===p.uid?' on':'')+'" onclick="tdToggle(\''+p.uid+'\')"><td class="nm"><span class="dot '+dcls+'"></span>'+(profiles[p.uid]&&profiles[p.uid].jersey?'<span class="jn">#'+esc(profiles[p.uid].jersey)+'</span>':'')+esc(p.name)+(profiles[p.uid]&&profiles[p.uid].position?'<span class="pos">'+esc(POS_LBL[profiles[p.uid].position]||'')+'</span>':'')+'</td><td>'+a.cur.tot.n+'</td>'
        +['dist','hsr','vhsr','acc'].map(function(k){var v=a.cur.tot.n?p.pct(k):null;return '<td><span class="pc '+pcCls(v,a.norm)+'">'+pcTxt(v)+'</span></td>'}).join('')
        +'<td><span class="pc" style="color:'+(zz.cls==='red'?'var(--red)':zz.cls==='amber'?'#b07800':zz.cls==='green'?'var(--green)':'var(--t3)')+'">'+(a.rH!==null?a.rH.toFixed(2):'—')+'</span></td>'
        +'<td>'+(a.last?(a.ago===0?'Today':a.ago+'d'):'—')+'</td>'
        +'<td>'+(a.lastCi?(a.ciAgo===0?esc(FEEL_LBL[a.lastCi.feeling])+(a.lastCi.sleep_hrs!=null?' · '+(+a.lastCi.sleep_hrs<6?'<6':+a.lastCi.sleep_hrs>=9?'9+':+a.lastCi.sleep_hrs)+'h':''):'<span class="muted">'+a.ciAgo+'d ago</span>'):'<span class="muted">—</span>')+'</td>'
        +'<td>'+(a.activeNig.length?'<span class="pc '+(a.activeNig.some(function(n){return +n.sev>=5})?'hi':'lo')+'" style="'+(a.activeNig.some(function(n){return +n.sev>=5})?'color:var(--red)':'color:#b07800')+'">'+esc(nigTxt(a.activeNig.slice().sort(function(x,y){return y.sev-x.sev})[0]))+(a.activeNig.length>1?' +'+(a.activeNig.length-1):'')+'</span>':'<span class="muted">—</span>')+'</td><td class="fl">'+(top?esc(top.t)+(p.flags.length>1?' <span class="muted">+'+(p.flags.length-1)+'</span>':''):'<span class="muted">On track</span>')+'</td></tr>';
      return row}).join('')
    +'</tbody></table></div></div>';
  var sel=tdSel&&P.find(function(p){return p.uid===tdSel});
  if(sel){var pr=profiles[sel.uid]||{},u=appUsers.find(function(x){return x.user_id===sel.uid})||{};
    h+='<div class="td-card" id="tdSel" style="margin-top:12px;scroll-margin-top:70px"><h4>'+esc(sel.name)+' <span>'+esc(u.email||'')+' · <button class="link" onclick="tdToggle(\''+sel.uid+'\')">Close</button></span></h4>'
      +'<div class="ed-row"><div class="full"><label>Name</label><input id="ed-name" maxlength="60" value="'+esc(pr.display_name||sel.name)+'"></div>'
      +'<div><label>Jersey</label><input id="ed-jersey" maxlength="3" inputmode="numeric" value="'+esc(pr.jersey||'')+'"></div>'
      +'<div><label>Position</label><select id="ed-pos"><option value="">—</option>'+['handler','cutter','hybrid'].map(function(k){return '<option value="'+k+'"'+(pr.position===k?' selected':'')+'>'+POS_LBL[k]+'</option>'}).join('')+'</select></div>'
      +'<div><button class="btn sm p" onclick="savePlayer(\''+sel.uid+'\')">Save</button></div></div>'
      +ftPanel(sel.pc)+'</div>';}
  h+='</div>';
  document.getElementById('tdash').innerHTML=h;
}
var ftWk={},FT_MAXWK=25;
function ftWeek(id,o){ftWk[id]=Math.max(0,Math.min(FT_MAXWK,o));if(tdashId)renderTeamDash();else if(sheetId)renderSheet();else{render();jump(id)}}
function ftToggle(id){ftOpen[id]=!ftOpen[id];if(tdashId)renderTeamDash();else if(sheetId)renderSheet();else{render();jump(id)}}
function setFilter(f){filter=f;render()}
function toggleNotes(id){expanded[id]=!expanded[id];if(sheetId)renderSheet();else{render();jump(id)}}
function jump(id){if(filter!=='all'&&filter!=='active'){filter='active';render()}var el=document.getElementById('c-'+id);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}

// ── To-dos ──
var SECTION_ORDER=['RA','DBSP','Personal'];
function onAdd(){if(tab==='todo'||tab==='today')openTodo();else openEditor()}
function sections(){var s=SECTION_ORDER.slice();todos.forEach(function(t){if(t.section&&s.indexOf(t.section)<0)s.push(t.section)});return s}
function renderTodos(){
  main.classList.add('wide');
  document.querySelectorAll('.tab').forEach(function(b){b.classList.toggle('on',b.dataset.t==='todo')});
  document.getElementById('addBtn').textContent='+ To-do';
  var hdr=document.querySelector('header');if(hdr)document.documentElement.style.setProperty('--hdrh',hdr.offsetHeight+'px');
  var cnt=function(s){return todos.filter(function(t){return t.status===s}).length};
  var overdue=todos.filter(function(t){var n=daysUntil(t.due_date);return t.status==='open'&&n!==null&&n<0}).length;
  var h='<div class="stats">'
   +'<div class="stat"><div class="k">Open</div><div class="v">'+cnt('open')+'</div></div>'
   +'<div class="stat"><div class="k">Overdue</div><div class="v '+(overdue?'red':'')+'">'+overdue+'</div></div>'
   +'<div class="stat"><div class="k">Later</div><div class="v">'+cnt('later')+'</div></div>'
   +'<div class="stat"><div class="k">Done</div><div class="v">'+cnt('done')+'</div></div></div>';
  var secs=sections();
  h+='<div class="bar">'+['open','later','done','all'].map(function(f){return '<button class="chip'+(tFilter===f?' on':'')+'" onclick="setTFilter(\''+f+'\')">'+f+'</button>'}).join('')+'</div>';
  var list=todos.filter(function(t){return tFilter==='all'||t.status===tFilter||(tFilter==='done'&&t.status==='dropped')});
  // one pillar per stream, side by side (swipe across on a phone)
  h+='<div class="pillars" style="--cols:'+secs.length+'">';
  secs.forEach(function(s,si){
    var items=list.filter(function(t){return (t.section||'Other')===s});
    items.sort(function(a,b){var da=a.due_date||'9999',db=b.due_date||'9999';return (b.star?1:0)-(a.star?1:0)||String(a.stream||'').localeCompare(String(b.stream||''))||(da<db?-1:da>db?1:(a.sort-b.sort))});
    h+='<section class="pillar" aria-label="'+esc(s)+'"><div class="pillar-h"><b>'+esc(s)+'</b><span>'+items.length+' '+(tFilter==='all'?'total':tFilter)+'</span></div>'
      +(items.length?items.map(todoRow).join(''):'<div class="empty">Nothing '+(tFilter==='all'?'here':tFilter)+'.</div>')
      +'<form class="padd" onsubmit="pillarAdd(event,'+si+')"><input placeholder="+ Add to '+esc(s)+'" maxlength="200" aria-label="Add a to-do to '+esc(s)+'"></form></section>';
  });
  h+='</div>';
  main.innerHTML=h;
}
function todoRow(t){
  var n=daysUntil(t.due_date),due='';
  if(t.due_date){var cls=t.status!=='open'?'grey':n<0?'red':n<=3?'amber':'grey';due='<span class="pill '+cls+'">'+(n<0&&t.status==='open'?'Overdue · ':'Due ')+fmtShort(t.due_date)+'</span>'}
  return '<div class="td" data-s="'+t.status+'"><button class="tick" title="Mark done" onclick="toggleDone(\''+t.id+'\')">'+(t.status==='done'?'✓':'')+'</button>'
    +'<div class="bd" onclick="openTodo(\''+t.id+'\')"><div class="tt">'+(t.num?'<span class="tnum">#'+t.num+'</span>':'')+esc(t.title)+'</div>'
    +(t.detail?'<div class="tdet">'+esc(t.detail)+'</div>':'')
    +'<div class="tmeta">'+(t.stream?'<span class="pill grey">'+esc(t.stream)+'</span>':'')+(t.client_id&&clientName(t.client_id)?'<span class="pill cl">'+esc(clientName(t.client_id))+'</span>':'')+due+(t.needs_check?'<span class="pill amber">Check</span>':'')+(t.status==='later'?'<span class="pill grey">Later</span>':'')+(t.status==='dropped'?'<span class="pill grey">Dropped</span>':'')
    +(t.link?'<a href="'+esc(t.link)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">Source</a>':'')+'</div></div><button class="star'+(t.star?' on':'')+'" onclick="toggleStar(\''+t.id+'\')" title="'+(t.star?'Unstar':'Star for today')+'">★</button></div>';
}
function setTFilter(f){tFilter=f;renderTodos()}
async function pillarAdd(e,si){
  e.preventDefault();var inp=e.target.querySelector('input'),v=inp.value.trim();if(!v)return;
  try{await api('todo_save',{todo:{title:v,section:sections()[si],status:'open'}})}catch(err){toast(err.message);return}
  toast('Added');await load();
}
async function quickAdd(e){
  e.preventDefault();var v=document.getElementById('qaT').value.trim();if(!v)return;
  try{await api('todo_save',{todo:{title:v,section:document.getElementById('qaS').value,status:'open'}})}catch(err){toast(err.message);return}
  toast('Added');await load();
}
async function toggleDone(id){
  var t=todos.find(function(x){return x.id===id});if(!t)return;
  var s=t.status==='done'?'open':'done';t.status=s;refresh();
  try{await api('todo_save',{id:id,todo:{status:s}})}catch(err){toast(err.message);await load();return}
  toast(s==='done'?'Done':'Reopened');
}
function openTodo(id,preset){
  tEditing=id?todos.find(function(t){return t.id===id}):null;
  var f=document.getElementById('tForm');f.reset();
  document.getElementById('secList').innerHTML=sections().map(function(s){return '<option value="'+esc(s)+'">'}).join('');
  document.getElementById('tTitle').textContent=tEditing?'Edit to-do'+(tEditing.num?' #'+tEditing.num:''):'New to-do';
  document.getElementById('tDel').style.visibility=tEditing?'visible':'hidden';
  var secSel=document.getElementById('tSection');
  secSel.innerHTML=sections().map(function(s){return '<option>'+esc(s)+'</option>'}).join('');
  document.getElementById('tClient').innerHTML='<option value="">None</option>'+clients.filter(function(c){return c.status==='active'||(tEditing&&tEditing.client_id===c.id)}).map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+(kindOf(c)==='team'?' (team)':'')+'</option>'}).join('');
  var pre=tEditing||preset||{section:tab==='today'?'RA':'DBSP'};
  fillStreams(pre.section||'DBSP',pre.stream);
  Array.prototype.forEach.call(f.elements,function(el){if(el.name&&el.name!=='stream'&&pre[el.name]!=null)el.value=String(pre[el.name])});
  document.getElementById('tScrim').classList.add('open');
}
function closeTodo(){document.getElementById('tScrim').classList.remove('open');tEditing=null}
async function saveTodo(e){
  e.preventDefault();var row={};
  Array.prototype.forEach.call(e.target.elements,function(el){if(!el.name)return;var v=el.value.trim();row[el.name]=v===''?null:v});
  row.needs_check=row.needs_check==='true';row.star=row.star==='true';if(!row.section)row.section='DBSP';if(!row.status)row.status='open';
  try{await api('todo_save',{id:tEditing?tEditing.id:null,todo:row})}catch(err){toast(err.message);return}
  closeTodo();toast('Saved');await load();
}
var tDelArmed=false;
async function deleteTodo(){
  var b=document.getElementById('tDel');
  if(!tDelArmed){tDelArmed=true;b.textContent='Tap again to delete';setTimeout(function(){tDelArmed=false;b.textContent='Delete'},3000);return}
  tDelArmed=false;b.textContent='Delete';
  try{await api('todo_delete',{id:tEditing.id})}catch(err){toast(err.message);return}
  closeTodo();toast('Deleted');await load();
}

// ── Actions ──
async function addNote(e,id){
  e.preventDefault();var inp=e.target.querySelector('input'),v=inp.value.trim();if(!v)return;
  try{await api('note',{id:id,note:v})}catch(err){toast(err.message);return}
  toast('Note added');await load();
}
function openProg(id){
  progId=id;var c=clients.find(function(x){return x.id===id});
  document.getElementById('pTitle').textContent=c.name+' · programmed to';
  document.getElementById('pDate').value=c.programmed_until||'';
  document.getElementById('pNote').value='';
  document.getElementById('pScrim').classList.add('open');
}
function closeProg(){document.getElementById('pScrim').classList.remove('open');progId=null}
function bump(days){
  var el=document.getElementById('pDate'),base=parseD(el.value),t=today();
  if(!base||base<t)base=t;base.setDate(base.getDate()+days);el.value=iso(base);
}
async function saveProg(){
  var v=document.getElementById('pDate').value||null,note=document.getElementById('pNote').value.trim();
  try{
    await api('save',{id:progId,client:{programmed_until:v}});
    await api('note',{id:progId,note:(note?note+' · ':'')+'Programmed to '+(v?fmtShort(v):'(cleared)')});
  }catch(err){toast(err.message);return}
  closeProg();toast('Updated');await load();
}
function openEditor(id){
  editing=id?clients.find(function(c){return c.id===id}):null;
  var f=document.getElementById('form');f.reset();
  var k=editing?kindOf(editing):tab;f.dataset.kind=k;document.getElementById('kindInp').value=k;
  document.getElementById('secLbl').textContent=k==='team'?'Team':'Client';
  f.querySelectorAll('[data-only] input,[data-only] select').forEach(function(el){el.disabled=el.closest('[data-only]').dataset.only!==k});
  document.getElementById('teamCodeSel').innerHTML='<option value="">None</option>'+teamCodes.map(function(t){return '<option value="'+esc(t.code)+'">'+esc(t.code)+(t.label?' · '+esc(t.label):'')+'</option>'}).join('');
  document.getElementById('appUserSel').innerHTML='<option value="">Not linked</option>'+appUsers.map(function(u){return '<option value="'+u.user_id+'">'+esc(u.email)+'</option>'}).join('');
  document.getElementById('formTitle').textContent=editing?'Edit '+editing.name:(k==='team'?'New team':'New client');
  document.getElementById('delBtn').style.visibility=editing?'visible':'hidden';
  if(editing)Array.prototype.forEach.call(f.elements,function(el){if(el.name&&!el.disabled&&el.name!=='kind'&&editing[el.name]!=null)el.value=editing[el.name]});
  document.getElementById('scrim').classList.add('open');
}
function closeEditor(){document.getElementById('scrim').classList.remove('open');editing=null}
async function saveClient(e){
  e.preventDefault();
  var row={};
  Array.prototype.forEach.call(e.target.elements,function(el){if(!el.name||el.disabled)return;var v=el.value.trim();
    row[el.name]=v===''?null:((el.name==='block_weeks'||el.name==='squad_size')?Number(v):v);});
  if(!row.offer)row.offer='coaching';if(!row.status)row.status='active';
  try{await api('save',{id:editing?editing.id:null,client:row})}catch(err){toast(err.message);return}
  closeEditor();toast('Saved');await load();
}
var delArmed=false;
async function deleteClient(){
  var b=document.getElementById('delBtn');
  if(!delArmed){delArmed=true;b.textContent='Tap again to delete';setTimeout(function(){delArmed=false;b.textContent='Delete'},3000);return}
  delArmed=false;b.textContent='Delete';
  try{await api('delete',{id:editing.id})}catch(err){toast(err.message);return}
  closeEditor();toast('Deleted');await load();
}

// ── Passphrase gate ──
function forget(){try{localStorage.removeItem(KEY_STORE)}catch(e){}rkey=null;document.getElementById('addBtn').style.display='none';document.getElementById('tabs').style.display='none';showGate('That passphrase didn\'t work. Try again.')}
function showGate(msg){
  main.innerHTML='<div class="gate"><h2>DBSP Hub</h2><p>'+(msg||'Enter your hub passphrase. This device will remember it.')+'</p>'
    +'<form onsubmit="unlock(event)" style="max-width:320px;margin:0 auto;display:flex;gap:8px"><input id="pp" type="password" autocomplete="current-password" placeholder="Passphrase" style="flex:1;font:15px DM Sans,sans-serif;padding:10px 12px;border:1.5px solid var(--bd2);border-radius:6px"><button class="btn p">Unlock</button></form></div>';
  setTimeout(function(){var el=document.getElementById('pp');if(el)el.focus()},50);
}
async function unlock(e){
  e.preventDefault();var v=document.getElementById('pp').value.trim();if(!v)return;
  rkey=v;main.innerHTML='<div class="empty">Checking…</div>';
  try{await api('ping')}catch(err){return}
  try{localStorage.setItem(KEY_STORE,v)}catch(e){}
  load();
}
function lock(){try{localStorage.removeItem(KEY_STORE)}catch(e){}rkey=null;document.getElementById('addBtn').style.display='none';document.getElementById('tabs').style.display='none';showGate()}
(function(){
  if(typeof SUPABASE_URL==='undefined'){main.innerHTML='<div class="empty">Couldn\'t connect to the database.</div>';return}
  try{rkey=localStorage.getItem(KEY_STORE)}catch(e){}
  if(rkey)load();else showGate();
})();
// ══ Today tab: morning brief (Nov 2026) ══
var PILLARS=[{k:'RA',streams:['M7s','W7s','Rehab']},{k:'DBSP',streams:['Coaching','Business','Frisbee Track']},{k:'Personal',streams:[]}];
var dismissed={},calEvents=null,calState='idle',sheetId=null,tOpenGroups={};
var TZ='Australia/Sydney';
function pillarOf(k){return PILLARS.find(function(p){return p.k===k})}
function refresh(){render();if(sheetId)renderSheet();if(tdashId)renderTeamDash()}
function clientName(id){var c=clients.find(function(x){return x.id===id});return c?c.name:null}
function teamForUid(uid){return clients.find(function(c){return kindOf(c)==='team'&&c.status==='active'&&c.team_code&&(teamMembers[String(c.team_code).toUpperCase()]||[]).indexOf(uid)>=0})}
// ── Needs you: auto to-dos from client + team data ──
function nigKey(uid,rec){return 'nig:'+uid+':'+rec.date+':'+rec.niggles.map(function(n){return n.area+n.sev}).join(',')}
// ── Team check-in list (same 48h window + same clear keys as Today's Needs you) ──
function teamCheckins(ids){
  var t=today(),y=new Date(t);y.setDate(t.getDate()-1);var yi=iso(y),ti=iso(t);
  var flag=[],good=[],none=[],cleared=0;
  ids.forEach(function(uid){
    var C=(ciBy[uid]||[]).filter(function(x){return x.date>=yi}).sort(function(a,b){return a.date<b.date?1:-1});
    var who=playerName(uid);
    if(!C.length){none.push({uid:uid,who:who});return}
    var last=C[0],nr=C.filter(function(x){return (x.niggles||[]).length})[0];
    var when=function(x){return x.date===ti?'Today':'Yesterday'};
    var sleep=last.sleep_hrs!=null?' · '+last.sleep_hrs+'h sleep':'';
    var note=last.note?' · “'+last.note+'”':'';
    if(nr){
      var mx=Math.max.apply(null,nr.niggles.map(function(n){return +n.sev||0})),k=nigKey(uid,nr);
      if(dismissed[k]){cleared++;good.push({uid:uid,who:who,t:'Niggle cleared · '+FEEL_LBL[last.feeling]});return}
      flag.push({uid:uid,who:who,key:k,sev:mx>=5?'red':'amber',rank:mx>=5?0:1,t:'Niggle: '+nr.niggles.map(nigTxt).join(', '),sub:when(nr)+' · '+FEEL_LBL[last.feeling]+sleep+note});
    }else if(last.feeling!=='good'){
      var k2='feel:'+uid+':'+last.date+':'+last.feeling;
      if(dismissed[k2]){cleared++;good.push({uid:uid,who:who,t:FEEL_LBL[last.feeling]+' (cleared)'});return}
      flag.push({uid:uid,who:who,key:k2,sev:last.feeling==='both'?'red':'amber',rank:last.feeling==='both'?0:2,t:FEEL_LBL[last.feeling],sub:when(last)+sleep+note});
    }else good.push({uid:uid,who:who,t:'Good'+sleep+(last.date===ti?'':' · yesterday')});
  });
  flag.sort(function(a,b){return a.rank-b.rank||a.who.localeCompare(b.who)});
  good.sort(function(a,b){return a.who.localeCompare(b.who)});none.sort(function(a,b){return a.who.localeCompare(b.who)});
  return{flag:flag,good:good,none:none,cleared:cleared};
}
var TC_LAST=[];
function tcRows(L){
  TC_LAST=L.flag;
  var h='<div class="td-card" style="margin-bottom:12px"><h4>Check-ins · today &amp; yesterday <span>'+(L.flag.length+L.good.length)+' checked in · '+L.none.length+' not</span></h4>';
  h+=L.flag.length?L.flag.map(function(x,i){return '<div class="nyr '+x.sev+'"><button class="tick" title="Clear until it triggers again" onclick="dismissNY(TC_LAST['+i+'].key)"></button>'
      +'<div class="mr-b" onclick="tdToggle(\''+x.uid+'\')"><span>'+esc(x.t)+'</span><span class="mr-m"><i class="cl">'+esc(x.who)+'</i><i>'+esc(x.sub)+'</i></span></div></div>'}).join('')
    :'<div class="tb-empty">No niggles or rough check-ins to look at.</div>';
  if(L.good.length)h+='<details class="tb-g"><summary>All good<span>'+L.good.length+'</span></summary>'+L.good.map(function(x){return '<div class="cal-e" style="cursor:pointer" onclick="tdToggle(\''+x.uid+'\')"><b style="min-width:130px">'+esc(x.who)+'</b><i>'+esc(x.t)+'</i></div>'}).join('')+'</details>';
  if(L.none.length)h+='<details class="tb-g"><summary>Not checked in<span>'+L.none.length+'</span></summary><div style="font-size:13px;color:var(--t2);padding:4px 0">'+L.none.map(function(x){return esc(x.who)}).join(', ')+'</div></details>';
  return h+'</div>';
}
function needsYou(){
  var out=[],t=today(),y48=new Date(t);y48.setDate(t.getDate()-1);var y48i=iso(y48);
  var PRI={nig:0,prog:1,spike:2,tourn:3,quiet:4};
  function add(o){if(!dismissed[o.key])out.push(o)}
  function nigItem(uid,who,openFn,teamName){
    var a=ftAnalyse({app_user_id:uid});
    var rec=(a.C||[]).filter(function(x){return x.date>=y48i&&(x.niggles||[]).length})[0];
    if(!rec)return a;
    var mx=Math.max.apply(null,rec.niggles.map(function(n){return +n.sev||0}));
    var running=a.flags.some(function(f){return /days running: /.test(f.t)});
    add({cat:'nig',key:nigKey(uid,rec),sev:mx>=5||running?'red':'amber',
      who:who,team:teamName,t:'Niggle: '+rec.niggles.map(nigTxt).join(', '),sub:(rec.date===iso(t)?'Checked in today':'Checked in yesterday')+(running?' · 3+ days running':'')+(rec.note?' · “'+rec.note+'”':''),open:openFn});
    return a;
  }
  clients.filter(function(c){return c.status==='active'}).forEach(function(c){
    var isTeam=kindOf(c)==='team',r=runway(c),open=isTeam?"openTeam('"+c.id+"')":"openClient('"+c.id+"')";
    if(c.program_from){}// mirrors another card's program (e.g. Externals → Sunder): that card raises the alert
    else if(r.n===null)add({cat:'prog',key:'prog:'+c.id+':unset',sev:'amber',who:c.name,isTeam:isTeam,t:'No program end date set',sub:'Add it so you get warned before it runs out',open:"openProg('"+c.id+"')"});
    else if(r.n<=7)add({cat:'prog',key:'prog:'+c.id+':'+c.programmed_until,sev:r.n<=2?'red':'amber',who:c.name,isTeam:isTeam,t:r.n<0?'Program ran out '+(-r.n)+'d ago':'Program runs out '+fmtD(c.programmed_until)+(r.n===0?' (today)':' ('+r.n+'d)'),sub:'Write the next block, then update programmed-to',open:"openProg('"+c.id+"')"});
    if(isTeam){
      var tn=daysUntil(c.tournament_date);
      if(tn!==null&&tn>=0&&tn<=14)add({cat:'tourn',key:'tourn:'+c.id+':'+c.tournament_date,sev:'amber',who:c.name,isTeam:true,t:(c.next_tournament||'Tournament')+' in '+tn+'d: set the taper',sub:'Taper week is the final week',open:open});
      (c.team_code?(teamMembers[String(c.team_code).toUpperCase()]||[]):[]).forEach(function(uid){
        nigItem(uid,playerName(uid),"openTeamPlayer('"+c.id+"','"+uid+"')",c.name);
      });
      return;
    }
    if(!c.app_user_id)return;
    var a=nigItem(c.app_user_id,c.name,open,null);
    if(a.rH!==null&&a.rH>1.5)add({cat:'spike',key:'spike:'+c.app_user_id+':'+iso(wkStart(t)),sev:'red',who:c.name,t:'HSR spike (ratio '+a.rH.toFixed(2)+')',sub:'Check what drove it before the next session',open:open});
    if(a.tourn){var dd=daysUntil(a.tourn.date);if(dd!==null&&dd>=0&&dd<=14)add({cat:'tourn',key:'tourn:'+c.id+':'+a.tourn.date,sev:'amber',who:c.name,t:a.tourn.name+' in '+dd+'d: set the taper',sub:'Taper week is the final week',open:open});}
    var lastS=a.last?a.last.date:null,lastC=a.lastCi?a.lastCi.date:null,lastA=[lastS,lastC].filter(Boolean).sort().pop()||null;
    var qa=lastA?daysUntil(lastA)*-1:null;
    if(lastA===null)add({cat:'quiet',key:'quiet:'+c.app_user_id+':none',sev:'amber',who:c.name,t:'No sessions or check-ins yet',sub:'Check they\'re set up in Frisbee Track',open:open});
    else if(qa>=7)add({cat:'quiet',key:'quiet:'+c.app_user_id+':'+lastA,sev:qa>=14?'red':'amber',who:c.name,t:'Gone quiet: nothing in '+qa+' days',sub:'Last '+(lastA===lastS?'session':'check-in')+' '+fmtShort(lastA),open:open});
  });
  out.sort(function(a,b){return (a.sev==='red'?0:1)-(b.sev==='red'?0:1)||PRI[a.cat]-PRI[b.cat]});
  return out;
}
var NY_LAST=[];
function dismissNYi(i){var x=NY_LAST[i];if(x)dismissNY(x.key)}
async function dismissNY(key){
  dismissed[key]=1;render();if(tdashId)renderTeamDash();
  try{await api('dismiss',{key:key})}catch(e){delete dismissed[key];render();if(tdashId)renderTeamDash();toast(e.message);return}
  toast('Cleared until it triggers again');
}
function openTeamPlayer(teamId,uid){openTeam(teamId);tdToggle(uid)}
// ── Client chips ──
function readiness(a){
  if(!a||!a.lastCi||a.ciAgo>2)return{cls:'none',t:'No recent check-in'};
  var x=a.lastCi,ng=(x.niggles||[]),mx=ng.length?Math.max.apply(null,ng.map(function(n){return +n.sev||0})):0;
  var lbl=FEEL_LBL[x.feeling]+(x.sleep_hrs!=null?' · '+x.sleep_hrs+'h':'')+(ng.length?' · '+ng.map(nigTxt).join(', '):'');
  if(mx>=5||x.feeling==='both')return{cls:'red',t:lbl};
  if(ng.length||x.feeling!=='good')return{cls:'amber',t:lbl};
  return{cls:'green',t:lbl};
}
function kfmt(v){v=Math.round(v||0);return v>=10000?(v/1000).toFixed(0)+'k':v>=1000?(v/1000).toFixed(1)+'k':String(v)}
function loadBars(a){
  var pace=Math.max(1/7,(a.dow+1)/7);
  return '<div class="cc-bars">'+[['dist','Dist'],['hsr','HSR'],['vhsr','VHSR'],['acc','Acc'],['dec','Dec']].map(function(m){
    var v=a.cur.tot[m[0]],g=a.cur.tg[m[0]],pc=g?v/g:0,pp=g?v/(g*pace):null,cls=pp===null?'':pp>1.3?'red':pp>=0.7?'green':'amber';
    return '<div class="cb"><span class="k">'+m[1]+'</span><div class="bt"><i class="'+cls+'" style="width:'+Math.min(100,pc*100).toFixed(0)+'%"></i><s style="left:'+(pace*100).toFixed(0)+'%"></s></div><span class="v"><b>'+kfmt(v)+'</b>/'+kfmt(g)+'</span></div>';
  }).join('')+'</div>';
}
function ratioTag(l,r){var z=zone(r);return '<span class="rt '+(z.cls||'n')+'" title="'+esc(z.l)+'">'+l+' '+(r===null||!isFinite(r)?'–':r.toFixed(2))+'</span>'}
function hsrSpark(a){
  var mx=Math.max.apply(null,a.weeks.map(function(w){return w.tg.hsr?w.tot.hsr/w.tg.hsr:0}).concat([1.2]));
  return '<div class="spk" title="Weekly HSR vs target, last 6 weeks">'+a.weeks.map(function(w,i){var pc=w.tg.hsr?w.tot.hsr/w.tg.hsr:0;
    return '<i class="'+(i===5?'cur ':'')+(pc>1.15?'hi':pc>=0.9?'ok':'lo')+'" style="height:'+Math.max(6,Math.min(100,pc/mx*100)).toFixed(0)+'%" title="Wk of '+fmtShort(iso(w.ws))+': '+Math.round(pc*100)+'%"></i>'}).join('')+'<s style="bottom:'+(100/mx).toFixed(0)+'%"></s></div>';
}
function clientChip(c){
  var a=c.app_user_id?ftAnalyse(c):null,r=runway(c),bp=blockPos(c);
  var nTodo=todos.filter(function(t){return t.client_id===c.id&&t.status==='open'}).length;
  var rd=readiness(a);
  var prog=(bp&&!bp.over?bp.txt.replace('Week ','Wk ').replace(' of ','/'):bp&&bp.over?'Block done':'')+(r.n===null?'':(bp?' · ':'')+(r.n<0?'program ran out':'due '+fmtShort(c.programmed_until)));
  return '<button class="cchip '+r.cls+'" onclick="openClient(\''+c.id+'\')">'
    +'<div class="cc-top"><span class="rd '+rd.cls+'" title="'+esc(rd.t)+'"></span><b>'+esc(c.name)+'</b>'+(nTodo?'<span class="cc-n">'+nTodo+'</span>':'')+'</div>'
    +(a?'<div class="cc-mid"><div class="cc-rt">'+ratioTag('HSR',a.rH)+ratioTag('VHSR',a.rV)+'</div>'+'<div class="spw">'+hsrSpark(a)+'<span>6 wk HSR</span></div>'+'</div>'+loadBars(a):'<div class="cc-sub">Not linked to Frisbee Track</div>')
    +'<div class="cc-sub '+(r.cls==='red'?'red':r.cls==='amber'?'amber':'')+'">'+esc(prog||'No program dates')+'</div>'
    +(a&&rd.cls!=='none'&&rd.cls!=='green'?'<div class="cc-sub">'+esc(rd.t)+'</div>':'')
    +'</button>';
}
function teamChip(c){
  var ids=c.team_code?(teamMembers[String(c.team_code).toUpperCase()]||[]):[],y=new Date(today());y.setDate(y.getDate()-1);var yi=iso(y);
  var nig=ids.filter(function(uid){return (ciBy[uid]||[]).some(function(x){return x.date>=yi&&(x.niggles||[]).length})}).length;
  var ci=ids.filter(function(uid){return (ciBy[uid]||[]).some(function(x){return x.date>=yi})}).length;
  var r=runway(c),tn=daysUntil(c.tournament_date);
  return '<button class="cchip '+r.cls+'" onclick="openTeam(\''+c.id+'\')">'
    +'<div class="cc-top"><span class="rd '+(nig?'amber':'green')+'"></span><b>'+esc(c.name)+'</b><span class="cc-tag">Team</span></div>'
    +'<div class="cc-sub">'+ids.length+' player'+(ids.length===1?'':'s')+' · '+ci+' checked in · '+(nig?'<span class="amber">'+nig+' niggle'+(nig>1?'s':'')+'</span>':'no niggles')+'</div>'
    +'<div class="cc-sub '+(r.cls==='red'?'red':r.cls==='amber'?'amber':'')+'">'+(r.n===null?'No program dates':r.n<0?'Program ran out':'Programmed to '+fmtShort(c.programmed_until))+(tn!==null&&tn>=0?' · '+esc(c.next_tournament||'Tournament')+' '+tn+'d':'')+'</div>'
    +'</button>';
}
// ── Pillar blocks on Today ──
function isTop(t){var n=daysUntil(t.due_date);return t.star||(n!==null&&n<=1)}
function miniRow(t){
  var n=daysUntil(t.due_date),cn=t.client_id?clientName(t.client_id):null;
  return '<div class="mr"><button class="tick" onclick="toggleDone(\''+t.id+'\')" title="Mark done">'+(t.status==='done'?'✓':'')+'</button>'
    +'<div class="mr-b" onclick="openTodo(\''+t.id+'\')"><span>'+esc(t.title)+'</span>'
    +'<span class="mr-m">'+(t.stream?'<i class="st">'+esc(t.stream)+'</i>':'')+(cn?'<i class="cl">'+esc(cn)+'</i>':'')
    +(t.due_date?'<i class="'+(n<0?'red':n<=1?'amber':'')+'">'+(n<0?'Overdue ':n===0?'Today':n===1?'Tomorrow':'Due ')+(n>1||n<0?fmtShort(t.due_date):'')+'</i>':'')+'</span></div>'
    +'<button class="star'+(t.star?' on':'')+'" onclick="toggleStar(\''+t.id+'\')" title="'+(t.star?'Unstar':'Star for today')+'">★</button></div>';
}
function pillarBlock(p,title){
  var open=todos.filter(function(t){return (t.section||'')===p.k&&t.status==='open'});
  var top=open.filter(isTop).sort(function(a,b){return (b.star?1:0)-(a.star?1:0)||String(a.due_date||'9').localeCompare(String(b.due_date||'9'))||a.sort-b.sort});
  var rest=open.filter(function(t){return !isTop(t)});
  var gks=[];(p.streams.length?p.streams:[]).concat(['']).forEach(function(s){if(rest.some(function(t){return (t.stream||'')===s||(s===''&&p.streams.indexOf(t.stream||'')<0)}))gks.push(p.k+'|'+s)});
  var allOpen=gks.length&&gks.every(function(k){return tOpenGroups[k]});
  var h='<section class="tb"><div class="tb-h"><b>'+esc(title||p.k)+'</b><span class="tb-r"><span>'+open.length+' open</span>'
    +(gks.length?'<button type="button" class="tgall" onclick="tgAll(this)">'+(allOpen?'Collapse all':'Expand all')+'</button>':'')+'</span></div>';
  h+=top.length?top.map(miniRow).join(''):'<div class="tb-empty">'+(p.k==='RA'?'Nothing starred. Tap ★ on the must-dos for today.':'Nothing due or starred.')+'</div>';
  var groups=(p.streams.length?p.streams:[]).concat(['']);
  groups.forEach(function(s){
    var items=rest.filter(function(t){return (t.stream||'')===s||(s===''&&p.streams.indexOf(t.stream||'')<0)});
    if(!items.length)return;
    var gk=p.k+'|'+s;
    h+='<details class="tb-g"'+(tOpenGroups[gk]?' open':'')+' ontoggle="tOpenGroups[\''+gk+'\']=this.open;tgLbl(this.closest(\'section\'))"><summary>'+esc(s||(p.streams.length?'Other':'More'))+' <span>'+items.length+'</span></summary>'+items.map(miniRow).join('')+'</details>';
  });
  h+='<form class="tb-add" onsubmit="todayAdd(event,\''+p.k+'\')"><input placeholder="+ Add to '+esc(p.k)+'" maxlength="200">'
    +(p.streams.length?'<select aria-label="Stream">'+p.streams.map(function(s){return '<option>'+esc(s)+'</option>'}).join('')+'<option value="">None</option></select>':'')+'</form>';
  return h+'</section>';
}
function tgLbl(sec){var b=sec&&sec.querySelector('.tgall');if(!b)return;var ds=[].slice.call(sec.querySelectorAll('details.tb-g'));b.textContent=ds.length&&ds.every(function(d){return d.open})?'Collapse all':'Expand all'}
function tgAll(btn){var sec=btn.closest('section'),ds=[].slice.call(sec.querySelectorAll('details.tb-g')),o=!ds.every(function(d){return d.open});ds.forEach(function(d){d.open=o});btn.textContent=o?'Collapse all':'Expand all'}
async function todayAdd(e,pk){
  e.preventDefault();var inp=e.target.querySelector('input'),sel=e.target.querySelector('select'),v=inp.value.trim();if(!v)return;
  try{await api('todo_save',{todo:{title:v,section:pk,stream:sel?sel.value||null:null,status:'open'}})}catch(err){toast(err.message);return}
  toast('Added');await load();
}
async function toggleStar(id){
  var t=todos.find(function(x){return x.id===id});if(!t)return;t.star=!t.star;refresh();
  try{await api('todo_save',{id:id,todo:{star:t.star}})}catch(err){toast(err.message);await load()}
}
// ── Calendar ──
async function loadCal(){
  calState='loading';
  try{var d=await api('calendar',{days:14});calEvents=d.events||[];calState=d.setup?'setup':'ok'}catch(e){calState='err';calEvents=[]}
  if(tab==='today')render();
}
function sydDate(d){return new Date(d).toLocaleDateString('en-CA',{timeZone:TZ})}
function sydTime(d){return new Date(d).toLocaleTimeString('en-AU',{hour:'numeric',minute:'2-digit',timeZone:TZ}).replace(' ','').toLowerCase()}
function calBlock(){
  var h='<section class="tb cal"><div class="tb-h"><b>Calendar</b><span>'+(calState==='loading'||calState==='idle'?'Loading…':calState==='err'?'Couldn\'t load':'')+'</span></div>';
  if(calState==='setup')return h+'<div class="tb-empty">Calendar feed not connected yet.</div></section>';
  var t0=sydDate(new Date()),t1=sydDate(new Date(Date.now()+864e5)),now=Date.now();
  function onDay(e,day){return e.allDay?(e.date<=day&&sydDate(new Date(e.end).getTime()-1)>=day):sydDate(e.start)===day}
  function row(e,withDay){var past=!e.allDay&&new Date(e.end).getTime()<now;
    return '<div class="cal-e'+(past?' past':'')+'"><span class="cal-t">'+(withDay?'<b>'+new Date(e.allDay?e.date+'T12:00:00':e.start).toLocaleDateString('en-AU',{weekday:'short',day:'numeric',month:'short',timeZone:TZ})+'</b>':'')+(e.allDay?'All day':sydTime(e.start)+(withDay?'':'–'+sydTime(e.end)))+'</span><span>'+esc(e.title)+(e.location&&!withDay?' <i>· '+esc(e.location)+'</i>':'')+'</span></div>'}
  var left='';
  [[t0,'Today'],[t1,'Tomorrow']].forEach(function(dd){
    var ev=(calEvents||[]).filter(function(e){return onDay(e,dd[0])});
    left+='<div class="cal-d">'+dd[1]+'</div>';
    if(!ev.length)left+='<div class="tb-empty">'+(calState==='ok'?'Nothing on.':'')+'</div>';
    ev.forEach(function(e){left+=row(e,false)});
  });
  var ahead=(calEvents||[]).filter(function(e){var sd=e.allDay?e.date:sydDate(e.start);return sd>t1}).sort(function(x,y){var kx=(x.allDay?x.date+'T00':sydDate(x.start)+'T'+new Date(x.start).toISOString()),ky=(y.allDay?y.date+'T00':sydDate(y.start)+'T'+new Date(y.start).toISOString());return kx<ky?-1:kx>ky?1:0}).slice(0,6);
  var right='<div class="cal-d">Coming up</div>'+(ahead.length?ahead.map(function(e){return row(e,true)}).join(''):'<div class="tb-empty">'+(calState==='ok'?'Nothing in the next 2 weeks.':'')+'</div>');
  return h+'<div class="cal-cols"><div>'+left+'</div><div class="cal-ahead">'+right+'</div></div></section>';
}
// ── Render ──
function renderToday(){
  main.classList.add('wide');
  document.querySelectorAll('.tab').forEach(function(b){b.classList.toggle('on',b.dataset.t==='today')});
  document.getElementById('addBtn').textContent='+ To-do';
  var hdr=document.querySelector('header');if(hdr)document.documentElement.style.setProperty('--hdrh',hdr.offsetHeight+'px');
  if(calState==='idle')loadCal();
  var ny=needsYou();NY_LAST=ny;var reds=ny.filter(function(x){return x.sev==='red'}).length;
  var d=new Date();
  var h='<div class="t-hello"><b>'+d.toLocaleDateString('en-AU',{weekday:'long',day:'numeric',month:'short'})+'</b><span>'+(ny.length?ny.length+' client item'+(ny.length>1?'s':'')+(reds?', '+reds+' urgent':''):'Clients all clear')+'</span></div>';
  var NYG=[{k:'nig',l:'Niggles',c:'nig'},{k:'prog',l:'Programming',c:'prog'},{k:'spike',l:'Load',c:'load'},{k:'tourn',l:'Tournaments',c:'load'},{k:'quiet',l:'Gone quiet',c:'quiet'}];
  var nyH='<section class="tb ny"><div class="tb-h"><b>Needs you</b><span>'+ny.length+'</span></div>'
    +(ny.length?NYG.map(function(g){
        var rows=ny.map(function(x,i){return{x:x,i:i}}).filter(function(o){return o.x.cat===g.k});if(!rows.length)return '';
        return '<div class="nyg '+g.c+'"><div class="nyg-h"><b>'+g.l+'</b><span>'+rows.length+'</span></div>'
          +rows.map(function(o){var x=o.x;return '<div class="nyr '+x.sev+'"><button class="tick" title="Clear until it triggers again" onclick="dismissNYi('+o.i+')"></button>'
          +'<div class="mr-b" onclick="'+x.open+'"><span>'+esc(x.t)+'</span><span class="mr-m"><i class="cl'+(x.isTeam?' tm':'')+'">'+esc(x.who)+'</i>'+(x.team?'<i class="st">'+esc(x.team)+'</i>':'')+'<i>'+esc(x.sub)+'</i></span></div></div>'}).join('')+'</div>'}).join('')
      :'<div class="tb-empty">Nothing from clients or teams. Programs, niggles and logging are all on track.</div>')+'</section>';
  var act=clients.filter(function(c){return c.status==='active'});
  var chips='<section class="tb"><div class="tb-h"><b>Clients</b><span>'+act.filter(function(c){return kindOf(c)!=='team'}).length+' active</span></div><div class="cchips">'
    +act.filter(function(c){return kindOf(c)!=='team'}).map(clientChip).join('')+act.filter(function(c){return kindOf(c)==='team'}).map(teamChip).join('')
    +'</div><div class="cc-leg"><span><i class="g"></i>On pace</span><span><i class="a"></i>Behind</span><span><i class="r"></i>Well over</span><span>| = where they should be today</span><span>Ratios: green = sweet spot 0.9–1.1</span><span>Dot by name = latest check-in</span></div></section>';
  var others=sections().filter(function(s){return !pillarOf(s)&&todos.some(function(t){return t.section===s&&t.status==='open'})});
  h+='<div class="today"><div class="tcol a">'
    +'<div style="order:1">'+calBlock()+'</div>'
    +'<div style="order:2">'+pillarBlock(PILLARS[0],'RA today')+'</div>'
    +'<div style="order:3">'+nyH+'</div>'
    +'<div style="order:7">'+chips+'</div>'
    +'</div><div class="tcol b">'
    +'<div style="order:4">'+pillarBlock(PILLARS[1])+'</div>'
    +'<div style="order:5">'+pillarBlock(PILLARS[2])+'</div>'
    +others.map(function(s){return '<div style="order:6">'+pillarBlock({k:s,streams:[]})+'</div>'}).join('')
    +'</div></div>';
  main.innerHTML=h;
}
// ── Client sheet (full card in an overlay) ──
function openClient(id){sheetId=id;renderSheet();var el=document.getElementById('csheet');el.classList.add('open');el.scrollTop=0;document.body.style.overflow='hidden'}
function closeClient(){sheetId=null;document.getElementById('csheet').classList.remove('open');document.body.style.overflow=''}
function renderSheet(){
  var c=clients.find(function(x){return x.id===sheetId});if(!c){closeClient();return}
  document.getElementById('csheet').innerHTML='<div class="td-top"><button class="btn sm" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)" onclick="closeClient()">← Back</button><div class="sp"></div></div><div class="td-main" style="max-width:820px">'+card(c)+'</div>';
}
function clientTodos(c){
  var list=todos.filter(function(t){return t.client_id===c.id&&(t.status==='open'||t.status==='later')});
  return '<div class="ctodo"><div class="k">To-dos for '+esc(c.name)+'</div>'+(list.length?list.map(miniRow).join(''):'<div class="tb-empty">None yet.</div>')
    +'<form class="tb-add" onsubmit="clientAdd(event,\''+c.id+'\')"><input placeholder="+ Add a to-do for '+esc(c.name)+'" maxlength="200"></form></div>';
}
async function clientAdd(e,cid){
  e.preventDefault();var inp=e.target.querySelector('input'),v=inp.value.trim();if(!v)return;
  try{await api('todo_save',{todo:{title:v,section:'DBSP',stream:'Coaching',client_id:cid,status:'open'}})}catch(err){toast(err.message);return}
  toast('Added');await load();
}
function fillStreams(pk,val){
  var p=pillarOf(pk),sel=document.getElementById('tStream');if(!sel)return;
  sel.innerHTML='<option value="">None</option>'+(p?p.streams:[]).map(function(s){return '<option>'+esc(s)+'</option>'}).join('');
  sel.value=val||'';
}
