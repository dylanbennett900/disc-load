// ── SESSIONS RENDER ──
function renderSessions(){
  var el=document.getElementById("slist");
  if(!sessions.length){el.innerHTML="<div class='empty'>No sessions yet.</div>";return;}
  // Sort: dated sessions most-recent first, undated at bottom
  var sorted=sessions.slice().sort(function(a,b){
    if(!a.date&&!b.date)return 0;
    if(!a.date)return 1;
    if(!b.date)return -1;
    return new Date(b.date)-new Date(a.date);
  });
  var lastWeekKey="";
  var parts=sorted.map(function(s){
    var ig=s.type==="game";
    var b=ig&&BM[s.lvl]?BM[s.lvl]:null;
    var badge=b?"<span class='sbadge' style='color:"+b.color+";background:"+b.color+"18'>"+b.label+"</span>":"";
    var dateBadge=s.date?"<span class='sbadge' style='color:var(--t3);background:var(--sf3)'>"+s.date+"</span>":"";
    // Week separator
    var sep="";
    if(s.date){
      var sd=new Date(s.date);
      var wk="W"+isoWeek(sd)+" '"+String(isoYear(sd)).slice(2);
      if(wk!==lastWeekKey){sep="<div class='slist-week-sep'>"+wk+"</div>";lastWeekKey=wk;}
    } else if(lastWeekKey!=="undated"){
      sep="<div class='slist-week-sep'>Undated</div>";lastWeekKey="undated";
    }
    var pills="";
    if(!ig&&s.drills){
      pills="<div style='display:flex;flex-wrap:wrap;gap:3px;margin-top:5px'>"
        +s.drills.map(function(d){
          var t=getDrillType(d.dk);
          var allDrills=Object.assign({},DRILLS,COND_DRILLS,MAS_DRILLS);
          var lbl=allDrills[d.dk]?allDrills[d.dk].label:d.dk;
          var amt="";
          if(t==='points')amt="<b style='color:var(--t)'>"+d.val1+" pts</b>";
          else if(t==='reps'||t==='reps_fixed')amt="<b style='color:var(--t)'>"+d.val1+" reps</b>";
          else if(t==='mas')amt="<b style='color:var(--t)'>"+d.val1+"×"+d.val2+"m</b>";
          else amt="<b style='color:var(--t)'>"+d.val1+"min</b>";
          return"<span class='pill'>"+lbl+" "+amt+"</span>";
        }).join("")+"</div>";
    }
    return sep+"<div class='si'>"
      +"<div class='sico'>"+(ig?"🏆":"🏃")+"</div>"
      +"<div class='sbody'>"
      +"<div class='sname'>"+(s.label||(ig?"Game":"Training"))+badge+dateBadge+"</div>"
      +pills
      +"<div class='sstats'>"
      +"<div class='ss'>Dist <b style='color:var(--cyan)'>"+s.dist+"m</b></div>"
      +"<div class='ss'>HSR <b style='color:var(--green)'>"+s.hsr+"m</b></div>"
      +"<div class='ss'>VHSR <b style='color:var(--amber)'>"+s.vhsr+"m</b></div>"
      +(ig?"<div class='ss'>Pts <b style='color:var(--gold)'>"+s.pts+"</b></div>":"<div class='ss'>Dur <b style='color:var(--amber)'>"+Math.round(s.dur)+"min</b></div>")
      +"<div class='ss'>Acc <b style='color:var(--purple)'>"+s.acc+"</b></div>"
      +"<div class='ss'>AL <b style='color:var(--red)'>"+s.acl+"</b></div>"
      +"</div></div>"
      +"<div style='display:flex;flex-direction:column;gap:5px;flex-shrink:0'>"
      +"<button class='btnedit' onclick='editSession("+s.id+")'>Edit</button>"
      +"<button class='btnx' onclick='removeSession("+s.id+")'>×</button>"
      +"</div></div>";
  });
  el.innerHTML=parts.join("");
}

// ── ROADMAP ──
function renderRoadmap(){
  var dateEl=document.getElementById("tourn-date"),el=document.getElementById("roadmap-content");
  if(!dateEl||!dateEl.value){
    el.innerHTML='<div style="text-align:center;padding:32px 16px;color:var(--t3)">'
      +'<div style="font-size:32px;margin-bottom:12px">📅</div>'
      +'<div style="font-size:14px;font-weight:800;color:var(--t2);font-family:var(--display);letter-spacing:.3px;margin-bottom:8px">No Tournament Set</div>'
      +'<div style="font-size:12px;line-height:1.6;max-width:280px;margin:0 auto">Enter a tournament name and date above, then hit <strong style="color:var(--green)">Save Tournament</strong> to generate your load roadmap.</div>'
      +'<div style="margin-top:16px;padding:11px 16px;border-radius:var(--radius-sm);background:rgba(2,132,199,0.06);border:1px solid rgba(2,132,199,0.15);font-size:11px;color:var(--t2);line-height:1.55;max-width:300px;margin-left:auto;margin-right:auto">'
      +'<strong style="color:#0284c7">Between tournaments?</strong> Your dashboard is running a rolling maintenance programme — Mod / High / High / Low — keeping you sharp until your next event.'
      +'</div></div>';
    renderTournamentHistory();return;
  }
  var tourn=new Date(dateEl.value),now=new Date(),ws=weekStart(now);
  var wo=Math.ceil((tourn-ws)/(7*24*60*60*1000));
  var T=totals(),tournName=document.getElementById("tourn-name").value||"Tournament";
  var fmt=function(d){return d.toLocaleDateString("en-AU",{weekday:"short",day:"numeric",month:"short"});};
  var BC={high:"#059669",moderate:"#d97706",low:"#64748b"};
  var BG={high:"rgba(5,150,105,0.04)",moderate:"rgba(217,119,6,0.04)",low:"rgba(100,116,139,0.04)"};
  var totalWeeks=Math.max(4,wo);
  var pattern=periodisationFor(totalWeeks);

  var html="<div class='wk-tourn-card'>"
    +"<span style='font-size:20px'>🏆</span>"
    +"<div style='flex:1'><div style='font-size:14px;font-weight:800;color:#a16207;font-family:var(--display)'>"+tournName+"</div>"
    +"<div style='font-size:10px;color:var(--t3)'>"+tourn.toLocaleDateString("en-AU",{weekday:"long",day:"numeric",month:"long",year:"numeric"})
    +(wo>0?" · "+wo+" week"+(wo!==1?"s":"")+" away":" · This week")+"</div></div>"
    +(wo>0?"<span style='font-size:11px;font-weight:800;color:#a16207;font-family:var(--display)'>"+wo+"w ↓</span>":"<span style='font-size:10px;color:var(--green);font-weight:700'>This week ✓</span>")
    +"</div>";

  for(var i=0;i<pattern.length;i++){
    var band=pattern[i],bc=BC[band],bg=BG[band];
    var weeksFromNow=pattern.length-1-i;
    var wkS=new Date(tourn);wkS.setDate(tourn.getDate()-((weeksFromNow+1)*7));
    var wkE=new Date(wkS);wkE.setDate(wkS.getDate()+6);
    var isCurrent=(weeksFromNow===wo-1);
    band=teamBandFor(wkS)||band;bc=BC[band];bg=BG[band];
    var tgt=targetFor(band,wkS);
    var wn="W"+isoWeek(wkS)+"  '"+String(isoYear(wkS)).slice(2);

    var isPastWk=(weeksFromNow>=wo);
    var hasRoadmapAccess=canAccess('roadmap_full');
    // Free users: show locked card with band label visible, targets hidden
    if(currentUser && subscriptionLoaded && !hasRoadmapAccess && !isPastWk){
      var bandLabel=band==='high'?(weeksFromNow===0?'Peak 1':'Peak 2'):band==='moderate'?'Build':band==='low'?'Taper':band;
      // Better naming: walk pattern to find which Peak this is
      if(band==='high'){
        var peakIdx=0;
        for(var pj=0;pj<=i;pj++)if(pattern[pj]==='high')peakIdx++;
        bandLabel='Peak '+peakIdx;
      }
      var woNumF=weeksFromNow+1;
      var wkLabelF=isCurrent?"Now · "+woNumF+" wk"+(woNumF===1?"":"s")+" to "+tournName
        :woNumF+" wk"+(woNumF===1?"":"s")+" to "+tournName;
      var lockCls=isCurrent?'locked-current':'locked-future';
      html+="<div class='wk-card-simple "+lockCls+"' onclick=\"showUpgradeModal('roadmap_full')\">"
        +(isCurrent?"<div class='wk-now-tag' style='position:absolute;top:-1px;left:50%;transform:translateX(-50%);font-size:7px;font-weight:800;padding:2px 8px;border-radius:0 0 5px 5px;letter-spacing:1px;font-family:var(--display);background:"+bc+";color:#fff'>NOW</div>":"")
        +"<div class='wk-simple-head'>"
        +"<span class='wk-simple-label' style='color:"+(isCurrent?bc:"var(--t)")+"'>"+wkLabelF+"</span>"
        +"<span class='wk-simple-band' style='background:"+bc+"1a;color:"+bc+"'>"+bandLabel+"</span>"
        +"</div>"
        +"<div class='wk-simple-dates'>"+fmt(wkS)+" – "+fmt(wkE)+"</div>";
      if(isCurrent){
        html+="<div class='wk-simple-desc'>"+phaseDesc(band,pattern.length-i)+"</div>"
          +"<div class='wk-lock-row'>"
          +"<svg width='12' height='12' viewBox='0 0 12 12' fill='none'><rect x='2.5' y='5.5' width='7' height='5' rx='1' stroke='var(--green)' stroke-width='1.4'/><path d='M4 5.5V4a2 2 0 1 1 4 0v1.5' stroke='var(--green)' stroke-width='1.4' stroke-linecap='round'/></svg>"
          +"<span class='wk-lock-row-text'>Unlock this week's targets →</span>"
          +"</div>";
      } else {
        html+="<div class='wk-lock-mini' style='margin-top:6px'>"
          +"<svg width='10' height='10' viewBox='0 0 12 12' fill='none'><rect x='2.5' y='5.5' width='7' height='5' rx='1' stroke='currentColor' stroke-width='1.2'/><path d='M4 5.5V4a2 2 0 1 1 4 0v1.5' stroke='currentColor' stroke-width='1.2' stroke-linecap='round'/></svg>"
          +"Pro</div>";
      }
      html+="</div>";
      continue;
    }

    // Pro user (or past week, which always shows actuals): full week card with targets and ticks
    var wkAchieved={dist:0,hsr:0,vhsr:0,acc:0,acl:0};
    sessions.forEach(function(s){
      var inWk=false;
      if(!s.date)inWk=isCurrent;
      else{var sd=new Date(s.date);inWk=sd>=wkS&&sd<=wkE;}
      if(inWk){wkAchieved.dist+=s.dist;wkAchieved.hsr+=s.hsr;wkAchieved.vhsr+=s.vhsr;wkAchieved.acc+=s.acc;wkAchieved.acl+=s.acl;}
    });
    // Condensed week card with tick icons
    var tickMetrics=[
      {k:"hsr",lbl:"HSR"},{k:"vhsr",lbl:"VHSR"},{k:"acc",lbl:"Acc"},
      {k:"dist",lbl:"Dist"},{k:"acl",lbl:"AL"}
    ];
    var woNum=weeksFromNow+1;
    var wkLabel=isCurrent?"Now · "+woNum+" wk"+(woNum===1?"":"s")+" to "+tournName
      :isPastWk?wn
      :woNum+" wk"+(woNum===1?"":"s")+" to "+tournName;
    html+="<div class='wk-card-simple"+(isCurrent?" current":"")+(isPastWk?" past":"")+"'>"
      +(isCurrent?"<div class='wk-now-tag' style='position:absolute;top:-1px;left:50%;transform:translateX(-50%);font-size:7px;font-weight:800;padding:2px 8px;border-radius:0 0 5px 5px;letter-spacing:1px;font-family:var(--display);background:"+bc+";color:#fff'>NOW</div>":"")
      +"<div class='wk-simple-head'>"
      +"<span class='wk-simple-label' style='color:"+(isCurrent?bc:"var(--t)")+"'>"+wkLabel+"</span>"
      +"<span class='wk-simple-band' style='background:"+bc+"1a;color:"+bc+"'>"+band+"</span>"
      +"</div>"
      +"<div class='wk-simple-dates'>"+fmt(wkS)+" – "+fmt(wkE)+"</div>"
      +"<div class='wk-simple-desc'>"+phaseDesc(band,pattern.length-i)+"</div>"
      +"<div class='wk-metric-ticks'>";

    tickMetrics.forEach(function(m){
      if(isCurrent){
        var gap=tgt[m.k]-T[m.k];
        var done=gap<=0;
        html+="<span class='wk-tick "+(done?"done":"gap")+"'>"+(done?"✓":"+")+m.lbl+"</span>";
      } else if(isPastWk&&(wkAchieved.hsr>0||wkAchieved.dist>0)){
        var pct=Math.round((wkAchieved[m.k]||0)/Math.max(tgt[m.k],1)*100);
        var done=pct>=85;
        html+="<span class='wk-tick "+(done?"done":"gap")+"'>"+(done?"✓":"~")+m.lbl+"</span>";
      } else {
        html+="<span class='wk-tick na'>"+Math.round(tgt[m.k]>=1000?tgt[m.k]/1000:tgt[m.k])+(tgt[m.k]>=1000?"k":"")+" "+m.lbl+"</span>";
      }
    });
    html+="</div></div>";
  }
  el.innerHTML=html;
  renderTournamentHistory();renderDashboard();renderWeekCalendar();
}

var tournamentHistory=[];
function renderTournamentHistory(){
  var el=document.getElementById("tournament-history");
  if(!el)return;
  var now=new Date();
  var upcoming=tournamentHistory.filter(function(t){return t.date&&new Date(t.date)>=now;})
    .sort(function(a,b){return new Date(a.date)-new Date(b.date);});
  var past=tournamentHistory.filter(function(t){return t.date&&new Date(t.date)<now;})
    .sort(function(a,b){return new Date(b.date)-new Date(a.date);});
  if(!upcoming.length&&!past.length){el.innerHTML="";return;}
  var html="";
  function tournCard(t,isUpcoming){
    var d=new Date(t.date);
    var dStr=d.toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"});
    var daysAway=Math.ceil((d-now)/(86400000));
    return "<div style='display:flex;align-items:center;gap:10px;padding:9px 13px;border-radius:var(--radius-sm);background:var(--sf);border:1px solid "+(isUpcoming?"rgba(161,98,7,0.2)":"var(--bd)")+";margin-bottom:6px;box-shadow:var(--sh);cursor:"+(isUpcoming?"pointer":"default")+"' "
      +(isUpcoming?"onclick='loadTournament(\""+t.name+"\",\""+t.date+"\")' title='Click to load'":"")+">"+
      "<span style='font-size:16px'>"+(isUpcoming?"🗓":"🏆")+"</span>"
      +"<div style='flex:1'><div style='font-size:12px;font-weight:700;font-family:var(--display)'>"+t.name+"</div>"
      +"<div style='font-size:10px;color:var(--t3)'>"+dStr+(isUpcoming?" · <b style='color:var(--amber)'>"+daysAway+"d away</b>":"")+"</div></div>"
      +(isUpcoming?"<span style='font-size:9px;color:var(--t4);font-family:var(--display)'>tap to load →</span>":"")
      +"</div>";
  }
  if(upcoming.length){
    html+="<div style='margin-top:20px'>"
      +"<div style='font-size:9px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--amber);margin-bottom:10px;font-family:var(--display)'>Upcoming</div>"
      +upcoming.map(function(t){return tournCard(t,true);}).join("")+"</div>";
  }
  if(past.length){
    html+="<div style='margin-top:16px'>"
      +"<div style='font-size:9px;font-weight:800;letter-spacing:2px;text-transform:uppercase;color:var(--t3);margin-bottom:10px;font-family:var(--display)'>Past Tournaments</div>"
      +past.map(function(t){return tournCard(t,false);}).join("")+"</div>";
  }
  el.innerHTML=html;
}
function loadTournament(name,date){
  document.getElementById("tourn-date").value=date;
  document.getElementById("tourn-name").value=name;
  syncRoadmap();
}
function wmCell(col,lbl,val,unit){
  return "<div class='wm-cell'><div class='wm-lbl'>"+lbl+"</div><div class='wm-val' style='color:"+col+"'>"+val+(unit?"<span style='font-size:9px;color:var(--t3);margin-left:2px'>"+unit+"</span>":"")+"</div></div>";
}

// ── USER SETTINGS ──
async function loadSettings(){
  if(!currentUser||!SUPABASE_READY)return;
  if(typeof getTournaments!=="function")return;
  var all=await getTournaments();
  tournamentHistory=all.map(function(t){return{name:t.name,date:t.date};});
  var upcoming=all.filter(function(t){return new Date(t.date)>=new Date();})
    .sort(function(a,b){return new Date(a.date)-new Date(b.date);});
  if(upcoming.length){
    document.getElementById("tourn-date").value=upcoming[0].date;
    document.getElementById("tourn-name").value=upcoming[0].name;
  }
  try{
    var recRes=await sb.from('user_kv').select('value').eq('user_id',currentUser.id).eq('key','recovery_states').maybeSingle();
    if(recRes.data&&recRes.data.value){try{recoveryStates=JSON.parse(recRes.data.value);}catch(e){}}
  }catch(e){}
  await loadCheckins();
  await loadProfile();
  await loadWeekStuff();
  maybePromptProfile(false);
  if(athleteProfile)maybePromptWeek();
  renderSRButton();if(srPanelOpen)renderSRPanel();
  renderWeekStrip();renderDashboard();renderRoadmap();renderTournamentHistory();renderOFCAccordion();renderDrillLibrary();
}
async function saveTournamentClick(){
  var date=document.getElementById("tourn-date").value;
  var name=document.getElementById("tourn-name").value.trim();
  if(!date||!name){showSave("error","Enter both name and date");return;}
  await saveSettings();
  showSave("saved","Tournament saved ✓");
}
async function saveSettings(){
  if(!currentUser||!SUPABASE_READY)return;
  var date=document.getElementById("tourn-date").value;
  var name=document.getElementById("tourn-name").value.trim();
  if(date&&name&&typeof saveTournament==="function"){
    await saveTournament(name,date);
    var exists=tournamentHistory.some(function(t){return t.date===date&&t.name===name;});
    if(!exists)tournamentHistory.push({name:name,date:date});
  }
  renderTournamentHistory();
}
function syncRoadmap(){renderRoadmap();renderWeekStrip();}

