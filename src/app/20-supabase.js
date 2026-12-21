// ── SUPABASE HELPERS ──
async function getUserContext(){
  if(!currentUser||!sb)return'domestic';
  var r=await sb.from('user_kv').select('value').eq('user_id',currentUser.id).eq('key','context').maybeSingle();
  return(r.data&&r.data.value)||'domestic';
}
async function setUserContext(c){
  if(!currentUser||!sb)return;
  await sb.from('user_kv').upsert({user_id:currentUser.id,key:'context',value:c},{onConflict:'user_id,key'});
}
async function getTournaments(){
  if(!currentUser||!sb)return[];
  var r=await sb.from('tournaments').select('name,date').eq('user_id',currentUser.id).order('date',{ascending:true});
  return r.data||[];
}
async function saveTournament(name,date){
  if(!currentUser||!sb)return;
  await sb.from('tournaments').upsert({user_id:currentUser.id,name:name,date:date},{onConflict:'user_id,date'});
}

// ── SUPABASE ──
var sb=null,currentUser=null;
var SUPABASE_READY=typeof SUPABASE_URL!=='undefined'&&SUPABASE_URL.indexOf('http')===0;
if(SUPABASE_READY){try{sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);}catch(e){SUPABASE_READY=false;}}

var sessions=[];
var userSubscription=null;
var subscriptionLoaded=false;
var _upgradePlan='monthly';
var DEMO_SESSIONS=[
  makeGame("AUS vs International (13 pts)",13,"international",""),
  makeTraining("Tuesday Training",[{dk:"warmup",val1:15},{dk:"c_speedbuild",val1:8},{dk:"v7v7",val1:6}],""),
  makeGame("Club Pickup (8 pts)",8,"domestic","")
];

function showSave(state,msg){
  var el=document.getElementById("save-indicator");
  el.textContent=msg;el.className="save-indicator show "+state;
  clearTimeout(el._t);
  if(state!=="saving")el._t=setTimeout(function(){el.classList.remove("show");},2000);
}

async function loadSessions(){
  if(!currentUser){sessions=DEMO_SESSIONS.slice();renderAll();return;}
  var result=await sb.from("sessions").select("*").order("created_at",{ascending:true});
  if(result.error){
    console.error('loadSessions error:', result.error.message);
    // Never hang on an error. Clear local auth state and render immediately.
    // Fire signOut in the background (no await) — if the lock is stuck,
    // awaiting signOut would freeze the app again.
    var emsg=(result.error.message||'').toLowerCase();
    var isAuthErr=result.error.status===401||result.error.status===403
      ||emsg.indexOf('jwt')!==-1||emsg.indexOf('lock')!==-1||emsg.indexOf('token')!==-1;
    if(isAuthErr){
      // Retry once after a short delay — OAuth redirects can produce a transient
      // 401 on the first DB call before the JWT is fully committed client-side.
      // Only sign out if the retry also fails.
      if(!loadSessions._retrying){
        loadSessions._retrying=true;
        setTimeout(function(){loadSessions._retrying=false;loadSessions();},1200);
        return;
      }
      loadSessions._retrying=false;
      currentUser=null;sessions=DEMO_SESSIONS.slice();athleteProfile=null;pfLoaded=false;checkins={};ciDraft=null;betaHome=false;weekTpl=null;weekOne=[];weekOv={};gymDone={};if(typeof applyHomeMode==='function')setTimeout(applyHomeMode,0);
      renderAuthUI();renderAll();
      sb.auth.signOut().catch(function(){});// background cleanup, never awaited
      return;
    }
    sessions=DEMO_SESSIONS.slice();renderAll();return;
  }
  var count=(result.data||[]).length;

  uid=1000;
  sessions=(result.data||[]).map(function(row){var s=row.data;s._dbId=row.id;s.id=uid++;return s;});
  renderAll();loadSettings();
}

async function saveSession(session){
  if(!currentUser)return;
  showSave("saving","Saving…");
  var payload={user_id:currentUser.id,label:session.label,type:session.type,data:session};
  var result=await sb.from("sessions").insert(payload).select().single();
  if(result.error){showSave("error","Save failed");return;}
  session._dbId=result.data.id;
  showSave("saved","Saved ✓");
}

async function deleteSession(dbId){
  if(!currentUser||!dbId)return;
  await sb.from("sessions").delete().eq("id",dbId);
}

