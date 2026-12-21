// ── COACH PANEL ──
async function renderCoachPanel(){
  var list=document.getElementById('coach-codes-list');
  var usersList=document.getElementById('coach-users-list');
  if(list)list.innerHTML='<div class="coach-empty">Loading...</div>';
  if(usersList)usersList.innerHTML='<div class="coach-empty">Loading...</div>';

  // Load codes
  try{
    var res=await sb.from('rehab_codes')
      .select('*').order('created_at',{ascending:false});
    if(!list){}
    else if(!res.data||res.data.length===0){
      list.innerHTML='<div class="coach-empty">No codes issued yet</div>';
    } else {
      list.innerHTML=res.data.map(function(row){
        var redeemed=!!row.redeemed_at;
        var statusClass=redeemed?'redeemed':'pending';
        var statusLabel=redeemed?'REDEEMED':'PENDING';
        var date=new Date(row.created_at).toLocaleDateString('en-AU',{day:'numeric',month:'short'});
        return '<div class="coach-code-row'+(redeemed?' redeemed':'')+'">'
          +'<div><div class="coach-code-athlete">'+row.athlete_name+'</div>'
          +'<div class="coach-code-code">'+row.code+' · '+date+'</div></div>'
          +'<div class="coach-code-status '+statusClass+'">'+statusLabel+'</div>'
          +'</div>';
      }).join('');
    }
  }catch(e){
    if(list)list.innerHTML='<div class="coach-empty">Error loading codes</div>';
  }

  // Load users via coach_users() RPC (coach-only)
  try{
    var uvRes=await sb.rpc('coach_users');
    // Per-user session counts via coach-only RPC (RLS hides other users' sessions from direct reads)
    var sesRes=await sb.rpc('coach_session_counts');
    var sesMap={};
    (sesRes.data||[]).forEach(function(r){
      sesMap[r.user_id]={count:Number(r.session_count)||0,last:r.last_logged};
    });
    var users=uvRes.data||[];
    // Stats
    var now=new Date();
    var nTrialling=users.filter(function(s){return s.status==='trialling'&&new Date(s.trial_end)>now;}).length;
    var nActive=users.filter(function(s){return s.status==='active'||s.tier==='beta';}).length;
    var el=document.getElementById('cstat-total');if(el)el.textContent=users.length;
    el=document.getElementById('cstat-active');if(el)el.textContent=nActive;
    el=document.getElementById('cstat-trialling');if(el)el.textContent=nTrialling;
    if(!usersList)return;
    if(users.length===0){usersList.innerHTML='<div class="coach-empty">No users yet</div>';return;}
    // Sort: most sessions first
    var sorted=users.slice().sort(function(a,b){
      return (sesMap[b.user_id]?sesMap[b.user_id].count:0)-(sesMap[a.user_id]?sesMap[a.user_id].count:0);
    });
    usersList.innerHTML=sorted.map(function(s){
      var sm=sesMap[s.user_id]||{count:0,last:null};
      var initial=(s.email||'?').slice(0,1).toUpperCase();
      var tierBadge='free';
      if(s.tier==='beta')tierBadge='beta';
      else if(s.status==='active')tierBadge='pro';
      else if(s.status==='trialling'&&new Date(s.trial_end)>now)tierBadge='trialling';
      else if(s.status==='trialling')tierBadge='expired';
      var tierLabel=tierBadge==='expired'?'TRIAL EXPIRED':tierBadge.toUpperCase();
      var lastActive=sm.last
        ?new Date(sm.last).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'2-digit'})
        :'No sessions';
      var joined=new Date(s.joined_at).toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'2-digit'});
      return '<div class="coach-user-row">'
        +'<div class="coach-user-avatar">'+initial+'</div>'
        +'<div style="flex:1;min-width:0">'
        +'<div class="coach-user-email">'+(s.email||s.user_id.slice(-8))+'</div>'
        +'<div class="coach-user-meta">Joined '+joined+' · Last active: '+lastActive+'</div>'
        +'<div class="coach-user-badges">'
        +'<span class="coach-user-badge coach-user-badge-'+tierBadge+'">'+tierLabel+'</span>'
        +'</div></div>'
        +'<div class="coach-user-sessions">'
        +'<div class="coach-user-sessions-num">'+sm.count+'</div>'
        +'<div class="coach-user-sessions-lbl">Sessions</div>'
        +'</div></div>';
    }).join('');
  }catch(e){
    if(usersList)usersList.innerHTML='<div class="coach-empty">Error loading users</div>';
  }

  // Load coaching codes (promo_codes with max_uses=1 and label set)
  try{
    var coachList=document.getElementById('coach-coaching-codes-list');
    if(coachList){
      var pcRes=await sb.from('promo_codes')
        .select('code,label,max_uses,uses,created_at')
        .eq('max_uses',1)
        .order('created_at',{ascending:false});
      if(!pcRes.data||pcRes.data.length===0){
        coachList.innerHTML='<div class="coach-empty">No coaching codes yet</div>';
      } else {
        coachList.innerHTML=pcRes.data.map(function(row){
          var redeemed=row.uses>=1;
          var statusClass=redeemed?'redeemed':'pending';
          var statusLabel=redeemed?'REDEEMED':'UNUSED';
          var date=new Date(row.created_at).toLocaleDateString('en-AU',{day:'numeric',month:'short'});
          var name=row.label||'Unknown';
          return '<div class="coach-code-row'+(redeemed?' redeemed':'')+'">'            +'<div><div class="coach-code-athlete">'+name+'</div>'            +'<div class="coach-code-code">'+row.code+' · '+date+'</div></div>'            +'<div class="coach-code-status '+statusClass+'">'+statusLabel+'</div>'            +'</div>';
        }).join('');
      }
    }
  }catch(e){
    var coachList2=document.getElementById('coach-coaching-codes-list');
    if(coachList2)coachList2.innerHTML='<div class="coach-empty">Error loading codes</div>';
  }
}

function generateRTRCode(){
  var nameEl=document.getElementById('coach-athlete-name');
  var name=(nameEl&&nameEl.value.trim())||'';
  if(!name){nameEl&&nameEl.focus();return;}
  // Generate code: RTR- + 6 alphanumeric chars
  var chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var code='RTR-';
  for(var i=0;i<6;i++)code+=chars[Math.floor(Math.random()*chars.length)];
  // Save to Supabase
  sb.from('rehab_codes').insert({
    code:code,
    athlete_name:name,
    protocol:'rtr',
    created_by:currentUser.id
  }).then(function(res){
    if(res.error){console.error(res.error);return;}
    var link=window.location.origin+FT_BASE+'?rtr=true&code='+code;
    document.getElementById('coach-gen-code').textContent=code;
    document.getElementById('coach-gen-link').textContent=link;
    var result=document.getElementById('coach-gen-result');
    if(result)result.classList.add('show');
    window._rtrCopyLink=link;
    renderCoachPanel();
  });
}

async function generateCoachingCode(){
  var nameEl=document.getElementById('coach-coaching-name');
  var name=(nameEl&&nameEl.value.trim())||'';
  if(!name){nameEl&&nameEl.focus();return;}
  // Generate DBSP-XXXXXXXX (8 chars, unambiguous charset)
  var chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var suffix='';
  for(var i=0;i<8;i++)suffix+=chars[Math.floor(Math.random()*chars.length)];
  var code='DBSP-'+suffix;
  try{
    var res=await sb.from('promo_codes').insert({
      code:code,
      tier:'beta',
      max_uses:1,
      uses:0,
      label:name+' - Self Serve Coaching'
    }).select().single();
    if(res.error){console.error(res.error);alert('Error generating code. Try again.');return;}
    document.getElementById('coach-coaching-code').textContent=code;
    var result=document.getElementById('coach-coaching-result');
    if(result)result.classList.add('show');
    window._coachingCopyCode=code;
    if(nameEl)nameEl.value='';
    renderCoachPanel();
  }catch(e){console.error(e);alert('Error generating code.');}
}

function copyCoachingCode(){
  var code=window._coachingCopyCode||'';
  if(!code)return;
  navigator.clipboard.writeText(code).then(function(){
    var btn=document.getElementById('coach-coaching-copy-btn');
    if(btn){
      btn.textContent='COPIED!';
      setTimeout(function(){
        btn.innerHTML='<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><rect x="1" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M3 3V2a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg> COPY CODE';
      },2000);
    }
  });
}

function copyRTRLink(){
  var link=window._rtrCopyLink||'';
  if(!link)return;
  navigator.clipboard.writeText(link).then(function(){
    var btn=document.querySelector('.coach-copy-btn');
    if(btn){btn.textContent='COPIED!';setTimeout(function(){btn.innerHTML='<svg width="10" height="10" viewBox="0 0 10 10" fill="none"><rect x="1" y="3" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.2"/><path d="M3 3V2a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg> COPY LINK';},2000);}
  });
}
// Swipe gesture for tabs (scroll-container aware)
(function(){
  var sx=0,sy=0,swipeLocked=false;
  var content=document.getElementById("content");
  content.addEventListener("touchstart",function(e){
    sx=e.touches[0].clientX;sy=e.touches[0].clientY;
    // Lock out tab-swipe if touch starts inside a horizontally scrollable element
    swipeLocked=false;
    var el=e.target;
    while(el && el!==content){
      if(el.scrollWidth>el.clientWidth+4){swipeLocked=true;break;}
      el=el.parentElement;
    }
  },{passive:true});
  content.addEventListener("touchend",function(e){
    if(swipeLocked)return;
    var dx=e.changedTouches[0].clientX-sx;
    var dy=e.changedTouches[0].clientY-sy;
    if(Math.abs(dx)<60||Math.abs(dy)>Math.abs(dx)*0.7)return;
    var cur=document.querySelector(".panel.on");
    if(!cur)return;
    var curName=cur.id.replace("panel-","");
    var idx=TAB_ORDER.indexOf(curName);
    var next=dx<0?Math.min(idx+1,TAB_ORDER.length-1):Math.max(idx-1,0);
    if(next!==idx)switchTab(TAB_ORDER[next],null);
  },{passive:true});
})();
function renderAll(){renderDashboard();renderSessions();if(typeof renderHomeV2==='function')renderHomeV2();}
renderAll();
// Deep-link: ?rtr=true switches to S&C tab on load
(function(){
  var params=new URLSearchParams(window.location.search);
  if(params.get('rtr')){
    switchTab('sc',null);
  }
})();
