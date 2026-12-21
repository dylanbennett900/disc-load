// ── SUBSCRIPTION ──
async function loadSubscription(){
  if(!currentUser||!SUPABASE_READY){subscriptionLoaded=true;updateGatedUI();return;}
  try{
    // The subscription row is created automatically by a Postgres trigger
    // on auth.users insert (handle_new_user_subscription). Clients can only
    // read their row — not insert/update/delete — so we just fetch here.
    var res=await sb.from('subscriptions').select('*').eq('user_id',currentUser.id).maybeSingle();
    if(res.data)userSubscription=res.data;
  }catch(e){console.warn('loadSubscription:',e);}
  subscriptionLoaded=true;
  updateGatedUI();
  handleUpgradeURLParams();
  // Age verification: show modal if user hasn't completed it yet
  if(userSubscription && !userSubscription.age_verified){
    maybeShowAgeVerifyModal();
  }
}
function canAccess(feature){
  if(!currentUser)return false;
  if(!userSubscription)return false;
  var tier=userSubscription.tier;
  var status=userSubscription.status;
  var trialEnd=userSubscription.trial_end;
  var periodEnd=userSubscription.current_period_end;
  if(tier==='beta')return !periodEnd||new Date(periodEnd)>new Date();
  if(tier==='pro'&&status==='active'){
    if(!periodEnd||new Date(periodEnd)>new Date())return true;
  }
  if(status==='trialling'&&trialEnd&&new Date(trialEnd)>new Date())return true;
  return false;
}
function trialDaysRemaining(){
  if(!userSubscription||!userSubscription.trial_end)return 0;
  return Math.max(0,Math.ceil((new Date(userSubscription.trial_end)-new Date())/86400000));
}
function updateGatedUI(){
  var hasAccess=canAccess('metrics');
  var lm=document.getElementById('lock-metrics-bnav');
  if(lm)lm.classList.toggle('show',!hasAccess&&!!currentUser);
  // Roadmap content gating: re-render so locked/unlocked week cards reflect current subscription
  if(typeof renderRoadmap==='function')renderRoadmap();
  if(typeof renderOFCAccordion==='function')renderOFCAccordion();
  if(typeof initDBSPProgram==='function')initDBSPProgram();
  var cur=document.querySelector('.panel.on');
  if(cur&&typeof renderSubnav==='function'){var cn=cur.id.replace('panel-','');renderSubnav(hubOf(cn),cn);}
  // Header button: show the team name once a team code is active, so players can see their code worked
  var hu=document.getElementById('hdr-upgrade');
  if(hu){
    var tkh=userSubscription&&userSubscription.status==='active'&&userSubscription.team_key;
    var tnames={rogue:'Rogue',sunder:'Sunder'};
    if(currentUser&&tnames[tkh]){hu.textContent='\u2713 '+tnames[tkh];hu.title=tnames[tkh]+' team code active';}
    else{hu.textContent='Upgrade / Code';hu.title='';}
  }
  var banner=document.getElementById('trial-banner');
  if(banner){
    var isTrialling=userSubscription&&userSubscription.status==='trialling'&&currentUser;
    var days=trialDaysRemaining();
    if(isTrialling&&days>0){
      var txt=document.getElementById('trial-banner-text');
      if(txt)txt.innerHTML='<b>'+days+' day'+(days===1?'':'s')+' left</b> in your free trial — upgrade to keep access';
      banner.style.display='flex';
    } else {
      banner.style.display='none';
    }
  }
}
function showUpgradeModal(feature){
  var subs={
    roadmap:'Unlock your 4-week training roadmap and see exactly how to peak for your tournament.',
    roadmap_full:'Unlock your 4-week training roadmap and see exactly how to peak for your tournament.',
    metrics:'Unlock acute vs chronic load monitoring and track your injury risk over time.',
    sport_science:'Unlock acute vs chronic load monitoring and track your injury risk over time.',
    ai_prescription:'Unlock AI-powered session prescriptions tailored to your exact load data.',
    trial:'Keep your access to all Pro features after your trial ends.',
    header:'Go Pro, or enter the team or coach code you were given below.'
  };
  var subEl=document.getElementById('up-sub-text');
  if(subEl)subEl.textContent=subs[feature]||subs.roadmap;
  var trialNote=document.getElementById('up-trial-note');
  if(trialNote){
    var alreadyTrialled=userSubscription&&(userSubscription.status!=='trialling'||trialDaysRemaining()===0);
    trialNote.style.display=alreadyTrialled?'none':'inline-flex';
    var ctaBtn=document.getElementById('up-cta-btn');
    if(ctaBtn)ctaBtn.textContent=alreadyTrialled?'Upgrade to Pro →':'Start 7-Day Free Trial';
  }
  var inp=document.getElementById('up-code-input');var msg=document.getElementById('up-code-msg');
  if(inp)inp.value='';if(msg){msg.textContent='';msg.className='up-code-msg';}
  document.getElementById('upgrade-overlay').classList.add('open');
  document.getElementById('upgrade-sheet').classList.add('open');
  document.body.style.overflow='hidden';
}
function closeUpgradeModal(){
  document.getElementById('upgrade-overlay').classList.remove('open');
  document.getElementById('upgrade-sheet').classList.remove('open');
  document.body.style.overflow='';
}
function upgradeTogglePlan(plan){
  _upgradePlan=plan;
  document.getElementById('up-toggle-monthly').className='up-toggle-btn'+(plan==='monthly'?' on':'');
  document.getElementById('up-toggle-annual').className='up-toggle-btn'+(plan==='annual'?' on':'');
  upgradeSelectPlan(plan);
}
function upgradeSelectPlan(plan){
  _upgradePlan=plan;
  document.getElementById('up-plan-monthly').classList.toggle('selected',plan==='monthly');
  document.getElementById('up-plan-annual').classList.toggle('selected',plan==='annual');
  document.getElementById('up-toggle-monthly').className='up-toggle-btn'+(plan==='monthly'?' on':'');
  document.getElementById('up-toggle-annual').className='up-toggle-btn'+(plan==='annual'?' on':'');
}
async function startCheckout(){
  if(!currentUser){closeUpgradeModal();signIn();return;}
  var priceId=_upgradePlan==='annual'?STRIPE_PRICE_ANNUAL:STRIPE_PRICE_MONTHLY;
  var btn=document.getElementById('up-cta-btn');
  btn.disabled=true;btn.textContent='Redirecting…';
  try{
    var session=await sb.auth.getSession();
    var token=session.data.session?session.data.session.access_token:'';
    var res=await fetch(SUPABASE_URL+'/functions/v1/create-checkout',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
      body:JSON.stringify({price_id:priceId})
    });
    var data=await res.json();
    if(!res.ok)throw new Error(data.error||'Checkout failed');
    window.location.href=data.url;
  }catch(e){
    btn.disabled=false;
    var alreadyTrialled=userSubscription&&(userSubscription.status!=='trialling'||trialDaysRemaining()===0);
    btn.textContent=alreadyTrialled?'Upgrade to Pro →':'Start 7-Day Free Trial';
    var errMsg=document.getElementById('up-code-msg');
    if(errMsg){errMsg.textContent='Checkout error: '+e.message;errMsg.className='up-code-msg error';}
  }
}
async function redeemBetaCode(){
  if(!currentUser){closeUpgradeModal();signIn();return;}
  var inp=document.getElementById('up-code-input');
  var msg=document.getElementById('up-code-msg');
  var btn=document.getElementById('up-code-btn');
  var code=(inp.value||'').trim();
  if(!code){msg.textContent='Enter a code first.';msg.className='up-code-msg error';return;}
  btn.disabled=true;btn.textContent='Checking\u2026';msg.textContent='';msg.className='up-code-msg';
  try{
    var sessionResult=await Promise.race([
      sb.auth.getSession(),
      new Promise(function(_,rej){setTimeout(function(){rej(new Error('Session timed out — sign out and back in.'));},5000);})
    ]);
    var token=sessionResult.data&&sessionResult.data.session?sessionResult.data.session.access_token:'';
    if(!token)throw new Error('Not signed in. Please sign out and sign back in.');
    var res=await fetch(SUPABASE_URL+'/functions/v1/redeem-code',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'apikey':SUPABASE_ANON_KEY},
      body:JSON.stringify({code:code})
    });
    var data=await res.json();
    if(!res.ok)throw new Error(data.error||'Redemption failed');
    msg.textContent='\u2713 Code accepted \u2014 welcome to Pro!';msg.className='up-code-msg success';
    await loadSubscription();
    setTimeout(function(){closeUpgradeModal();if(!athleteProfile)setTimeout(function(){maybePromptProfile(true)},500);},1800);
  }catch(e){
    msg.textContent=e.message;msg.className='up-code-msg error';
  }finally{
    btn.disabled=false;btn.textContent='Redeem';
  }
}
function handleUpgradeURLParams(){
  var p=new URLSearchParams(window.location.search);
  if(p.get('upgrade')==='success'){
    setTimeout(async function(){
      await loadSubscription();
      showSave('saved','Pro activated ✓ Welcome aboard!');
    },2000);
    window.history.replaceState({},'',window.location.pathname);
  }
  if(p.get('upgrade')==='cancelled'){
    window.history.replaceState({},'',window.location.pathname);
  }
}
function paywallHTML(feature){
  var titles={roadmap:'Your Training Roadmap',roadmap_full:'Your Training Roadmap',metrics:'Sport Science',sport_science:'Sport Science',ai_prescription:'AI Prescription'};
  var subs={
    roadmap:'Your 4-week periodisation roadmap is a Pro feature.',
    roadmap_full:'Unlock your week-by-week load targets and periodisation plan leading into your tournament.',
    metrics:'Acute vs chronic load monitoring is a Pro feature.',
    sport_science:'Acute vs chronic load monitoring — the strongest predictor of injury risk in elite sport.',
    ai_prescription:'AI-powered session prescriptions are a Pro feature.'
  };
  return "<div class='paywall-gate'>"
    +"<div class='paywall-gate-icon'><svg width='24' height='24' viewBox='0 0 24 24' fill='none'><rect x='5' y='11' width='14' height='11' rx='2' stroke='var(--green)' stroke-width='1.5'/><path d='M8 11V7a4 4 0 1 1 8 0v4' stroke='var(--green)' stroke-width='1.5' stroke-linecap='round'/></svg></div>"
    +"<div class='paywall-gate-title'>"+(titles[feature]||'Pro Feature')+"</div>"
    +"<div class='paywall-gate-sub'>"+(subs[feature]||'Upgrade to Pro to unlock this feature.')+"</div>"
    +"<button class='paywall-gate-btn' onclick='showUpgradeModal(\""+feature+"\")'>Upgrade to Pro →</button>"
    +"</div>";
}

