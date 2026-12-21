// ── AUTH ──
async function signIn(){
  if(!SUPABASE_READY){alert('Sign in not available — config not loaded.');return;}
  await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.href}});
}
async function signOut(){
  // Clear local state immediately — UI is responsive regardless of network.
  currentUser=null;sessions=DEMO_SESSIONS.slice();athleteProfile=null;pfLoaded=false;checkins={};ciDraft=null;betaHome=false;weekTpl=null;weekOne=[];weekOv={};gymDone={};if(typeof applyHomeMode==='function')setTimeout(applyHomeMode,0);
  renderAuthUI();renderAll();
  // Fire Supabase signOut in background with timeout — never block the UI on it.
  if(SUPABASE_READY){
    Promise.race([
      sb.auth.signOut(),
      new Promise(function(res){setTimeout(res,3000);})
    ]).catch(function(){});
  }
}
function renderAuthUI(){
  var el=document.getElementById("auth-btn");
  if(!currentUser){
    el.innerHTML="<button class='auth-login' onclick='signIn()'>Sign in</button>";
  } else {
    var initials=(currentUser.email||"?")[0].toUpperCase();
    var nm=(typeof pfName==='function'&&pfName())||'';
    var name=nm?nm.split(" ")[0]:currentUser.email.split("@")[0];
    el.innerHTML="<div class='auth-user'>"
      +"<div class='auth-avatar'>"+initials+"</div>"
      +"<span class='auth-name' title='Edit your player profile' onclick='openProfileSheet()'>"+ciEsc(name)+"</span>"
      +"<button onclick='signOut()' style='background:transparent;border:none;color:var(--t4);font-size:10px;padding:0;cursor:pointer;margin-left:2px'>Sign out</button>"
      +"</div>";
  }
}

if(SUPABASE_READY){
  // Single auth init path via onAuthStateChange (including INITIAL_SESSION).
  // Previously: skipped INITIAL_SESSION + ran parallel getUser(). Both ops competed
  // for the same Supabase auth storage lock → one hung → frozen app.
  // Fix: single path, no parallel lock contention.
  sb.auth.onAuthStateChange(function(event,session){
    var wasSignedOut = !currentUser;
    currentUser=session?session.user:null;
    renderAuthUI();
    // Show install modal on first sign-in per device (skipped if already installed)
    if(currentUser && wasSignedOut && typeof maybeShowInstallModalOnSignIn === 'function'){
      maybeShowInstallModalOnSignIn();
    }
    // getUserContext is non-blocking — awaiting it before loadSessions would
    // add another concurrent Supabase call that can also lock-contend and freeze.
    if(currentUser&&typeof getUserContext==="function"){
      ctx='international'; // everyone uses international targets (Nov 2026); level toggle removed
    }
    if(!currentUser){userSubscription=null;subscriptionLoaded=true;updateGatedUI();}
    loadSessions();
    if(currentUser)loadSubscription();
    updateCoachNav();
    if(currentUser)checkRTRAccess();
  });
} else {
  sessions=DEMO_SESSIONS.slice();renderAuthUI();renderAll();
}

