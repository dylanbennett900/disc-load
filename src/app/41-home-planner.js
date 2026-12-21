// ── NEW HOME (beta): week template + Today's jobs ──
// Rogue: Gym 3 (LB Strength) is optional (Nov 2026)
function gymOptional(k){return k==='lbs'&&typeof dbspTeamKey==='function'&&dbspTeamKey()==='rogue'}
var WK_ITEMS={fcs:'F&C Speed',fca:'F&C Accel',fbp:'Gym: Full Body Power',lbp:'Gym: Lower Body Power',lbs:'Gym: Lower Body Strength',gd2:'Gym: GD-2 Power Up',team:'Team training',tourn:'Tournament'};
var WK_ORDER=['fcs','fca','fbp','lbp','lbs','gd2','team','tourn'];
var WK_DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
var WK_DAYS_LONG=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
var weekOne=[],weekTpl=null,weekOv={},gymDone={},myFcPhaseKv=null,teamFcPhase=null,teamTourn=null,betaHome=false,wkDraft=null,wkEditDay=-1,wkOvDate=null;
function hv2Iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function hv2Dow(d){return (d.getDay()+6)%7}
function newHomeOn(){
  if(!currentUser)return false;
  return true; // live for every signed-in user (21 Nov 2026)
}
function newHomeEligible(){return !!currentUser}
// F&C and gym sessions only show for people on a DBSP program (team code, coaching client, Pro); everyone else gets team training, check-ins and recovery
function programItemsOn(){return typeof fcAccess==='function'&&fcAccess()}
function visibleItems(arr){return programItemsOn()?arr:(arr||[]).filter(function(k){return k==='team'||k==='tourn'})}
function myFcPhase(){return myFcPhaseKv||teamFcPhase||'p1'}
async function loadWeekStuff(){
  if(!currentUser||!SUPABASE_READY)return;
  try{
    var r=await sb.from('user_kv').select('key,value').eq('user_id',currentUser.id).in('key',['week_one','week_template','week_overrides','gym_done','fc_phase','beta_home']);
    weekTpl=null;weekOne=[];weekOv={};gymDone={};myFcPhaseKv=null;betaHome=false;
    (r.data||[]).forEach(function(x){
      try{
        if(x.key==='week_template')weekTpl=JSON.parse(x.value);
        else if(x.key==='week_one')weekOne=JSON.parse(x.value)||[];
        else if(x.key==='week_overrides')weekOv=JSON.parse(x.value)||{};
        else if(x.key==='gym_done')gymDone=JSON.parse(x.value)||{};
        else if(x.key==='fc_phase')myFcPhaseKv=x.value;
        else if(x.key==='beta_home')betaHome=x.value==='1';
      }catch(e){}
    });
    try{var op=await sb.rpc('am_i_on_program');onProgram=!!op.data;}catch(e){onProgram=false}
    var tk=typeof dbspTeamKey==='function'?dbspTeamKey():null;
    if(tk){var ts=await sb.from('team_settings').select('fc_phase,tourn_date,tourn_name').eq('team_key',tk).maybeSingle();teamFcPhase=ts.data&&ts.data.fc_phase||null;
      teamTourn=ts.data&&ts.data.tourn_date?{date:ts.data.tourn_date,name:ts.data.tourn_name||'Tournament'}:null;
      if(tk!=='dbsp'){try{var tb=await sb.from('team_settings').select('week_bands,load_ref,week_plans').eq('team_key',tk).maybeSingle();
        if(!tb.error&&tb.data){teamWeekBands=tb.data.week_bands||{};teamLoadRef=tb.data.load_ref||null;teamWeekPlans=tb.data.week_plans||{};}}catch(e){}}
      // Team tournament from the Hub fills the player's tournament if they haven't set their own (drives the build/peak/taper bands)
      var tdEl=document.getElementById('tourn-date'),tnEl=document.getElementById('tourn-name');
      if(teamTourn&&tdEl&&!tdEl.value&&teamTourn.date>=hv2Iso(new Date())){tdEl.value=teamTourn.date;if(tnEl&&!tnEl.value)tnEl.value=teamTourn.name;}}
  }catch(e){}
  if(['p1','p2','p3'].indexOf(myFcPhase())>=0){dbspPhase=myFcPhase();fcPhase=myFcPhase();
    document.querySelectorAll('.dbsp-phase-btn').forEach(function(b){var oc=b.getAttribute('onclick')||'';if(oc.indexOf('setDBSPPhase')>=0)b.classList.toggle('on',oc.indexOf("'"+dbspPhase+"'")>=0);});}
  applyHomeMode();
  if(normOn()||Object.keys(teamWeekBands).length){try{renderDashboard()}catch(e){}}
}
function saveKv(key,obj){
  if(!currentUser||!SUPABASE_READY)return Promise.resolve();
  return sb.from('user_kv').upsert({user_id:currentUser.id,key:key,value:typeof obj==='string'?obj:JSON.stringify(obj),updated_at:new Date().toISOString()},{onConflict:'user_id,key'});
}

// Rules-based week generator (DBSP week rules, Nov 2026)
function genWeek(team){
  var T={};(team||[]).forEach(function(i){T[i]=1});
  var days=[[],[],[],[],[],[],[]];
  (team||[]).forEach(function(i){days[i].push('team')});
  var free=[0,1,2,3,4,5,6].filter(function(i){return !T[i]});
  // speed: earliest free day that leaves room for accel 2+ days later (Mon-Sat)
  var speed=-1,accel=-1;
  for(var a=0;a<free.length&&speed<0;a++){
    var cand=free.filter(function(d){return d>=free[a]+2&&d<=5});
    if(cand.length){speed=free[a];accel=cand[cand.length-1];}
  }
  if(speed<0&&free.length){speed=free[0];}
  if(speed>=0){days[speed].push('fcs','fbp');}
  if(accel>=0){days[accel].push('fca','lbs');}
  // LB Power in the middle: free day between speed and accel nearest the midpoint, else a team day (gym AM)
  if(speed>=0){
    var end=accel>=0?accel:6,mid=(speed+end)/2,best=-1,bd=99;
    for(var d=speed+1;d<end-(accel>=0?1:0);d++){if(!T[d]&&Math.abs(d-mid)<bd){bd=Math.abs(d-mid);best=d;}} // free day, not the day before accel + LB Str
    if(best<0){for(var d2=speed+1;d2<end;d2++){if(Math.abs(d2-mid)<bd){bd=Math.abs(d2-mid);best=d2;}}}
    if(best>=0)days[best].push('lbp');
  }
  return days.map(function(x){return WK_ORDER.filter(function(k){return x.indexOf(k)>=0})});
}
// Tournament (taper) week: team date from the Hub wins for team players, else the player's own
function tournInfo(){
  var today=hv2Iso(new Date());
  if(teamTourn&&teamTourn.date>=today)return teamTourn;
  var el=document.getElementById('tourn-date');if(el&&el.value&&el.value>=today)return{date:el.value,name:(document.getElementById('tourn-name')||{}).value||'Tournament'};
  return null;
}
function taperWeek(team,tIso){
  var T={};(team||[]).forEach(function(i){T[i]=1});
  var td=hv2Dow(new Date(tIso+'T12:00:00')),days=[[],[],[],[],[],[],[]];
  days[td].push('tourn');if(td===5)days[6].push('tourn');
  for(var i=0;i<td;i++)if(T[i])days[i].push('team');
  if(td-2>=0)days[td-2].push('gd2');
  var sp=-1;for(var j=0;j<td-2;j++){if(!T[j]){sp=j;break;}}
  if(sp>=0)days[sp].push('fcs','fbp');else{for(var k=0;k<td-2;k++){if(days[k].indexOf('gd2')<0){days[k].push('fbp');break;}}}
  return days.map(function(x){return WK_ORDER.filter(function(k){return x.indexOf(k)>=0})});
}
function taperWeekFor(date){
  var t=tournInfo();if(!t)return null;
  var ws=weekStart(date),tw=weekStart(new Date(t.date+'T12:00:00'));
  return ws.getTime()===tw.getTime()?taperWeek(weekTpl?weekTpl.team:[1,3],t.date):null;
}
function itemsFor(date){return visibleItems(planFilter(date,itemsForRaw(date)))}
// Coach week plan: no team training on nights the plan doesn't list (e.g. over the Christmas break)
function planFilter(date,items){var P=teamPlanFor(date);if(!P||!P.nights||items.indexOf('team')<0)return items;
  return P.nights.indexOf(String(hv2Dow(date)+1))>=0?items:items.filter(function(k){return k!=='team'});}
function itemsForRaw(date){
  var iso=hv2Iso(date);
  if(weekOv[iso])return weekOv[iso];
  var one=weekOneFor(date);if(one)return (one.days&&one.days[hv2Dow(date)])||[];
  var tw=taperWeekFor(date);if(tw)return tw[hv2Dow(date)];
  var tpl=weekTpl||{days:genWeek([1,3])};
  return (tpl.days&&tpl.days[hv2Dow(date)])||[];
}

// ── Week setup / edit sheet ──
function ensureWkSheet(){
  if(document.getElementById('wk-sheet'))return;
  var o=document.createElement('div');o.className='pf-overlay';o.id='wk-overlay';o.onclick=function(){closeWeekSheet(true)};
  var s=document.createElement('div');s.className='pf-sheet';s.id='wk-sheet';
  document.body.appendChild(o);document.body.appendChild(s);
}
function openWeekSheet(dateIso){
  if(!currentUser){signIn();return;}
  if(!dateIso&&plannerV2On()){openPlanner();return;}
  ensureWkSheet();
  wkOvDate=dateIso||null;wkEditDay=-1;
  if(wkOvDate){wkDraft={team:[],gym:(weekTpl&&weekTpl.gym)||'am',days:null,day:(itemsFor(new Date(dateIso+'T12:00:00'))||[]).slice()};}
  else{var t=weekTpl||{team:[1,3],gym:'am',days:genWeek([1,3])};wkDraft={team:(t.team||[]).slice(),gym:t.gym||'am',days:t.days.map(function(x){return x.slice()})};}
  renderWeekSheet();
  document.getElementById('wk-overlay').classList.add('open');document.getElementById('wk-sheet').classList.add('open');
}
function closeWeekSheet(skip){
  if(skip&&!weekTpl&&!wkOvDate&&currentUser){try{localStorage.setItem('wk-skip-'+currentUser.id,'1')}catch(e){}}
  var o=document.getElementById('wk-overlay'),s=document.getElementById('wk-sheet');if(o)o.classList.remove('open');if(s)s.classList.remove('open');
}
function wkToggleTeam(i){var t=wkDraft.team,k=t.indexOf(i);if(k>=0)t.splice(k,1);else t.push(i);t.sort();wkDraft.days=genWeek(t);wkEditDay=-1;renderWeekSheet();}
function wkSetGym(g){wkDraft.gym=g;renderWeekSheet();}
function wkPickDay(i){wkEditDay=wkEditDay===i?-1:i;renderWeekSheet();}
function wkToggleItem(i,k){var arr=wkOvDate?wkDraft.day:wkDraft.days[i];if(k==='rest'){arr.length=0;}else{var j=arr.indexOf(k);if(j>=0)arr.splice(j,1);else arr.push(k);}
  var sorted=WK_ORDER.filter(function(x){return arr.indexOf(x)>=0});if(wkOvDate)wkDraft.day=sorted;else wkDraft.days[i]=sorted;renderWeekSheet();}
function wkLine(items){
  items=visibleItems(items);
  if(!items.length)return '<span style="color:var(--t3)">Rest</span>';
  return items.map(function(k){return k==='team'?'<span style="color:var(--cyan);font-weight:700">Team training</span>':'<b>'+WK_ITEMS[k]+'</b>'}).join(' <span style="color:var(--t3)">then</span> ');
}
function wkChips(i,items){
  var opts=WK_ORDER.filter(function(k){return visibleItems([k]).length});
  return '<div class="ci-chips" style="padding:4px 0 10px 54px">'+"<button class='ci-chip sm"+(!items.length?" on":"")+"' onclick='wkToggleItem("+i+",\"rest\")'>Rest</button>"+opts.map(function(k){return "<button class='ci-chip sm"+(items.indexOf(k)>=0?" on":"")+"' onclick='wkToggleItem("+i+",\""+k+"\")'>"+WK_ITEMS[k]+"</button>"}).join('')+'</div>';
}
function renderWeekSheet(){
  var s=document.getElementById('wk-sheet');if(!s)return;var d=wkDraft,h='';
  if(wkOvDate){
    var dt=new Date(wkOvDate+'T12:00:00');
    h+='<div class="pf-title">Change '+WK_DAYS_LONG[hv2Dow(dt)]+'</div><div class="pf-sub">Just this date. Your usual week stays the same.</div>'
      +'<div class="ci-chips">'+"<button class='ci-chip"+(!d.day.length?" on":"")+"' onclick='wkToggleItem(0,\"rest\")'>Rest</button>"+WK_ORDER.filter(function(k){return visibleItems([k]).length}).map(function(k){return "<button class='ci-chip"+(d.day.indexOf(k)>=0?" on":"")+"' onclick='wkToggleItem(0,\""+k+"\")'>"+WK_ITEMS[k]+"</button>"}).join('')+'</div>'
      +'<div class="pf-acts"><button class="pf-skip" onclick="resetDayOverride()">Back to usual</button><button class="pf-save" onclick="saveWeekSheet()">Save</button></div>';
    s.innerHTML=h;return;
  }
  h+='<div class="pf-title">Set up your week</div><div class="pf-sub">'+(programItemsOn()?'Tell us when your team trains. We\'ll fit your F&amp;C and gym around it. Tap any day to change it.':'Tell us when your team trains so your week and check-ins line up.')+'</div>'
    +'<span class="pf-lbl">Team training</span><div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px">'
    +WK_DAYS.map(function(n,i){var on=d.team.indexOf(i)>=0;return "<button class='ci-chip"+(on?" on":"")+"' style='padding:10px 0;border-radius:10px' onclick='wkToggleTeam("+i+")'>"+n+"</button>"}).join('')+'</div>'
    +'<span class="pf-lbl">Gym usually</span><div class="ci-chips">'
    +[['am','Morning'],['pm','Evening']].map(function(o){return "<button class='ci-chip"+(d.gym===o[0]?" on":"")+"' onclick='wkSetGym(\""+o[0]+"\")'>"+o[1]+"</button>"}).join('')+'</div>'
    +'<span class="pf-lbl">Your week</span><div style="border:1px solid var(--bd2);border-radius:12px;padding:2px 12px;background:var(--sf)">';
  d.days.forEach(function(items,i){
    h+="<button onclick='wkPickDay("+i+")' style='display:grid;grid-template-columns:44px 1fr;gap:10px;width:100%;text-align:left;background:transparent;padding:10px 0;border-bottom:"+(i<6?"1px solid var(--bd)":"none")+";font-size:13px;color:var(--t)'><span style='font-weight:700;color:var(--t3)'>"+WK_DAYS[i]+"</span><span>"+wkLine(items)+"</span></button>";
    if(wkEditDay===i)h+=wkChips(i,items);
  });
  h+='</div>'+(programItemsOn()?'<div class="ci-msg" style="text-align:left">Speed comes before acceleration, no F&amp;C on team days, and lower body strength goes last in the week.</div>':'')
    +'<div class="pf-acts"><button class="pf-skip" onclick="closeWeekSheet(true)">'+(weekTpl?'Cancel':'Later')+'</button><button class="pf-save" onclick="saveWeekSheet()">Looks good</button></div>';
  s.innerHTML=h;
}
async function saveWeekSheet(){
  if(wkOvDate){weekOv[wkOvDate]=wkDraft.day;await saveKv('week_overrides',weekOv);}
  else{weekTpl={v:1,team:wkDraft.team,gym:wkDraft.gym,days:wkDraft.days};await saveKv('week_template',weekTpl);}
  closeWeekSheet(false);showSave('saved','Week saved ✓');renderHomeV2();
}
async function resetDayOverride(){if(wkOvDate){delete weekOv[wkOvDate];await saveKv('week_overrides',weekOv);}closeWeekSheet(false);renderHomeV2();}
function maybePromptWeek(){
  if(!newHomeOn()||weekTpl)return;
  var sk=null;try{sk=localStorage.getItem('wk-skip-'+currentUser.id)}catch(e){}
  if(sk)return;
  var tries=0;(function go(){
    var busy=document.querySelector('.install-overlay.open,.upgrade-overlay.open,.pf-overlay.open');
    if(busy&&tries++<60){setTimeout(go,1500);return;}
    openWeekSheet();
  })();
}


// ── Week planner v2 (testing on the coach account first, Dec 2026) ──
// Player sets team days (+ AM/PM) and when they can gym each day (AM / PM / not that day).
// The app suggests where F&C and gym go using the week rules; the player can move anything, with a heads-up when a rule is broken.
function plannerV2On(){return !!currentUser} // live for everyone from 1 Dec 2026
var PL_MOVABLE=['fcs','fca','fbp','lbp','lbs'];
var PL_RUN={fcs:1,fca:1},PL_GYM={fbp:1,lbp:1,lbs:1,gd2:1};
function plDefaults(){return{team:[1,3],teamTime:{1:'pm',3:'pm'},gymTime:['am','am','am','am','am','am',null]}}
// One-off weeks ("this week only" / "next week only"): [{ws:'YYYY-MM-DD' Monday, tpl:{v2 template}}]
function weekOneFor(date){var ws=hv2Iso(weekStart(date));var w=(weekOne||[]).filter(function(x){return x.ws===ws})[0];return w?w.tpl:null}
function tplFor(date){return weekOneFor(date)||weekTpl}
function plGymTime(i){var t=tplFor(new Date());if(t&&t.gymTime)return t.gymTime[i]||null;return t&&t.gym||'am'}
function plTeamTime(i){var t=tplFor(new Date());return (t&&t.teamTime&&t.teamTime[i])||'pm'}
// where each movable item sits: {fcs:dayIdx|-1,...}
function plPlace(days){var p={};PL_MOVABLE.forEach(function(k){p[k]=-1});days.forEach(function(arr,i){arr.forEach(function(k){if(k in p)p[k]=i})});return p}
function plBuild(team,p){
  var days=[[],[],[],[],[],[],[]];team.forEach(function(i){days[i].push('team')});
  PL_MOVABLE.forEach(function(k){if(p[k]>=0)days[p[k]].push(k)});
  return days.map(function(x){return WK_ORDER.filter(function(k){return x.indexOf(k)>=0})});
}
// Rule checks on a placement. Returns [{k,msg,hard}] (k = the item the warning is about)
function plIssues(d,p){
  var T={},out=[];d.team.forEach(function(i){T[i]=1});
  var gt=function(i){return d.gymTime[i]},tt=function(i){return d.teamTime[i]||'pm'},ft=function(i){return d.fcTime?d.fcTime[i]:'am'};
  ['fcs','fca'].forEach(function(k){var i=p[k];if(i<0||T[i])return;
    if(!ft(i))out.push({k:k,msg:WK_ITEMS[k]+': you said you can\'t run '+WK_DAYS_LONG[i],hard:1});
    else{var g=['fbp','lbp','lbs'].filter(function(x){return p[x]===i})[0];
      if(g&&gt(i)==='am'&&ft(i)==='pm')out.push({k:g,msg:WK_ITEMS[g]+' is in the morning before your evening run on '+WK_DAYS_LONG[i]+'. Run first, then gym'});}});
  ['fcs','fca'].forEach(function(k){if(p[k]>=0&&T[p[k]])out.push({k:k,msg:WK_ITEMS[k]+' is on a team training day',hard:1})});
  ['fbp','lbp','lbs'].forEach(function(k){var i=p[k];if(i<0)return;
    if(!gt(i))out.push({k:k,msg:WK_ITEMS[k]+': you said you can\'t gym '+WK_DAYS_LONG[i],hard:1});
    else if(T[i]&&gt(i)===tt(i))out.push({k:k,msg:WK_ITEMS[k]+' and team training are both '+(gt(i)==='am'?'in the morning':'in the evening')+' on '+WK_DAYS_LONG[i],hard:1});});
  if(p.fcs>=0&&p.fca>=0){
    if(p.fca<p.fcs)out.push({k:'fca',msg:'Acceleration is before Speed. Speed comes first in the week',hard:1});
    else if(p.fca===p.fcs)out.push({k:'fca',msg:'Speed and Acceleration on the same day',hard:1});
    else if(p.fca-p.fcs<2)out.push({k:'fca',msg:'Speed and Acceleration are on back-to-back days'});}
  if(p.lbs>=0){var runAfter=['fcs','fca'].some(function(k){return p[k]>p.lbs});
    if(runAfter)out.push({k:'lbs',msg:'Lower Body Strength is before a run. Keep it last in the week',hard:1});
    if(p.lbp>=0&&p.lbp===p.lbs-1)out.push({k:'lbp',msg:'Lower Body Power is the day before Lower Body Strength'});
    if(p.lbp>p.lbs)out.push({k:'lbp',msg:'Lower Body Power is after Lower Body Strength'});}
  if(p.fbp>=0&&p.lbp>=0&&p.fbp===p.lbp)out.push({k:'lbp',msg:'Two gym sessions on '+WK_DAYS_LONG[p.lbp]});
  if(p.lbs>=0&&(p.lbs===p.fbp||p.lbs===p.lbp))out.push({k:'lbs',msg:'Two gym sessions on '+WK_DAYS_LONG[p.lbs]});
  var rest=plBuild(d.team,p).filter(function(x){return !x.length}).length;
  if(!rest)out.push({k:null,msg:'No rest day this week. Aim for at least one, ideally two'});
  return out;
}
function plScore(d,p){
  var s=0;plIssues(d,p).forEach(function(x){s+=x.hard?100:15});
  if(p.fcs>=0&&p.fbp===p.fcs)s-=6; if(p.fca>=0&&p.lbs===p.fca)s-=6;   // pairings
  if(p.fca>5)s+=4;                                                      // accel by Saturday
  if(p.fcs>=0&&p.fbp>=0&&p.fbp>p.fcs)s+=3;                              // FB Power opens the week
  if(p.fcs>=0&&p.fca>=0&&p.lbp>=0){var mid=(p.fcs+p.fca)/2;s+=Math.abs(p.lbp-mid);if(p.lbp<=p.fcs||p.lbp>=p.fca)s+=4;}
  if(p.fcs>=0)s+=p.fcs*0.5;                                             // earlier speed
  if(p.fcs>=0&&p.fca>p.fcs)s-=(p.fca-p.fcs)*0.6;                         // spread speed and accel
  if(p.fbp>=0&&p.lbp>=0&&p.fbp>p.lbp)s+=5;                              // FB Power before LB Power
  var rest=plBuild(d.team,p).filter(function(x){return !x.length}).length;if(rest>=2)s-=3;
  var days=plBuild(d.team,p);days.forEach(function(x){if(x.length>3)s+=10});
  if(p.lbs>=0&&p.fca>=0&&p.lbs!==p.fca&&p.lbs>=0)s+=2;
  return s;
}
// Best placement for the rules. Items that can't be placed sensibly are left out (shown as "not placed").
function plSuggest(d){
  var best=null,bs=1e9,r=[0,1,2,3,4,5,6];
  r.forEach(function(a){r.forEach(function(b){if(b<=a)return;r.forEach(function(c){r.forEach(function(e){r.forEach(function(f){
    var p={fcs:a,fca:b,fbp:c,lbp:e,lbs:f},sc=plScore(d,p);if(sc<bs){bs=sc;best=p;}});});});});});
  // drop anything still breaking a hard rule (e.g. no gym days at all)
  var iss=plIssues(d,best).filter(function(x){return x.hard&&x.k});
  iss.forEach(function(x){if((PL_GYM[x.k]&&!d.gymTime[best[x.k]])||(PL_RUN[x.k]&&d.fcTime&&!d.fcTime[best[x.k]]))best[x.k]=-1});
  return best;
}
// Players place sessions wherever they want; for the suggestion every day counts as available
function plAvail(d){var o=Object.assign({},d);
  o.gymTime=[0,1,2,3,4,5,6].map(function(i){return d.gymTime[i]||'am'});
  o.fcTime=[0,1,2,3,4,5,6].map(function(i){return (d.fcTime&&d.fcTime[i])||'am'});return o}
function plSug(d){return plSuggest(programItemsOn()&&plDirectOn()?plAvail(d):d)}
// Give a day a sensible time when a session lands on it (team AM -> PM, else AM; gym follows a run on that day)
function plFillTime(d,k,i){if(i<0||!plDirectOn())return;var team=d.team.indexOf(i)>=0?(d.teamTime[i]||'pm'):null,def=team==='am'?'pm':'am';
  if(PL_GYM[k]&&!d.gymTime[i])d.gymTime[i]=d.fcTime[i]&&['fcs','fca'].some(function(x){return d.p[x]===i})?d.fcTime[i]:def;
  if(PL_RUN[k]&&!d.fcTime[i])d.fcTime[i]=def;}
function plFillAll(d){PL_MOVABLE.forEach(function(k){plFillTime(d,k,d.p[k])})}
var plDraft=null,plSel=null,plScope='every';
function plWeekIso(scope){var d=new Date();if(scope==='next')d.setDate(d.getDate()+7);return hv2Iso(weekStart(d))}
function plSetScope(sc){plScope=sc;openPlanner(sc,true);}
function openPlanner(scope,keep){
  ensureWkSheet();
  plScope=scope||'every';
  var one=plScope==='every'?null:(weekOne||[]).filter(function(x){return x.ws===plWeekIso(plScope)})[0];
  var t=(one&&one.tpl)||weekTpl||{},df=plDefaults();
  var team=(t.team||df.team).slice(),tt={};team.forEach(function(i){tt[i]=(t.teamTime&&t.teamTime[i])||'pm'});
  var gt=t.gymTime?t.gymTime.slice():[0,1,2,3,4,5,6].map(function(){return t.gym||'am'});
  var ft=t.fcTime?t.fcTime.slice():[0,1,2,3,4,5,6].map(function(){return 'am'});
  plDraft={team:team,teamTime:tt,gymTime:gt,fcTime:ft,p:null};
  plDraft.p=t.days?plPlace(t.days):plSug(plDraft); // keep the player's current layout (v1 or v2)
  plFillAll(plDraft);
  plDraft.own=!!t.days; // once a player has their own layout, the rules never move it for them
  plDraft.custom=!!one;
  plSel=null;renderPlanner();if(keep)return;
  document.getElementById('wk-overlay').classList.add('open');document.getElementById('wk-sheet').classList.add('open');
}
// Rules are suggestions only: changing availability only re-suggests the layout before the player has their own week
function plResuggest(){if(!plDraft.own){plDraft.p=plSug(plDraft);plFillAll(plDraft);}}
function plToggleTeam(i){var t=plDraft.team,k=t.indexOf(i);if(k>=0){t.splice(k,1);delete plDraft.teamTime[i];}else{t.push(i);t.sort();plDraft.teamTime[i]='pm';}plResuggest();plSel=null;renderPlanner();}
function plCycleTeam(i){var on=plDraft.team.indexOf(i)>=0;
  if(!on){plToggleTeam(i);return;}              // off -> PM
  if(plDraft.teamTime[i]==='pm'){plFlipTeamTime(i);return;} // PM -> AM
  plToggleTeam(i);}                               // AM -> off
function plFc(i,v){plDraft.fcTime[i]=v;plResuggest();plSel=null;renderPlanner();}
function plFlipTeamTime(i){plDraft.teamTime[i]=plDraft.teamTime[i]==='am'?'pm':'am';plResuggest();renderPlanner();}
function plGym(i,v){plDraft.gymTime[i]=v;plResuggest();plSel=null;renderPlanner();}
function plPick(k){plSel=plSel===k?null:k;renderPlanner();}
function plMove(k,i){plDraft.p[k]=i;plFillTime(plDraft,k,i);plDraft.own=true;plSel=null;renderPlanner();}
function plSetTime(k,v){if(!plDirectOn())return;var i=plDraft.p[k];if(i<0)return;if(PL_GYM[k])plDraft.gymTime[i]=v;else plDraft.fcTime[i]=v;plDraft.own=true;renderPlanner();}
function plRowTap(i){if(plSel)plMove(plSel,i);}
function plReset(){plDraft.p=plSug(plDraft);plFillAll(plDraft);plDraft.own=false;plSel=null;renderPlanner();}
// Place-directly planner (17 Dec 2026)
function plDirectOn(){return !!currentUser} // live for everyone from 17 Dec 2026
function renderPlannerOld(){
  var s=document.getElementById('wk-sheet');if(!s||!plDraft)return;var d=plDraft,p=d.p,sug=plSug(d);
  var iss=plIssues(d,p),issBy={};iss.forEach(function(x){if(x.k)(issBy[x.k]=issBy[x.k]||[]).push(x)});
  var days=plBuild(d.team,p),onProg=programItemsOn();
  var seg=function(cur,opts,fn){return '<div class="pl-seg">'+opts.map(function(o){return "<button class='"+(cur===o[0]?'on':'')+"' onclick=\""+fn(o[0])+"\">"+o[1]+"</button>"}).join('')+'</div>'};
  var wsD=function(sc){var x=new Date(plWeekIso(sc)+'T12:00:00');return x.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][x.getMonth()]};
  var h='<div class="pf-title">Plan your week</div>'
    +'<div class="pl-seg" style="margin:8px 0 2px;display:flex">'+[['every','Every week'],['this','This week only'],['next','Next week only']].map(function(o){return "<button style='flex:1;padding:8px 4px' class='"+(plScope===o[0]?'on':'')+"' onclick=\"plSetScope('"+o[0]+"')\">"+o[1]+"</button>"}).join('')+'</div>'
    +(plScope!=='every'?'<div class="ci-msg" style="text-align:left;margin:4px 0 0">Week of '+wsD(plScope)+'. Changes here only apply to that week. Your usual week stays the same.'+(d.custom?" <button class='pl-link' onclick='plClearOne()'>Back to my usual week</button>":'')+'</div>':'')
    +'<div class="pf-sub">'+(onProg?'Set when you train, when you can run your F&amp;C and when you can gym. We\'ll suggest a layout, then put anything wherever suits you: tap a session, then tap a day.':'Set when your team trains and when you usually gym, so your week and check-ins line up.')+'</div>';
  h+='<div class="pl-grid"'+(onProg?'':' style="grid-template-columns:34px auto auto"')+'><div></div><div class="pl-hd">Team</div>'+(onProg?'<div class="pl-hd">F&amp;C run</div>':'')+'<div class="pl-hd">Gym</div>';
  WK_DAYS.forEach(function(n,i){var on=d.team.indexOf(i)>=0;
    h+='<div class="pl-dn">'+n+'</div>'
      +'<button class="pl-tog'+(on?' on':'')+'" onclick="plCycleTeam('+i+')">'+(on?'Team '+(d.teamTime[i]==='am'?'AM':'PM'):'—')+'</button>'
      +(onProg?seg(d.fcTime[i]||'',[['am','AM'],['pm','PM'],['','–']],function(v){return "plFc("+i+",'"+v+"'===''?null:'"+v+"')"}).replace('pl-seg','pl-seg c'):'')
      +seg(d.gymTime[i]||'',[['am','AM'],['pm','PM'],['','–']],function(v){return "plGym("+i+",'"+v+"'===''?null:'"+v+"')"}).replace('pl-seg','pl-seg c');
  });
  h+='</div>';
  if(onProg){
    h+='<span class="pf-lbl">Your week</span><div class="pl-week">';
    days.forEach(function(items,i){
      var gt=d.gymTime[i],isTeam=d.team.indexOf(i)>=0,chips=[];
      items.forEach(function(k){
        if(k==='team'){chips.push('<span class="pl-chip team">Team '+(d.teamTime[i]==='am'?'AM':'PM')+'</span>');return;}
        var bad=false,warn=!!issBy[k]; // suggestions only, never shown as errors
        var tm=PL_GYM[k]?gt:d.fcTime[i];var lbl=HW_SHORT[k]+(tm?' '+tm.toUpperCase():'');
        chips.push("<button class='pl-chip"+(PL_RUN[k]?' run':' gym')+(plSel===k?' sel':'')+(bad?' bad':warn?' warn':'')+"' onclick=\"event.stopPropagation();plPick('"+k+"')\">"+lbl+"</button>");
      });
      var target=plSel&&plSel!==null;
      h+="<div class='pl-row"+(target?' tgt':'')+(target&&sug[plSel]===i?' sug':'')+"'"+(target?" onclick=\"plMove('"+plSel+"',"+i+")\"":'')+"><span class='pl-dn'>"+WK_DAYS[i]+"</span><div class='pl-chips'>"
        +(chips.length?chips.join(''):'<span class="pl-rest">Rest</span>')
        +(target&&sug[plSel]===i&&p[plSel]!==i?'<span class="pl-sugtag">Suggested</span>':'')+'</div></div>';
    });
    var unplaced=PL_MOVABLE.filter(function(k){return p[k]<0});
    if(unplaced.length)h+='<div class="pl-un">Not placed: '+unplaced.map(function(k){return "<button class='pl-chip"+(PL_RUN[k]?' run':' gym')+(plSel===k?' sel':'')+"' onclick=\"plPick('"+k+"')\">"+HW_SHORT[k]+"</button>"}).join('')+'</div>';
    h+='</div>';
    if(plSel)h+='<div class="ci-msg" style="text-align:left">Tap a day to move '+WK_ITEMS[plSel]+'. '+(p[plSel]>=0?"<button class='pl-link' onclick=\"plMove('"+plSel+"',-1)\">Take it out this week</button>":'')+'</div>';
    if(iss.length)h+='<div class="pl-iss"><div style="margin-bottom:4px;color:var(--t2);font-weight:600">Suggestions (optional)</div>'+iss.map(function(x){return '<div class="warn">· '+x.msg+'</div>'}).join('')+'<div style="margin-top:4px;color:var(--t3)">Your week, your call. Save it however it fits your schedule.</div></div>';
    var same=PL_MOVABLE.every(function(k){return p[k]===sug[k]});
    if(!same)h+="<button class='pl-link' style='margin-top:8px' onclick='plReset()'>Use the suggested week</button>";
  }
  h+='<div class="pf-acts"><button class="pf-skip" onclick="closeWeekSheet(true)">Cancel</button><button class="pf-save" onclick="savePlanner()">Save my week</button></div>';
  s.innerHTML=h;
}
function renderPlanner(){
  if(!plDirectOn())return renderPlannerOld();
  var s=document.getElementById('wk-sheet');if(!s||!plDraft)return;var d=plDraft,p=d.p,sug=plSug(d);
  var iss=plIssues(d,p),issBy={};iss.forEach(function(x){if(x.k)(issBy[x.k]=issBy[x.k]||[]).push(x)});
  var days=plBuild(d.team,p),onProg=programItemsOn();
  var seg=function(cur,opts,fn){return '<div class="pl-seg">'+opts.map(function(o){return "<button class='"+(cur===o[0]?'on':'')+"' onclick=\""+fn(o[0])+"\">"+o[1]+"</button>"}).join('')+'</div>'};
  var wsD=function(sc){var x=new Date(plWeekIso(sc)+'T12:00:00');return x.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][x.getMonth()]};
  var h='<div class="pf-title">Plan your week</div>'
    +'<div class="pl-seg" style="margin:8px 0 2px;display:flex">'+[['every','Every week'],['this','This week only'],['next','Next week only']].map(function(o){return "<button style='flex:1;padding:8px 4px' class='"+(plScope===o[0]?'on':'')+"' onclick=\"plSetScope('"+o[0]+"')\">"+o[1]+"</button>"}).join('')+'</div>'
    +(plScope!=='every'?'<div class="ci-msg" style="text-align:left;margin:4px 0 0">Week of '+wsD(plScope)+'. Changes here only apply to that week. Your usual week stays the same.'+(d.custom?" <button class='pl-link' onclick='plClearOne()'>Back to my usual week</button>":'')+'</div>':'')
    +'<div class="pf-sub">'+(onProg?'Put your sessions wherever suits your week. Green is our suggestion, but it\'s your call.':'Set your team training days and when you usually gym, so your week and check-ins line up.')+'</div>';
  if(!onProg){
    h+='<div class="pl-week" style="margin-top:10px">';
    WK_DAYS.forEach(function(n,i){var on=d.team.indexOf(i)>=0,g=d.gymTime[i];
      h+="<div class='pl-row r3'><span class='pl-dn'>"+n+"</span><div class='pl-chips'><button class='pl-tm"+(g?' on':'')+"' onclick=\"plGym("+i+","+(g==='am'?"'pm'":g==='pm'?'null':"'am'")+")\">"+(g?'Gym '+g.toUpperCase():'+ Gym')+"</button></div>"
        +"<button class='pl-tm"+(on?' on':'')+"' onclick='plCycleTeam("+i+")'>"+(on?'Team '+(d.teamTime[i]==='am'?'AM':'PM'):'+ Team')+'</button></div>';});
    h+='</div>';
  }
  if(false){
  h+='<div class="pl-grid"'+(onProg?'':' style="grid-template-columns:34px auto auto"')+'><div></div><div class="pl-hd">Team</div>'+(onProg?'<div class="pl-hd">F&amp;C run</div>':'')+'<div class="pl-hd">Gym</div>';
  WK_DAYS.forEach(function(n,i){var on=d.team.indexOf(i)>=0;
    h+='<div class="pl-dn">'+n+'</div>'
      +'<button class="pl-tog'+(on?' on':'')+'" onclick="plCycleTeam('+i+')">'+(on?'Team '+(d.teamTime[i]==='am'?'AM':'PM'):'—')+'</button>'
      +(onProg?seg(d.fcTime[i]||'',[['am','AM'],['pm','PM'],['','–']],function(v){return "plFc("+i+",'"+v+"'===''?null:'"+v+"')"}).replace('pl-seg','pl-seg c'):'')
      +seg(d.gymTime[i]||'',[['am','AM'],['pm','PM'],['','–']],function(v){return "plGym("+i+",'"+v+"'===''?null:'"+v+"')"}).replace('pl-seg','pl-seg c');
  });
  h+='</div>';
  }
  if(onProg){
    h+=plSel?'<div class="pl-step on"><span class="pl-num">2</span><div>Now tap the day you want <b>'+WK_ITEMS[plSel]+'</b> on</div><button class="pl-x" onclick="plPick(plSel)">Cancel</button></div>'
      :'<div class="pl-step"><span class="pl-num">1</span><div>Tap a session to pick it up, then tap the day to drop it on</div></div>';
    h+='<div class="pl-week'+(plSel?' moving':'')+'">';
    days.forEach(function(items,i){
      var gt=d.gymTime[i],isTeam=d.team.indexOf(i)>=0,chips=[];
      items.forEach(function(k){
        if(k==='team')return;
        var bad=false,warn=!!issBy[k]; // suggestions only, never shown as errors
        var tm=PL_GYM[k]?gt:d.fcTime[i];var lbl=HW_SHORT[k]+(tm?' '+tm.toUpperCase():'');
        chips.push("<button class='pl-chip"+(PL_RUN[k]?' run':' gym')+(plSel===k?' sel':'')+(bad?' bad':warn?' warn':'')+"' onclick=\"event.stopPropagation();plPick('"+k+"')\">"+lbl+"</button>");
        if(plSel===k)chips.push("<span class='pl-inl' onclick='event.stopPropagation()'>"+seg(tm||'am',[['am','AM'],['pm','PM']],function(v){return "plSetTime('"+k+"','"+v+"')"}).replace('pl-seg','pl-seg c')+"<button class='pl-x' onclick=\"plMove('"+k+"',-1)\">Remove</button></span>");
      });
      var target=!!plSel;
      h+="<div class='pl-row r3"+(target?' tgt':'')+(target&&sug[plSel]===i?' sug':'')+"' onclick='plRowTap("+i+")'><span class='pl-dn'>"+WK_DAYS[i]+"</span><div class='pl-chips'>"
        +(chips.length?chips.join(''):(isTeam?'':'<span class="pl-rest">Rest</span>'))
        +(target&&p[plSel]!==i?(sug[plSel]===i?'<span class="pl-drop sug">Suggested · drop here</span>':'<span class="pl-drop">Drop here</span>'):'')+'</div>'
        +"<button class='pl-tm"+(isTeam?' on':'')+"' onclick='event.stopPropagation();plCycleTeam("+i+")'>"+(isTeam?'Team '+(d.teamTime[i]==='am'?'AM':'PM'):'+ Team')+'</button></div>';
    });
    var unplaced=PL_MOVABLE.filter(function(k){return p[k]<0});
    if(unplaced.length)h+='<div class="pl-un">Not in your week (tap to add): '+unplaced.map(function(k){return "<button class='pl-chip"+(PL_RUN[k]?' run':' gym')+(plSel===k?' sel':'')+"' onclick=\"plPick('"+k+"')\">"+HW_SHORT[k]+"</button>"}).join('')+'</div>';
    h+='</div>';
    if(iss.length)h+='<div class="pl-iss"><div style="margin-bottom:4px;color:var(--t2);font-weight:600">Suggestions (optional)</div>'+iss.map(function(x){return '<div class="warn">· '+x.msg+'</div>'}).join('')+'<div style="margin-top:4px;color:var(--t3)">Your week, your call. Save it however it fits your schedule.</div></div>';
    var same=PL_MOVABLE.every(function(k){return p[k]===sug[k]});
    if(!same)h+="<button class='pl-link' style='margin-top:8px' onclick='plReset()'>Use the suggested week</button>";
  }
  h+='<div class="pf-acts"><button class="pf-skip" onclick="closeWeekSheet(true)">Cancel</button><button class="pf-save" onclick="savePlanner()">Save my week</button></div>';
  s.innerHTML=h;
}
function saveWeekOne(){
  var cut=hv2Iso(weekStart(new Date()));weekOne=(weekOne||[]).filter(function(x){return x.ws>=cut});
  return saveKv('week_one',weekOne);
}
async function plClearOne(){
  var ws=plWeekIso(plScope);weekOne=(weekOne||[]).filter(function(x){return x.ws!==ws});
  closeWeekSheet(false);renderHomeV2();var r=await saveWeekOne();
  showSave(r&&r.error?'error':'saved',r&&r.error?'Not saved. Try again':'Back to your usual week ✓');
}
async function savePlanner(){
  var d=plDraft;if(!d)return;
  var days=plBuild(d.team,d.p),gymDays=d.gymTime.filter(Boolean);
  var maj=gymDays.filter(function(x){return x==='pm'}).length>gymDays.length/2?'pm':'am';
  var tpl={v:2,team:d.team.slice(),teamTime:Object.assign({},d.teamTime),gymTime:d.gymTime.slice(),fcTime:d.fcTime.slice(),gym:maj,days:days};
  var r;
  if(plScope!=='every'){
    var ws=plWeekIso(plScope);weekOne=(weekOne||[]).filter(function(x){return x.ws!==ws});weekOne.push({ws:ws,tpl:tpl});
    closeWeekSheet(false);renderHomeV2();r=await saveWeekOne();
    showSave(r&&r.error?'error':'saved',r&&r.error?'Week not saved. Try again':(plScope==='this'?'This week':'Next week')+' saved ✓');return;
  }
  weekTpl=tpl;
  closeWeekSheet(false);renderHomeV2();
  r=await saveKv('week_template',weekTpl);
  showSave(r&&r.error?'error':'saved',r&&r.error?'Week not saved. Try again':'Week saved ✓');
}

// ── Today's jobs ──
function sessOn(iso){return sessions.filter(function(s){return s.date===iso})}
function isFcLabel(l){return /Speed Day|Acceleration Day/.test(l||'')}
function fcSessionFor(k){var p=dbspProgram()[myFcPhase()];return p?p[k==='fcs'?'speed':'accel']:null}
function toggleGymDone(iso,k){var key=iso+':'+k;if(gymDone[key])delete gymDone[key];else gymDone[key]=1;
  var cut=new Date();cut.setDate(cut.getDate()-21);var ci=hv2Iso(cut);Object.keys(gymDone).forEach(function(x){if(x<ci)delete gymDone[x]});
  renderHomeV2();saveGymDone();}
// Ticks save straight away; one retry, then a visible error so a failed save is never silent
function saveGymDone(){
  if(!currentUser||!SUPABASE_READY)return;
  if(typeof showSave==='function')showSave('saving','Saving…');
  var snap=JSON.stringify(gymDone);
  function ok(r){return r&&!r.error}
  return saveKv('gym_done',snap).then(function(r){return ok(r)?r:saveKv('gym_done',JSON.stringify(gymDone))})
    .then(function(r){if(typeof showSave==='function')showSave(ok(r)?'saved':'error',ok(r)?'Saved ✓':'Tick not saved. Check your connection and try again');})
    .catch(function(){if(typeof showSave==='function')showSave('error','Tick not saved. Check your connection and try again');});
}
function fcEditFromHome(iso,k){
  var fat=fcWeekMatch(new Date(iso+'T12:00:00')).done[iso+':'+k];if(!fat)return;
  var re=k==='fcs'?/Speed Day/:/Acceleration Day/,hit=sessOn(fat).filter(function(s){return re.test(s.label||'')}).pop();
  if(hit)editSession(hit.id);
}
// F&C tick on the home page: ticking logs the whole session in one press (same as Log session); unticking offers to delete that log
function fcTickFromHome(iso,k){
  var fat=fcWeekMatch(new Date(iso+'T12:00:00')).done[iso+':'+k];
  if(fat){var re=k==='fcs'?/Speed Day/:/Acceleration Day/;
    var hit=sessOn(fat).filter(function(s){return re.test(s.label||'')}).pop();
    if(hit)removeSession(hit.id);return;}
  var fs=fcSessionFor(k);if(!fs){openFcSession(k);return;}
  var rows=dbspBuildLog(fs).filter(function(r){return !r.mas||r.on}).map(function(r){var o={dk:r.dk,val1:r.val1,txt:fcRowName(r)};if(r.val2!==undefined)o.val2=r.val2;if(r.mas)o.mas=true;return o});
  var ns=makeTraining(fs.label,rows,iso);
  sessions.push(ns);renderAll();renderHomeV2();
  saveSession(ns);
}
function openFcSession(k){dbspPhase=myFcPhase();dbspActiveSession=k==='fcs'?'speed':'accel';switchTab('sc',null);if(typeof renderDBSPBody==='function')renderDBSPBody();
  setTimeout(function(){var el=document.getElementById('dbsp-program-section');if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},150);}
function logFcFromHome(k){fabLogSession();setType('fc');fcPhase=myFcPhase();fcSess=k==='fcs'?'speed':'accel';renderFCForm();}
function logGameFor(iso){fabLogSession();setType('game');var el=document.getElementById('fdate-game');if(el)el.value=iso;}
function logTrainingFor(iso){fabLogSession();setType('training');var el=document.getElementById('fdate-tr');if(el)el.value=iso;var lb=document.getElementById('flabel-tr');if(lb&&!lb.value)lb.value='Team training';}
function openCheckinFromHome(){if(!srPanelOpen)toggleSelfReport();setTimeout(function(){var el=document.getElementById('self-report-panel');if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},50);}
function hv2Svg(path,col){return '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="'+(col||'#fff')+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>'}
function jobRow(j){
  var tick=j.note?'<span class="hj-dot note">'+hv2Svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"></path>','#b45309')+'</span>'
    :j.done?'<span class="hj-dot done">'+hv2Svg('<path d="M5 12l5 5L20 7"></path>')+'</span>':'<span class="hj-dot"></span>';
  if(j.manual)tick='<button class="hj-tickbtn" aria-label="'+(j.done?'Mark not done':'Mark done')+'" onclick="'+j.manual+'">'+tick+'</button>';
  return '<div class="hj-row'+(j.done?' done':'')+(j.note?' note':'')+'">'+tick
    +'<div class="hj-txt"'+(j.tap?' onclick="'+j.tap+'" style="cursor:pointer"':'')+'><div class="hj-t">'+j.t+'</div>'+(j.sub?'<div class="hj-s">'+j.sub+'</div>':'')+'</div>'
    +(j.act&&(!j.done||j.actAlways)?(j.href?'<a class="hj-act" href="'+j.href+'" target="_blank" rel="noopener">'+j.act+'</a>':'<button class="hj-act" onclick="'+j.actFn+'">'+j.act+'</button>'):'')+'</div>';
}
function weekStatus(){
  var now=new Date(),ws=weekStart(now),we=weekEnd(now);
  var wk=sessions.filter(function(s){if(!s.date)return false;var d=new Date(s.date+'T12:00:00');return d>=ws&&d<=we});
  var G=weeklyTarget();
  var pace=(hv2Dow(now)+1)/7,tot={hsr:0,vhsr:0,acc:0};
  wk.forEach(function(s){tot.hsr+=s.hsr||0;tot.vhsr+=s.vhsr||0;tot.acc+=s.acc||0});
  var imp=imputedTeamLoad(ws,now);if(imp.hsr){tot.hsr+=imp.hsr;tot.vhsr+=imp.vhsr;tot.acc+=imp.acc;wk=wk.concat([{}]);}
  var bars=[['hsr','HSR'],['vhsr','VHSR'],['acc','Accels']].map(function(m){var pc=G[m[0]]?tot[m[0]]/G[m[0]]:0;return{k:m[0],l:m[1],pc:pc,gap:Math.max(0,(G[m[0]]||0)-tot[m[0]]),behind:pc<pace*0.8}});
  var out={bars:bars,pace:pace,topup:null};
  if(!wk.length){out.cls='mid';out.t='Nothing logged yet this week';out.s='';return out;}
  var hsrPc=bars[0].pc;
  if(hsrPc>pace*1.25&&hsrPc>0.5){out.cls='hi';out.t='Running load is high';out.s='Ease off. You\'re well ahead for this point in the week.';return out;}
  // biggest gap vs where they should be by today, primary metrics only
  var worst=bars.filter(function(b){return b.behind}).sort(function(a,b){return (a.pc/pace)-(b.pc/pace)})[0];
  if(!worst){out.cls='ok';out.t='On track this week';out.s='';return out;}
  out.cls='mid';out.t={hsr:'Behind on running load',vhsr:'Behind on top speed',acc:'Behind on accels'}[worst.k];out.s='';
  if(!taperWeekFor(now)){var tu=topUpSuggestion(worst.k,worst.gap);if(tu)out.topup='Top-up: '+tu.text;}
  return out;
}
function fcPlanSentence(){
  var today=new Date(),ws=weekStart(today),parts=[],fm0=fcWeekMatch(today);
  for(var i=0;i<7;i++){var d=new Date(ws);d.setDate(ws.getDate()+i);var it=itemsFor(d),iso=hv2Iso(d);
    ['fcs','fca'].forEach(function(k){if(it.indexOf(k)<0)return;
      var name=k==='fcs'?'Speed':'Acceleration',done=!!fm0.done[iso+':'+k];
      var diff=Math.round((d-new Date(hv2Iso(today)+'T00:00:00'))/86400000);
      var when=done?'done':diff===0?'today':diff===1?'tomorrow':diff<0?'not done yet ('+WK_DAYS[i]+')':WK_DAYS_LONG[i];
      parts.push(name+' '+when);});}
  return parts.length?parts.join(', ')+'.':'';
}
function renderHomeV2(){
  var el=document.getElementById('home-v2');if(!el)return;
  if(!newHomeOn()){el.innerHTML='';return;}
  var now=new Date(),iso=hv2Iso(now),dow=hv2Dow(now),items=itemsFor(now),todaySess=sessOn(iso);
  var band=getCurrentBand(),bandLbl={low:'Low week',moderate:'Build week',high:'Peak week',maintenance:'Maintenance week'}[band]||'';
  var tEl=document.getElementById('tourn-date'),tName=(document.getElementById('tourn-name')||{}).value||'Tournament',weeksOut=null;
  if(tEl&&tEl.value){var wo=Math.ceil((new Date(tEl.value)-weekStart(now))/(7*86400000));if(wo>=0)weeksOut=wo;}
  if(band==='low'&&weeksOut!==null&&weeksOut<=1)bandLbl='Taper week';
  if(taperWeekFor(now))bandLbl='Tournament week';
  var wp0=teamPlanFor(now);if(wp0&&wp0.label)bandLbl=wp0.label;
  var ti0=tournInfo();if(ti0){tName=ti0.name;weeksOut=Math.max(0,Math.round((weekStart(new Date(ti0.date+'T12:00:00'))-weekStart(now))/(7*86400000)));}
  var jobs=[];
  // carry-over: last night's team training not logged
  var y=new Date(now);y.setDate(now.getDate()-1);var yIso=hv2Iso(y);
  if(itemsFor(y).indexOf('team')>=0&&!sessOn(yIso).some(function(s){return !isFcLabel(s.label)}))
    jobs.push({t:'Log last night\'s training',sub:'So your week stays accurate',act:'Log',actFn:"logTrainingFor('"+yIso+"')"});
  var ci=ciToday();
  jobs.push({t:'Check in',sub:ci?ciEsc(RECOVERY_PROTOCOLS[ci.feeling].label+(ci.sleep_hrs!=null?' · '+(+ci.sleep_hrs<6?'<6':+ci.sleep_hrs>=9?'9+':+ci.sleep_hrs)+'h sleep':'')+((ci.niggles||[]).length?' · niggle logged':'')):'How are you pulling up?',done:!!ci,tap:'openCheckinFromHome()',act:ci?null:'Go',actFn:'openCheckinFromHome()'});
  var hasFc=items.some(function(k){return k==='fcs'||k==='fca'});
  if(items.indexOf('team')>=0){
    var topThisWeek=sessions.some(function(s){if(!s.date||(s.vhsr||0)<50)return false;var d=new Date(s.date+'T12:00:00');return d>=weekStart(now)&&s.date<=iso});
    if(!topThisWeek)jobs.push({note:true,t:'Top speed: get 3 flys in during the warm-up',sub:'No top speed exposure logged yet this week'});
  }
  // display order: F&C, then gym (morning, or straight after the run), team training, then evening gym
  var gymLate=plGymTime(dow)==='pm'&&!hasFc;
  var ordered=items.filter(function(k){return k==='fcs'||k==='fca'})
    .concat(gymLate?[]:items.filter(function(k){return /^(fbp|lbp|lbs|gd2)$/.test(k)}))
    .concat(items.filter(function(k){return k==='team'}))
    .concat(items.filter(function(k){return k==='tourn'}))
    .concat(gymLate?items.filter(function(k){return /^(fbp|lbp|lbs|gd2)$/.test(k)}):[]);
  ordered.forEach(function(k){
    if(k==='fcs'||k==='fca'){var fat=fcWeekMatch(now).done[iso+':'+k],done=!!fat;
      var taper=!!taperWeekFor(now);
      jobs.push({t:'F&amp;C: '+(k==='fcs'?'Speed Day':'Acceleration Day')+(taper?' (taper)':''),sub:(fat&&fat!==iso?'Done '+WK_DAYS_LONG[hv2Dow(new Date(fat+'T12:00:00'))]+'. Nice work':taper?'2–3 build-ups + 4 box drills. Own short session or at the start of team training':'Phase '+myFcPhase().slice(1))+(items.some(function(x){return x==='fbp'||x==='lbp'||x==='lbs'})?' · do this first':''),done:done,manual:"fcTickFromHome('"+iso+"','"+k+"')",tap:"openFcSession('"+k+"')",act:done?'Edit':'Open',actAlways:done,actFn:done?"fcEditFromHome('"+iso+"','"+k+"')":"openFcSession('"+k+"')"});}
    else if(k==='tourn'){var gl=todaySess.filter(function(s){return s.type==='game'}).length,ti=tournInfo();
      jobs.push({t:'Tournament: '+ciEsc(ti?ti.name:'game day'),sub:gl?gl+' game'+(gl>1?'s':'')+' logged':'Log each game as you go',done:false,act:'Log game',actFn:"logGameFor('"+iso+"')"});}
    else if(k==='team'){var tlog=todaySess.some(function(s){return !isFcLabel(s.label)}),tdone=tlog||!!gymDone[iso+':team'];
      jobs.push({t:plTeamTime(dow)==='am'?'Team training this morning':'Team training tonight',sub:tlog?'Logged':tdone?'Done. Log it to count the load':'Log it when you\'re done',done:tdone,manual:tlog?null:"toggleGymDone('"+iso+"','team')",act:tlog?null:'Log',actAlways:!tlog,actFn:"logTrainingFor('"+iso+"')"});}
    else{var gk=iso+':'+k,gd=!!gymDone[gk];
      jobs.push({t:WK_ITEMS[k]+(gymOptional(k)?' <span class="hj-opt">Optional</span>':''),sub:(k==='gd2'?'Activation only. Protect the legs':hasFc?'After your run':(plGymTime(dow)==='pm'?'Evening':'Morning'))+' · in TeamBuildr',done:gd,manual:"toggleGymDone('"+iso+"','"+k+"')",act:'Open',href:'https://app.teambuildr.com/'});}
  });
  var rp0=recoveryPlan();
  if(rp0&&rp0.iso===iso)jobs.push({t:'Recovery: '+ciEsc(rp0.txt),sub:'Because you checked in '+({fatigued:'fatigued',sore:'sore',both:'fatigued and sore'})[rp0.feeling],done:rp0.done,manual:"toggleGymDone('"+iso+"','rec')"});
  var st=weekStatus(),plan=fcPlanSentence();
  var h='<div class="hv2-head"><div class="hv2-eb">'+WK_DAYS_LONG[dow]+(bandLbl?' · '+bandLbl:'')+'</div><h1 class="hv2-h1">'+(items.length?'Today\'s jobs':'Rest day')+'</h1>'
    +(!items.length?'<div class="hv2-sub">Do nothing and recover. That\'s the job.</div>':'')+'</div>'
    +'<div class="hv2-card">'+jobs.map(jobRow).join('<div class="hj-sep"></div>')+'</div>'
    +'<div class="hv2-links"><button class="sr-change-btn" onclick="openWeekSheet(\''+iso+'\')">Change today</button><button class="sr-change-btn" onclick="openWeekSheet()">Edit my week</button></div>'
    +(currentUser&&(onProgram||currentUser.id===COACH_UID)?'<a class="hv2-guide" href="https://dbsportperformance.com/onboarding.html" target="_blank" rel="noopener">How your program works &#8599;</a>':'')
    +renderWeekGlance()
    +'<div class="hv2-status"><span class="hv2-sdot '+st.cls+'"></span><div style="flex:1;min-width:0"><div class="hv2-st">'+st.t+'</div>'
      +'<div class="hv2-bars">'+st.bars.map(function(b){return '<div class="hv2-bar"><span>'+b.l+'</span><div class="hv2-track"><i class="'+(b.pc>zoneCut().hi?'hi':b.behind?'lo':'')+'" style="width:'+Math.min(100,b.pc*100).toFixed(0)+'%"></i><s style="left:'+(st.pace*100).toFixed(0)+'%"></s></div></div>'}).join('')+'</div>'
      +(st.topup?'<div class="hv2-topup">'+ciEsc(st.topup)+'</div>':'')
      +'<div class="hv2-ss">'+[st.s,plan,(weeksOut!==null?(weeksOut===0?ciEsc(tName)+' this week. Stay sharp, stay fresh.':ciEsc(tName)+' in '+weeksOut+' week'+(weeksOut===1?'':'s')+'.'):'')].filter(Boolean).join(' ')+'</div>'
      +'<div class="hv2-sacts"><button class="hv2-rx" onclick="homePrescription()">Get Prescription</button><button class="hv2-load" onclick="switchTab(\'load\',null)">See load →</button></div></div></div>'
    +'<button class="hv2-log" onclick="fabLogSession()">'+hv2Svg('<path d="M12 5v14M5 12h14"></path>')+' Log session</button>'
    +'<div style="text-align:center;margin-top:6px;font-size:10px;color:var(--t4);font-family:var(--mono)">Version '+FT_BUILD+'</div>';
  el.innerHTML=h;
}
// Week at a glance: planned items (template/overrides) vs what's been logged
// Match logged F&C sessions to planned F&C slots across the whole week (shuffle forward: done on another day still counts)
function fcWeekMatch(anyDate){
  var ws=weekStart(anyDate),slots=[],logs=[],res={},used={};
  for(var i=0;i<7;i++){var d=new Date(ws);d.setDate(ws.getDate()+i);var iso=hv2Iso(d);
    itemsFor(d).forEach(function(k){if(k==='fcs'||k==='fca')slots.push({k:k,iso:iso})});
    sessOn(iso).forEach(function(s,j){var k=/Speed Day/.test(s.label||'')?'fcs':/Acceleration Day/.test(s.label||'')?'fca':null;if(k)logs.push({k:k,iso:iso,id:iso+'#'+j+'#'+(s.id||'')})});}
  // same-day matches first, then nearest other day in the week
  slots.forEach(function(sl){var m=logs.find(function(l){return !used[l.id]&&l.k===sl.k&&l.iso===sl.iso});if(m){used[m.id]=1;res[sl.iso+':'+sl.k]=m.iso;}});
  slots.forEach(function(sl){if(res[sl.iso+':'+sl.k])return;var m=logs.find(function(l){return !used[l.id]&&l.k===sl.k});if(m){used[m.id]=1;res[sl.iso+':'+sl.k]=m.iso;}});
  return{done:res,used:used,logs:logs};
}
function itemDone(k,iso){
  if(k==='fcs'||k==='fca')return !!fcWeekMatch(new Date(iso+'T12:00:00')).done[iso+':'+k];
  var ss=sessOn(iso);
  if(k==='team')return ss.some(function(s){return !isFcLabel(s.label)})||!!gymDone[iso+':team'];
  if(k==='tourn')return ss.some(function(s){return s.type==='game'});
  return !!gymDone[iso+':'+k];
}
var HW_SHORT={fcs:'F&C Speed',fca:'F&C Accel',fbp:'FB Power',lbp:'LB Power',lbs:'LB Strength',gd2:'GD-2 Power Up',team:'Team',tourn:'Tournament'};
// Recovery from the check-in: today's (or yesterday's if not checked in yet) feeling sets the protocol;
// it lands on the next rest day this week (today counts), else today. Rest days stay passive: cold/contrast/sleep, no flush runs.
var REC_PICK={fatigued:'5–10 min cold exposure',sore:'8–12 min cold exposure',both:'Contrast: 2 min hot → 2 min cold ×4'};
function recoveryPlan(){
  var now=new Date(),t=ciToday(),y=new Date(now);y.setDate(now.getDate()-1);
  var ci=t||checkins[hv2Iso(y)]||null;
  if(!ci||!REC_PICK[ci.feeling])return null;
  var ws=weekStart(now),todayIso=hv2Iso(now),slot=todayIso;
  for(var i=0;i<7;i++){var d=new Date(ws);d.setDate(ws.getDate()+i);var iso=hv2Iso(d);
    if(iso<todayIso)continue;if(!itemsFor(d).length){slot=iso;break;}}
  return{iso:slot,feeling:ci.feeling,txt:REC_PICK[ci.feeling],done:!!gymDone[slot+':rec']};
}
function hwGymTap(iso,k,ev){if(ev)ev.stopPropagation();toggleGymDone(iso,k);}
function renderWeekGlance(){
  var now=new Date(),ws=weekStart(now),todayIso=hv2Iso(now),planned=0,done=0,fm=fcWeekMatch(now),rp=recoveryPlan(),h='<div class="hw-week">';
  for(var i=0;i<7;i++){
    var d=new Date(ws);d.setDate(ws.getDate()+i);var iso=hv2Iso(d),items=itemsFor(d),past=iso<todayIso,isToday=iso===todayIso,future=iso>todayIso;
    var pills=items.map(function(k){
      var ok,note='';
      if(k==='fcs'||k==='fca'){var at=fm.done[iso+':'+k];ok=!!at;if(at&&at!==iso)note=' ('+WK_DAYS[hv2Dow(new Date(at+'T12:00:00'))]+')';}
      else ok=itemDone(k,iso);
      var opt=gymOptional(k);
      if(!opt||ok)planned++;if(ok)done++; // optional gym only counts once it's done
      var cls=ok?'done':'todo',lbl=(ok?'✓ ':'○ ')+HW_SHORT[k]+(opt?' (optional)':'')+note;
      if(opt&&!ok)cls+=' opt';
      if((/^(fbp|lbp|lbs|gd2)$/.test(k)||(k==='team'&&!sessOn(iso).some(function(s){return !isFcLabel(s.label)})))&&!future)return '<button class="hw-pill '+cls+'" onclick="hwGymTap(\''+iso+'\',\''+k+'\',event)" aria-label="'+(ok?'Untick ':'Tick ')+WK_ITEMS[k]+'">'+lbl+'</button>';
      return '<span class="hw-pill '+cls+'">'+lbl+'</span>';
    });
    // logged sessions that weren't in the plan (games, extra sessions); F&C already counted elsewhere in the week is not extra
    var teamPlanned=items.indexOf('team')>=0||items.indexOf('tourn')>=0;
    var extras=sessOn(iso).filter(function(s,j){
      if(isFcLabel(s.label)){var lid=iso+'#'+j+'#'+(s.id||'');return !fm.used[lid];}
      return !teamPlanned;});
    var games=extras.filter(function(s){return s.type==='game'});
    if(games.length)pills.push('<span class="hw-pill extra">'+(games.length>1?games.length+' games':'Game')+'</span>');
    extras.filter(function(s){return s.type!=='game'}).forEach(function(s){pills.push('<span class="hw-pill extra">'+ciEsc((s.label||'Session').replace(/^Phase \d — /,'F&C '))+'</span>')});
    if(!pills.length)pills.push('<span class="hw-pill rest">Rest</span>');
    if(rp&&rp.iso===iso)pills.push(iso<=todayIso?'<button class="hw-pill rec'+(rp.done?' done':'')+'" onclick="hwGymTap(\''+iso+'\',\'rec\',event)">'+(rp.done?'✓ ':'○ ')+ciEsc(rp.txt)+'</button>':'<span class="hw-pill rec">○ '+ciEsc(rp.txt)+'</span>');
    var dayCell='<div class="hw-day"><div class="hw-dn">'+WK_DAYS[i]+'</div><div class="hw-dd">'+d.getDate()+'</div></div>';
    if(!past)dayCell='<button class="hw-daybtn" onclick="openWeekSheet(\''+iso+'\')" aria-label="Change '+WK_DAYS_LONG[i]+'">'+dayCell+'</button>';
    h+='<div class="hw-row'+(isToday?' today':'')+(past?' past':'')+'">'+dayCell+'<div class="hw-pills">'+pills.join('')+'</div></div>';
  }
  h+='</div><div class="ci-msg" style="text-align:left;margin-top:6px">Tap a gym, team or recovery session to tick it off. Tap a day to change it.</div>';
  return '<div class="hw-head"><span class="hw-t">This week</span><span class="hw-c">'+done+' of '+planned+' done'+(plannerV2On()?' · <button class="pl-link" onclick="openPlanner('+(weekOneFor(now)?"'this'":'')+')">'+(weekOneFor(now)?'Custom week':'Plan')+'</button>':'')+'</span></div>'+h;
}
function setHomeMode(m){try{localStorage.setItem('ft-home',m)}catch(e){}applyHomeMode();if(m==='new')maybePromptWeek();}
var _classicOrder=null;
function applyHomeMode(){
  var p=document.getElementById('panel-dashboard'),L=document.getElementById('panel-load');if(!p)return;
  var on=newHomeOn();
  if(!_classicOrder)_classicOrder=Array.prototype.slice.call(p.children);
  if(on&&L){
    // classic dashboard (GPS metrics, targets, calendar) moves to Train > Load
    _classicOrder.forEach(function(n){if(n.id!=='home-v2'&&n.id!=='self-report-panel')L.appendChild(n)});
    HUBS.train=[{p:'sessions',l:'Log'},{p:'load',l:'Load'},{p:'sc',l:'S&amp;C'},{p:'drills',l:'Drills'}];
  }else{
    _classicOrder.forEach(function(n){p.appendChild(n)});
    HUBS.train=[{p:'sessions',l:'Log'},{p:'sc',l:'S&amp;C'},{p:'drills',l:'Drills'}];
    if(L&&L.classList.contains('on'))switchTab('dashboard',null);
  }
  p.classList.toggle('v2-on',on);
  var cur=document.querySelector('.panel.on');if(cur){var nm=cur.id.replace('panel-','');renderSubnav(hubOf(nm),nm);}
  renderHomeV2();
}
function homePrescription(){switchTab('load',null);setTimeout(function(){if(typeof getAIPrescription==='function')getAIPrescription();var el=document.getElementById('ai-prescription-output');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});},100);}

