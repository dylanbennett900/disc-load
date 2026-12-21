// ── ATHLETE PROFILE (name / jersey / position) ──
var athleteProfile=null,pfPos=null,pfLoaded=false;
function pfName(){if(athleteProfile&&athleteProfile.display_name)return athleteProfile.display_name;var m=currentUser&&currentUser.user_metadata||{};return m.full_name||m.name||''}
async function loadProfile(){
  if(!currentUser||!SUPABASE_READY)return;
  try{var r=await sb.from('athlete_profiles').select('display_name,jersey,position').eq('user_id',currentUser.id).maybeSingle();athleteProfile=r.data||null;pfLoaded=!r.error;}catch(e){}
  renderAuthUI();
}
function maybePromptProfile(force){
  if(!currentUser||!pfLoaded||athleteProfile)return;
  var k='pf-skip-'+currentUser.id,skipped=null;try{skipped=localStorage.getItem(k)}catch(e){}
  if(skipped&&!force)return;
  var tries=0;(function go(){
    var busy=document.querySelector('.install-overlay.open,.upgrade-overlay.open');
    if(busy&&tries++<40){setTimeout(go,1500);return;}
    openProfileSheet(force?'Thanks for joining your team. Add your details so your coach knows who you are.':null);
  })();
}
function openProfileSheet(sub){
  if(!currentUser){signIn();return;}
  var p=athleteProfile||{};
  document.getElementById('pf-name').value=p.display_name||pfName();
  document.getElementById('pf-jersey').value=p.jersey||'';
  pfPos=p.position||null;renderPfPos();
  document.getElementById('pf-sub').textContent=sub||"So your coach knows who's who. Takes 10 seconds.";
  document.getElementById('pf-msg').textContent='';
  document.getElementById('pf-overlay').classList.add('open');document.getElementById('pf-sheet').classList.add('open');
}
function renderPfPos(){
  document.getElementById('pf-pos').innerHTML=[['handler','Handler'],['cutter','Cutter'],['hybrid','Hybrid']].map(function(o){
    return "<button class='ci-chip"+(pfPos===o[0]?" on":"")+"' onclick='pfPos=(pfPos===\""+o[0]+"\"?null:\""+o[0]+"\");renderPfPos()'>"+o[1]+"</button>"}).join('');
}
function closeProfileSheet(skip){
  if(skip&&currentUser&&!athleteProfile){try{localStorage.setItem('pf-skip-'+currentUser.id,srDateKey())}catch(e){}}
  document.getElementById('pf-overlay').classList.remove('open');document.getElementById('pf-sheet').classList.remove('open');
  if(skip)setTimeout(maybePromptWeek,700);
}
async function saveProfile(){
  var name=document.getElementById('pf-name').value.trim(),jersey=document.getElementById('pf-jersey').value.trim().replace(/[^0-9]/g,'').slice(0,3);
  var msg=document.getElementById('pf-msg');
  if(!name){msg.textContent='Add your name so your coach knows who you are.';return;}
  var row={user_id:currentUser.id,display_name:name.slice(0,60),jersey:jersey||null,position:pfPos,updated_at:new Date().toISOString()};
  var btn=document.getElementById('pf-save');btn.disabled=true;btn.textContent='Saving…';
  var res=await sb.from('athlete_profiles').upsert(row,{onConflict:'user_id'});
  btn.disabled=false;btn.textContent='Save';
  if(res.error){msg.textContent='Couldn\'t save: '+res.error.message;return;}
  athleteProfile=row;closeProfileSheet(false);renderAuthUI();showSave('saved','Profile saved ✓');setTimeout(maybePromptWeek,700);
}

var HUBS={
  home:[{p:'dashboard',l:'Home'}],
  train:[{p:'sessions',l:'Log'},{p:'sc',l:'S&amp;C'},{p:'drills',l:'Drills'}],
  plan:[{p:'roadmap',l:'Roadmap'},{p:'metrics',l:'Sport Sci'}],
  learn:[{p:'benchmarks',l:'Benchmarks'},{p:'definitions',l:'Definitions'},{p:'howto',l:'How To'}]
};
var HUB_LAST={home:'dashboard',train:'sessions',plan:'roadmap',learn:'benchmarks'};
function hubOf(panel){for(var h in HUBS){for(var i=0;i<HUBS[h].length;i++){if(HUBS[h][i].p===panel)return h;}}return null;}
function openHub(h){switchTab(HUB_LAST[h]||HUBS[h][0].p,null);}
function renderSubnav(hub,active){
  var el=document.getElementById('subnav');if(!el)return;
  if(!hub||HUBS[hub].length<2){el.style.display='none';el.innerHTML='';return;}
  var lockSvg="<svg width='10' height='10' viewBox='0 0 12 12' fill='none'><rect x='2.5' y='5.5' width='7' height='5' rx='1' stroke='currentColor' stroke-width='1.3'/><path d='M4 5.5V4a2 2 0 1 1 4 0v1.5' stroke='currentColor' stroke-width='1.3' stroke-linecap='round'/></svg>";
  el.innerHTML=HUBS[hub].map(function(t){
    var locked=t.p==='metrics'&&currentUser&&subscriptionLoaded&&!canAccess('metrics');
    return "<button class='subnav-btn"+(t.p===active?" on":"")+"' onclick=\"switchTab('"+t.p+"',null)\">"+(locked?lockSvg:"")+t.l+"</button>";
  }).join('');
  el.style.display='flex';
}
function fabLogSession(){
  switchTab('sessions',null);
  if(!formOpen)toggleForm();
  window.scrollTo({top:0,behavior:'smooth'});
}
var COACH_UID='c0b4da2f-8ee8-4926-8b27-0d095cab8e17';
function openMoreDrawer(){
  document.getElementById('more-drawer').classList.add('open');
  document.getElementById('more-overlay').classList.add('open');
}
function closeMoreDrawer(){
  document.getElementById('more-drawer').classList.remove('open');
  document.getElementById('more-overlay').classList.remove('open');
}
function switchTabFromMore(name){
  closeMoreDrawer();
  switchTab(name,null);
}
// ── CONTEXT + TAB ──
var TAB_ORDER=['dashboard','sessions','load','sc','drills','roadmap','metrics','benchmarks','definitions','howto'];
function setContext(c){
  ctx='international';
  renderAll();
  if(currentUser&&typeof setUserContext==="function")setUserContext(c);
}
function switchTab(name,el){
  if(name==='metrics'&&currentUser&&subscriptionLoaded&&!canAccess(name)){
    showUpgradeModal('sport_science');
    return;
  }
  document.querySelectorAll(".panel").forEach(function(p){p.classList.remove("on");});
  document.querySelectorAll(".tab").forEach(function(t){t.classList.remove("on");});
  document.getElementById("panel-"+name).classList.add("on");
  // Update bottom nav + sub-tabs
  var hub=hubOf(name);
  if(hub)HUB_LAST[hub]=name;
  ['home','train','plan','learn'].forEach(function(h){
    var btn=document.getElementById('bnav-'+h);
    if(btn)btn.classList.toggle('on',h===hub);
  });
  renderSubnav(hub,name);
  var hc=document.getElementById('hdr-coach');if(hc)hc.classList.toggle('on',name==='coach');
  var fab=document.getElementById('fab-log');if(fab)fab.classList.toggle('hide',name==='sessions'||name==='coach');
  window.scrollTo(0,0);
  if(name==="benchmarks")renderBenchmarks();
  if(name==="roadmap")renderRoadmap();
  if(name==="metrics")renderSportScience();
  if(name==="sc"){renderOFCAccordion();renderRTRCard();initDBSPProgram();}
  if(name==="drills")renderDrillLibrary();
  if(name==="dashboard")renderWeekCalendar();
  if(name==="definitions")renderDefinitions();
  if(name==="coach")renderCoachPanel();
}

// ── ADMIN / COACH VISIBILITY ──
function updateCoachNav(){
  var btn=document.getElementById('hdr-coach');
  if(!btn)return;
  btn.classList.toggle('show',!!(currentUser&&currentUser.id===COACH_UID));
}

