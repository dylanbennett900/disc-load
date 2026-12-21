// ── AGGREGATES ──
function totals(){return weekTotals();}
function weekStart(d){var dt=new Date(d),day=(dt.getDay()+6)%7;dt.setDate(dt.getDate()-day);dt.setHours(0,0,0,0);return dt;}
function weekEnd(d){var dt=weekStart(d);dt.setDate(dt.getDate()+6);dt.setHours(23,59,59,999);return dt;}
function isoWeek(d){var dt=new Date(d);dt.setHours(0,0,0,0);dt.setDate(dt.getDate()+3-(dt.getDay()+6)%7);var w1=new Date(dt.getFullYear(),0,4);return 1+Math.round(((dt-w1)/86400000-3+(w1.getDay()+6)%7)/7);}
function isoYear(d){var dt=new Date(d);dt.setHours(0,0,0,0);dt.setDate(dt.getDate()+3-(dt.getDay()+6)%7);return dt.getFullYear();}

var selectedWeek=null;
var calSelectedDay=-1; // -1 = auto (today or first with content)
function currentWeekRange(){return{start:weekStart(new Date()),end:weekEnd(new Date())};}
function getSelectedRange(){return selectedWeek||currentWeekRange();}
function isCurrentWeekSelected(){
  if(!selectedWeek)return true;
  return selectedWeek.start.getTime()===weekStart(new Date()).getTime();
}
function sessionInWeek(s,range){
  if(!s.date)return isCurrentWeekSelected();
  var d=new Date(s.date);return d>=range.start&&d<=range.end;
}
function weekTotals(){
  var range=getSelectedRange();
  return sessions.filter(function(s){return sessionInWeek(s,range);})
    .reduce(function(a,s){
      return{dist:a.dist+s.dist,hsr:a.hsr+s.hsr,vhsr:a.vhsr+s.vhsr,
        acc:a.acc+s.acc,hacc:a.hacc+s.hacc,dec:a.dec+s.dec,
        hdec:a.hdec+s.hdec,acl:a.acl+s.acl,dur:a.dur+s.dur};
    },_addLoad({dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,acl:0,dur:0},imputedTeamLoad(range.start,range.end)));
}
function weekSessions(){
  var range=getSelectedRange();
  return sessions.filter(function(s){return sessionInWeek(s,range);});
}
function selectWeek(startTs,endTs,band,wn){
  selectedWeek={start:new Date(startTs),end:new Date(endTs),band:band,wn:wn};calSelectedDay=-1;renderDashboard();
}
function getCurrentBand(){
  if(selectedWeek&&selectedWeek.band)return selectedWeek.band;
  var tb0=teamBandFor(new Date());if(tb0)return tb0;
  var el=document.getElementById("tourn-date");
  if(!el||!el.value){
    // No tournament — rolling maintenance cycle
    var maintCycle=['moderate','high','high','low'];
    return maintCycle[isoWeek(new Date())%4];
  }
  var tourn=new Date(el.value),ws=weekStart(new Date());
  var wo=Math.ceil((tourn-ws)/(7*24*60*60*1000));
  return bandForWeeksOut(wo);
}
function getWeeksOut(){
  var el=document.getElementById("tourn-date");
  if(!el||!el.value)return 4;
  var tourn=new Date(el.value),ws=weekStart(new Date());
  return Math.max(0,Math.ceil((tourn-ws)/(7*24*60*60*1000)));
}
function weeklyTarget(){return targetFor(getCurrentBand());}

// ── TEAM PROGRAM TARGETS (Dec 2026) ──
// Team players (Sunder / Rogue) are scored against their own team's full week in Frisbee Track units, not the GPS
// targets: 100% = team-night medians (from the DBSP Hub, team_settings.load_ref) + the F&C speed and accel days
// + any conditioning prescribed outside team training. Scaled by the week's band. The coach sets each week's band
// in the Hub (team_settings.week_bands); weeks he hasn't set follow the auto plan.
var teamWeekBands={},teamLoadRef=null,teamWeekPlans={};
// Coach-set week plans (Dec 2026, e.g. the Christmas break): {monday_iso:{label, nights:['2'], fc:['speed','accel'],
// cond:false, factor:1}}. nights = team nights on that week (1=Mon..7=Sun), fc = F&C days, cond = conditioning outside
// training (Rogue MAS), factor = target scale instead of the band. Team training on nights not listed is hidden.
function teamPlanFor(d){if(!isTeamPlayer())return null;var p=teamWeekPlans[hv2Iso(weekStart(d||new Date()))];return p&&typeof p==='object'?p:null;}
var BAND_FACTOR={low:0.70,moderate:0.85,high:1.00,maintenance:0.85};
var TM=['dist','hsr','vhsr','acc','hacc','dec','hdec','acl'];
function isTeamPlayer(){var k=typeof dbspTeamKey==='function'?dbspTeamKey():null;return !!(k&&k!=='dbsp');}
function teamBandFor(d){if(!isTeamPlayer())return null;var b=teamWeekBands[hv2Iso(weekStart(d))];return BAND_FACTOR[b]?b:null;}
function normOn(){return isTeamPlayer()&&!!(teamLoadRef&&teamLoadRef.nights&&Object.keys(teamLoadRef.nights).length);}
function _addLoad(a,b){TM.forEach(function(k){a[k]=(a[k]||0)+(+b[k]||0)});return a;}
function _rowsLoad(rows){var t={};rows.forEach(function(r){_addLoad(t,drillLoad(r.dk,r.val1,r.val2))});return t;}
function teamExpectedWeek(d){
  if(!normOn())return null;
  var e={},R=teamLoadRef,ph=dbspProgram()[myFcPhase()]||dbspProgram().p1,P=teamPlanFor(d);
  Object.keys(R.nights).forEach(function(k){if(!P||!P.nights||P.nights.indexOf(k)>=0)_addLoad(e,R.nights[k])});
  var outside=null;
  ['speed','accel'].forEach(function(t){
    if(P&&P.fc&&P.fc.indexOf(t)<0)return;
    var rows=ph&&ph[t]?dbspBuildLog(ph[t]):[];
    // F&C: team median of logged sessions once 3+ exist, else the prescribed session
    _addLoad(e,(R.fc&&R.fc[t])?R.fc[t]:_rowsLoad(rows.filter(function(r){return r.on!==false})));
    var o=rows.filter(function(r){return r.on===false});if(o.length&&!outside)outside=_rowsLoad(o);
  });
  // conditioning prescribed outside team training (Rogue MAS, 1x a week) counts once
  if(outside&&!(P&&P.cond===false))_addLoad(e,outside);
  return e;
}
function targetFor(band,d){
  d=d||getSelectedRange().start;
  var e=teamExpectedWeek(d);
  if(!e)return WT[ctx][band]||WT[ctx]['moderate'];
  var P=teamPlanFor(d),f=P&&P.factor?+P.factor:(BAND_FACTOR[band]||0.85),t={};TM.forEach(function(k){t[k]=Math.round((e[k]||0)*f)});return t;
}
// Ticked team training with no log counts as the team median for that night
function imputedTeamLoad(ws,we){
  var t={};if(!normOn())return t;
  for(var d=new Date(ws);d<=we;d.setDate(d.getDate()+1)){
    var iso=hv2Iso(d);if(!gymDone[iso+':team'])continue;
    if(sessOn(iso).some(function(s){return s.type==='training'&&!isFcLabel(s.label)&&!/^(RTR|rehab)/i.test(s.label||'')}))continue;
    var n=teamLoadRef.nights[String(hv2Dow(d)+1)];
    if(!n){var ks=Object.keys(teamLoadRef.nights),avg={};ks.forEach(function(k){_addLoad(avg,teamLoadRef.nights[k])});TM.forEach(function(k){avg[k]=(avg[k]||0)/ks.length});n=avg;}
    _addLoad(t,n);
  }
  return t;
}

// ── STATUS ──
function zoneCut(){return normOn()?{vh:1.35,hi:1.15,ok:0.80,mod:0.60}:{vh:1.50,hi:1.15,ok:0.85,mod:0.50};}
function status(r){
  var Z=zoneCut(),N=normOn();
  if(r>=Z.vh)return{label:N?"Well Above":"Very High", color:"var(--s-overload)",icon:"!"};
  if(r>=Z.hi)return{label:N?"Above Plan":"High Load", color:"var(--s-high)",   icon:"↑"};
  if(r>=Z.ok)return{label:N?"On Plan":"Optimal",   color:"var(--optimal)",  icon:"✓"};
  if(r>=Z.mod)return{label:N?"Light":"Moderate",  color:"var(--s-moderate)",icon:"~"};
  if(N)return{label:"Under",color:"var(--s-low)",icon:"↓"};
  return            {label:"Low",      color:"var(--s-low)",     icon:"↓"};
}

// ── TOP-UP SUGGESTIONS ──
function topUpSuggestion(metricKey, gap){
  if(gap<=0) return null;
  if(metricKey==='hsr'){
    var r1=Math.min(Math.ceil(gap/55.6),16);var r2=Math.min(Math.ceil(gap/77.1),8);
    r1=Math.max(r1,4);r2=Math.max(r2,2);
    return{text:'MAS 15on15off ×'+r1+' reps  or  100m OTM ×'+r2+' reps'};
  }
  if(metricKey==='vhsr'){
    var r=Math.min(Math.ceil(gap/40.6),3);r=Math.max(r,2);
    return{text:'Speed Build Ups ×'+r+' reps'};
  }
  if(metricKey==='dist') return null;
  if(metricKey==='acc'){
    var r=Math.min(Math.ceil(gap/5),4);r=Math.max(r,2);
    return{text:'Box Drill ×'+r+' reps  or  D Strafe Mungo ×'+r+' reps'};
  }
  if(metricKey==='hacc'){return{text:'Focus on intent — sprint off the mark in drills, no specific top-up needed.',isNote:true};}
  if(metricKey==='dec'||metricKey==='hdec'){
    var r=Math.min(Math.ceil(gap/5),4);r=Math.max(r,2);
    return{text:'D Strafe Mungo ×'+r+' reps'};
  }
  if(metricKey==='acl'){
    var m3=Math.min(Math.ceil(gap/17.4),20);var m4=Math.min(Math.ceil(gap/22.5),15);
    m3=Math.max(m3,5);m4=Math.max(m4,5);
    return{text:'3v3 Mini '+m3+'min  or  4v4 Mini '+m4+'min'};
  }
  return null;
}

// ── ARC GAUGE ──
function arc(pct,col){
  var r=32,cx=40,cy=42,sw=6;
  var circ=2*Math.PI*r,tot=.75*circ,fill=Math.min(pct,1)*tot;
  return "<svg width='80' height='62' viewBox='0 0 80 80' style='overflow:visible'>"
    +"<circle cx='"+cx+"' cy='"+cy+"' r='"+r+"' fill='none' stroke='#e2e8f0' stroke-width='"+sw+"' stroke-dasharray='"+tot.toFixed(1)+" "+circ.toFixed(1)+"' stroke-linecap='round' transform='rotate(135,"+cx+","+cy+")'></circle>"
    +"<circle cx='"+cx+"' cy='"+cy+"' r='"+r+"' fill='none' stroke='"+col+"' stroke-width='"+sw+"' stroke-dasharray='"+fill.toFixed(1)+" "+circ.toFixed(1)+"' stroke-linecap='round' transform='rotate(135,"+cx+","+cy+")'></circle>"
    +"<text x='"+cx+"' y='"+(cy+1)+"' text-anchor='middle' dominant-baseline='middle' fill='#0f172a' font-family=\"'JetBrains Mono','Courier New',monospace\" font-size='10' font-weight='700'>"+Math.round(pct*100)+"%</text></svg>";
}

// ── WEEK STRIP ──
function renderWeekStrip(){
  var el=document.getElementById("week-strip");
  var dateEl=document.getElementById("tourn-date");
  var BC={high:"#059669",moderate:"#d97706",low:"#64748b"};
  var fmt=function(d){return d.toLocaleDateString("en-AU",{day:"numeric",month:"short"});};
  var now=new Date(),curWs=weekStart(now);

  if(!dateEl||!dateEl.value){
    var wn="W"+isoWeek(curWs)+" '"+String(isoYear(curWs)).slice(2);
    var wkE=weekEnd(now);
    // Rolling maintenance: 3+1 cycle (Mod/High/High/Low), anchored by ISO week mod 4
    var maintCycle=['moderate','high','high','low'];
    var cyclePos=isoWeek(curWs)%4;
    var maintBands=[];
    for(var mi=0;mi<4;mi++){
      var pos=(cyclePos+mi)%4;
      maintBands.push(maintCycle[pos]);
    }
    var BC2={high:"#059669",moderate:"#d97706",low:"#64748b",maintenance:"#0284c7"};
    var html2="<div class='ws-row'>";
    for(var mi=0;mi<4;mi++){
      var mb=maintBands[mi];
      var mwS=new Date(curWs);mwS.setDate(curWs.getDate()+mi*7);
      var mwE=new Date(mwS);mwE.setDate(mwS.getDate()+6);mwE.setHours(23,59,59,999);
      var mIsCurrent=(mi===0);
      var mwn="W"+isoWeek(mwS)+" '"+String(isoYear(mwS)).slice(2);
      var mbc=BC2[mb];
      mb=teamBandFor(mwS)||mb;mbc=BC2[mb];
      var mtgt=targetFor(mb==='moderate'||mb==='high'||mb==='low'?mb:'maintenance',mwS);
      var mTot={dist:0,hsr:0,vhsr:0,acc:0,acl:0};
      sessions.forEach(function(s){
        if(!s.date)return;
        var d=new Date(s.date);
        if(d>=mwS&&d<=mwE){mTot.dist+=s.dist;mTot.hsr+=s.hsr;mTot.vhsr+=s.vhsr;mTot.acc+=s.acc;mTot.acl+=s.acl;}
      });
      var isSelected2=selectedWeek?selectedWeek.start.getTime()===weekStart(mwS).getTime():mIsCurrent;
      var onclickArgs=weekStart(mwS).getTime()+","+mwE.getTime()+",'"+mb+"','"+mwn+"'";
      html2+="<div class='wk"+(mIsCurrent?" now":"")+"' "
        +"style='"+(isSelected2?"border-color:"+mbc+";border-width:2px;box-shadow:0 0 0 3px "+mbc+"22":"")+"' "
        +"onclick='selectWeek("+onclickArgs+")'>"
        +(mIsCurrent?"<div class='wk-now-tag' style='background:"+mbc+";color:#fff'>NOW</div>":"")
        +"<div class='wk-head'><div class='wk-iso' style='color:"+mbc+"'>"+mwn+"</div>"
        +"<div class='wk-dates'>"+fmt(mwS)+" – "+fmt(mwE)+"</div></div>"
        +"<div class='wk-band' style='background:"+mbc+"18;color:"+mbc+"'>"+mb+"</div>"
        +buildBars(mTot,mtgt,mbc,true)+"</div>";
    }
    html2+="<div class='wk-tourn' style='border-color:rgba(2,132,199,0.25);background:linear-gradient(135deg,rgba(2,132,199,0.06),rgba(2,132,199,0.02))'>"
      +"<svg width='20' height='20' viewBox='0 0 20 20' fill='none'><circle cx='10' cy='10' r='8' stroke='#0284c7' stroke-width='1.5'/><path d='M6 10h8M10 6v8' stroke='#0284c7' stroke-width='1.5' stroke-linecap='round'/></svg>"
      +"<div style='font-size:8px;font-weight:800;color:#0284c7;margin-top:4px;line-height:1.3;text-align:center'>No tournament<br>set</div>"
      +"<div style='font-size:7px;color:var(--t3);margin-top:2px;text-align:center'>Roadmap tab</div>"
      +"</div></div>";
    el.innerHTML=html2;renderWeekCalendar();return;
  }

  var tourn=new Date(dateEl.value);
  var wo=Math.ceil((tourn-curWs)/(7*24*60*60*1000));
  var tournName=document.getElementById("tourn-name").value||"Tournament";
  var totalWeeks=Math.max(4,wo);
  var pattern=periodisationFor(totalWeeks);
  var html="<div class='ws-row'>";

  for(var i=0;i<pattern.length;i++){
    var band=pattern[i],bc=BC[band];
    var weeksFromNow=pattern.length-1-i;
    var wkS=new Date(tourn);wkS.setDate(tourn.getDate()-((weeksFromNow+1)*7));
    var wkE2=new Date(wkS);wkE2.setDate(wkS.getDate()+6);wkE2.setHours(23,59,59,999);
    var isCurrent=(weeksFromNow===wo-1);
    var isSelected2=selectedWeek
      ?selectedWeek.start.getTime()===weekStart(wkS).getTime()
      :isCurrent;
    var wn2="W"+isoWeek(wkS)+" '"+String(isoYear(wkS)).slice(2);
    band=teamBandFor(wkS)||band;bc=BC[band];
    var tgt2=targetFor(band,wkS);
    var wkTot={dist:0,hsr:0,vhsr:0,acc:0,acl:0};
    sessions.forEach(function(s){
      var inWk=false;
      if(!s.date)inWk=isCurrent;
      else{var d=new Date(s.date);inWk=d>=wkS&&d<=wkE2;}
      if(inWk){wkTot.dist+=s.dist;wkTot.hsr+=s.hsr;wkTot.vhsr+=s.vhsr;wkTot.acc+=s.acc;wkTot.acl+=s.acl;}
    });
    var onclickArgs=weekStart(wkS).getTime()+","+wkE2.getTime()+",'"+band+"','"+wn2+"'";
    var isPast=(weeksFromNow>=wo);
    var woLabel=weeksFromNow+1;
    var dispLabel=isPast?wn2:(woLabel===1?"1 wk to "+tournName:woLabel+" wks to "+tournName);
    html+="<div class='wk"+(isCurrent?" now":"")+(isPast?" past":"")+"' "
      +"style='"+(isPast?"opacity:0.6;":"")+(isSelected2?"border-color:"+bc+";border-width:2px;box-shadow:0 0 0 3px "+bc+"22":"")+"' "
      +"onclick='selectWeek("+onclickArgs+")'>"
      +(isCurrent?"<div class='wk-now-tag' style='background:"+bc+";color:#fff'>NOW</div>":"")
      +(isPast&&!isCurrent?"<div class='wk-past-tag'>DONE</div>":"")
      +"<div class='wk-head'><div class='wk-iso' style='color:"+bc+"'>"+dispLabel+"</div>"
      +(isPast?"":"<div class='wk-tourn-name'>"+fmt(wkS)+" – "+fmt(wkE2)+"</div>")
      +"</div>"
      +"<div class='wk-band' style='background:"+bc+"18;color:"+bc+"'>"+band+"</div>"
      +"<div class='wk-desc'>"+phaseDesc(band,pattern.length-i)+"</div>"
      +buildBars(wkTot,tgt2,bc,true)+"</div>";
  }

  html+="<div class='wk-tourn'>"
    +"<svg width='22' height='22' viewBox='0 0 22 22' fill='none'><circle cx='11' cy='11' r='9' stroke='#a16207' stroke-width='1.5'/><path d='M7.5 11l2.5 2.5L15 8' stroke='#a16207' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/></svg>"
    +"<div style='font-size:9px;font-weight:800;color:#a16207;margin-top:3px;line-height:1.3'>"+tournName+"</div>"
    +"<div style='font-size:8px;color:var(--t3)'>"+fmt(tourn)+"</div>"
    +(wo>0?"<div style='font-size:8px;color:var(--t3)'>"+wo+"w away</div>":"<div style='font-size:8px;color:var(--green)'>This week</div>")
    +"</div></div>";
  el.innerHTML=html;renderWeekCalendar();
}

function buildBars(T,tgt,bc,showPct){
  var barMetrics=[
    {k:"hsr",lbl:"HSR",col:"#059669"},
    {k:"vhsr",lbl:"VHSR",col:"#b45309"},
    {k:"acc",lbl:"Acc",col:"#7c3aed"}
  ];
  var h="<div class='wk-bars'>";
  barMetrics.forEach(function(m){
    var pct=Math.min((T[m.k]||0)/Math.max(tgt[m.k],1),1);
    var pctDisp=Math.round(pct*100);
    h+="<div class='wk-bar-row'>"
      +"<div class='wk-bar-lbl'>"+m.lbl+"</div>"
      +"<div class='wk-bar-track'><div class='wk-bar-fill' style='width:"+(pct*100)+"%;background:"+m.col+"'></div></div>"
      +((T[m.k]||0)>0
        ?"<div class='wk-bar-pct' style='color:"+m.col+"'>"+pctDisp+"%</div>"
        :"<div class='wk-bar-pct' style='color:var(--t4)'>"+Math.round(tgt[m.k]>=1000?tgt[m.k]/1000:tgt[m.k])+(tgt[m.k]>=1000?"k":"")+"</div>")
      +"</div>";
  });
  return h+"</div>";
}

