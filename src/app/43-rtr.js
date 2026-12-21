// ── RTR DATA ──
var RTR_PHASES={
  linear:{
    label:'Phase 1 — Linear Reload',
    weeks:[
      {
        label:'Session 1',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'Switch Pogos', load:'5 × str / 5 × diag', type:'video', videoUrl:'https://www.youtube.com/watch?v=8VvQYnzhASY', desc:''},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A March', load:'3 × 10m', type:'video', videoUrl:'', desc:''},
          {name:'A Switch', load:'3 × 10m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'ASK Dribble Bleed', load:'3 × 30m', type:'video', videoUrl:'https://www.youtube.com/watch?v=olRFZioo85g', desc:''},
          {name:'50m Straights', load:'× 10 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back recovery 20s. Focus on relaxed mechanics.'},
          {name:'50m Swerves', load:'× 10 @ 10s:20s', type:'desc', desc:'50m with subtle lateral weave. Keep tempo consistent, not maximal.'},
          {name:'Speed Build Up 40m', load:'× 4 @ 80%', type:'video', videoUrl:'', desc:'Build smoothly to 80% over 40m. Walk back recovery.'},
          {name:'Straight Mungo', load:'× 3', type:'diag', key:'c_str_mungo'}
        ]
      },
      {
        label:'Session 2',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'Switch Pogos', load:'5 × str / 5 × diag', type:'video', videoUrl:'https://www.youtube.com/watch?v=8VvQYnzhASY', desc:''},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A March', load:'3 × 10m', type:'video', videoUrl:'', desc:''},
          {name:'A Switch', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'ASK Dribble Bleed', load:'3 × 30m', type:'video', videoUrl:'https://www.youtube.com/watch?v=olRFZioo85g', desc:''},
          {name:'50m Straights', load:'× 10 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back recovery 20s.'},
          {name:'50m Swerves', load:'× 10 @ 10s:20s', type:'desc', desc:'50m with subtle lateral weave.'},
          {name:'Speed Build Up 40m', load:'× 4 @ 85%', type:'video', videoUrl:'', desc:'Build smoothly to 85% over 40m. Walk back recovery.'},
          {name:'Straight Mungo', load:'× 3', type:'diag', key:'c_str_mungo'},
          {name:'50m Lane Changes', load:'× 4', type:'video', videoUrl:'', desc:''},
          {name:'Curved Speed Effort', load:'× 2', type:'diag', key:'c_curved'}
        ]
      },
      {
        label:'Session 3',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'Switch Pogos', load:'5 × str / 5 × diag', type:'video', videoUrl:'https://www.youtube.com/watch?v=8VvQYnzhASY', desc:''},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A March', load:'3 × 10m', type:'video', videoUrl:'', desc:''},
          {name:'A Switch', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'ASK Dribble Bleed', load:'3 × 30m', type:'video', videoUrl:'https://www.youtube.com/watch?v=olRFZioo85g', desc:''},
          {name:'50m Straights', load:'× 10 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back recovery 20s.'},
          {name:'50m Swerves', load:'× 10 @ 10s:20s', type:'desc', desc:'50m with subtle lateral weave.'},
          {name:'Speed Build Up 40m', load:'× 4 @ 90%', type:'video', videoUrl:'', desc:'Build smoothly to 90% over 40m. Walk back recovery.'},
          {name:'Straight Mungo', load:'× 3', type:'diag', key:'c_str_mungo'},
          {name:'50m Lane Changes', load:'× 6', type:'video', videoUrl:'', desc:''},
          {name:'Curved Speed Effort', load:'× 4', type:'diag', key:'c_curved'}
        ]
      }
    ]
  },
  cod:{
    label:'Phase 2 — Curvilinear & COD',
    weeks:[
      {
        label:'Session 4',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'SL Leap', load:'3 × each side', type:'desc', desc:'Single-leg lateral leap — stick the landing and hold for 1 second before next rep.'},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A Switch', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'A Triple', load:'3 × 10m', type:'video', videoUrl:'https://www.youtube.com/watch?v=NCX2aBeZn0c', desc:''},
          {name:'Lateral A Run', load:'2 × 10m ea', type:'video', videoUrl:'', desc:''},
          {name:'50m Straights', load:'× 5 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back 20s.'},
          {name:'50m Swerves', load:'× 5 @ 10s:20s', type:'desc', desc:'50m with lateral weave.'},
          {name:'Accel 10m', load:'× 4', type:'desc', desc:'Explosive 10m acceleration from standing start. Walk back each rep.'},
          {name:'5m Shuffle + 15m Accel', load:'× 2', type:'desc', desc:'Lateral shuffle 5m then drive hard into 15m acceleration.'},
          {name:'J Bend Accel 20m', load:'× 2', type:'diag', key:'c_jrun', videoUrl:'https://youtube.com/shorts/BvrDDL_r_Dk?si=EaNpxIxYNKEcXnJM', desc:'Curve into the J then extend into full acceleration over 20m.'},
          {name:'Speed Build Up 40m', load:'× 3 @ 90%', type:'video', videoUrl:'', desc:'Build smoothly to 90% over 40m. Walk back recovery.'},
          {name:'D Strafe Mungo', load:'× 2', type:'diag', key:'c_mungo'},
          {name:'Box Drill', load:'× 2', type:'diag', key:'c_boxdrill'}
        ]
      },
      {
        label:'Session 5',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'SL Leap', load:'3 × each side', type:'desc', desc:'Single-leg lateral leap — stick the landing and hold for 1 second before next rep.'},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A Switch', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'A Triple', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=NCX2aBeZn0c', desc:''},
          {name:'Lateral A Run', load:'3 × 10m ea', type:'video', videoUrl:'', desc:''},
          {name:'50m Straights', load:'× 5 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back 20s.'},
          {name:'50m Swerves', load:'× 5 @ 10s:20s', type:'desc', desc:'50m with lateral weave.'},
          {name:'Accel 10m', load:'× 4', type:'desc', desc:'Explosive 10m acceleration from standing start. Walk back each rep.'},
          {name:'5m Shuffle + 15m Accel', load:'× 4', type:'desc', desc:'Lateral shuffle 5m then drive hard into 15m acceleration.'},
          {name:'J Bend Accel 20m', load:'× 3', type:'diag', key:'c_jrun', videoUrl:'https://youtube.com/shorts/BvrDDL_r_Dk?si=EaNpxIxYNKEcXnJM', desc:'Curve into the J then extend into full acceleration over 20m.'},
          {name:'Speed Build Up 40m', load:'× 3 @ 90%', type:'video', videoUrl:'', desc:'Build smoothly to 90% over 40m. Walk back recovery.'},
          {name:'D Strafe Mungo', load:'× 3', type:'diag', key:'c_mungo'},
          {name:'Box Drill', load:'× 3', type:'diag', key:'c_boxdrill'}
        ]
      },
      {
        label:'Session 6',
        warmup:[
          {name:'Inchworms → Cobra → WG', load:'3 × each side', type:'video', videoUrl:'', desc:''},
          {name:'SL Leap', load:'3 × each side', type:'desc', desc:'Single-leg lateral leap — stick the landing and hold for 1 second before next rep.'},
          {name:'Lateral Shuffle', load:'20m each side', type:'desc', desc:'Feet shoulder-width, stay low and push off outside foot. Keep hips square.'},
          {name:'Any drilling of your choice', load:'—', type:'desc', desc:'Frisbee drilling or any movement to elevate the heart rate.'}
        ],
        main:[
          {name:'A Switch', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=N-_B2ouktG8', desc:''},
          {name:'A Triple', load:'3 × 20m', type:'video', videoUrl:'https://www.youtube.com/watch?v=NCX2aBeZn0c', desc:''},
          {name:'Lateral A Run', load:'3 × 10m ea', type:'video', videoUrl:'', desc:''},
          {name:'50m Straights', load:'× 5 @ 10s:20s', type:'desc', desc:'Run 50m at controlled pace, walk back 20s.'},
          {name:'50m Swerves', load:'× 5 @ 10s:20s', type:'desc', desc:'50m with lateral weave.'},
          {name:'Accel 10m', load:'× 4', type:'desc', desc:'Explosive 10m acceleration from standing start. Walk back each rep.'},
          {name:'5m Shuffle + 15m Accel', load:'× 4', type:'desc', desc:'Lateral shuffle 5m then drive hard into 15m acceleration.'},
          {name:'J Bend Accel 20m', load:'× 4', type:'diag', key:'c_jrun', videoUrl:'https://youtube.com/shorts/BvrDDL_r_Dk?si=EaNpxIxYNKEcXnJM', desc:'Curve into the J then extend into full acceleration over 20m.'},
          {name:'Speed Build Up 40m', load:'× 3 @ 90%', type:'video', videoUrl:'', desc:'Build smoothly to 90% over 40m. Walk back recovery.'},
          {name:'D Strafe Mungo', load:'× 4', type:'diag', key:'c_mungo'},
          {name:'Box Drill', load:'× 4', type:'diag', key:'c_boxdrill'}
        ]
      }
    ]
  }
};

var rtrPhase='linear';
var rtrWeek=0;
var rtrAccess=false;

function renderRTRCard(){
  var card=document.getElementById('rtr-card');
  if(!card)return;
  // Only show if user has RTR access or is coach
  if(!rtrAccess&&!(currentUser&&currentUser.id===COACH_UID)){
    card.style.display='none';
    return;
  }
  card.style.display='block';
  renderRTRBody();
}

function renderRTRBody(){
  var body=document.getElementById('rtr-body');
  if(!body)return;
  var phase=RTR_PHASES[rtrPhase];
  var week=phase.weeks[rtrWeek];
  // Progress dots
  var dots='<div class="rtr-progress-row">';
  ['linear','cod'].forEach(function(ph){
    RTR_PHASES[ph].weeks.forEach(function(w,wi){
      var isActive=(ph===rtrPhase&&wi===rtrWeek);
      var isDone=(ph==='linear'&&rtrPhase==='cod')||
                 (ph===rtrPhase&&wi<rtrWeek);
      dots+='<div class="rtr-prog-dot'+(isDone?' done':isActive?' active':'')+'"></div>';
    });
  });
  dots+='</div>';
  // Phase tabs
  var phaseTabs='<div class="rtr-phase-tabs">'
    +'<button class="rtr-phase-btn'+(rtrPhase==='linear'?' on':'')+'" onclick="setRTRPhase(\'linear\')">Phase 1 — Linear</button>'
    +'<button class="rtr-phase-btn'+(rtrPhase==='cod'?' on':'')+'" onclick="setRTRPhase(\'cod\')">Phase 2 — COD</button>'
    +'</div>';
  // Week tabs
  var weekTabs='<div class="rtr-week-tabs">';
  phase.weeks.forEach(function(w,i){
    weekTabs+='<button class="rtr-week-btn'+(i===rtrWeek?' on':'')+'" onclick="setRTRWeek('+i+')">'+w.label+'</button>';
  });
  weekTabs+='</div>';
  // Session content
  var content='<div class="rtr-session-body">';
  content+='<div class="rtr-section-title">Drilling &amp; Mechanics</div>';
  week.warmup.forEach(function(d,i){content+=renderRTRDrillRow(d,i+1);});
  content+='<div class="rtr-section-title" style="margin-top:14px">Main Session</div>';
  week.main.forEach(function(d,i){
    if(d.load!=='—')content+=renderRTRDrillRow(d,i+1);
  });
  content+='</div>';
  body.innerHTML=dots+phaseTabs+weekTabs+content;
}

function renderRTRDrillRow(d,num){
  var actions='';
  if(d.type==='diag'&&d.key){
    var libDrill=DRILL_LIB.find(function(x){return x.key===d.key;});
    actions+='<button class="rtr-drill-btn rtr-drill-btn-diag" onclick="openDrillModal(\''+d.key+'\')">'
      +'<svg width="9" height="9" viewBox="0 0 10 10" fill="none"><rect x="1" y="1" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.2"/></svg>DIAGRAM</button>';
    // Use drill's own videoUrl first, then fall back to DRILL_LIB
    var vidUrl=d.videoUrl!==undefined?d.videoUrl:(libDrill?libDrill.videoUrl:undefined);
    if(vidUrl){
      actions+='<button class="rtr-drill-btn rtr-drill-btn-vid" onclick="openYTPopup(\''+vidUrl.replace(/'/g,"\\'")+'\',\''+d.name.replace(/'/g,"\\'")+'\')">▶ WATCH</button>';
    } else if(vidUrl===''){
      actions+='<button class="rtr-drill-btn rtr-drill-btn-soon">▶ SOON</button>';
    }
  } else if(d.type==='video'){
    if(d.videoUrl){
      actions+='<button class="rtr-drill-btn rtr-drill-btn-vid" onclick="openYTPopup(\''+d.videoUrl.replace(/'/g,"\\'")+'\',\''+d.name.replace(/'/g,"\\'")+'\')">▶ WATCH</button>';
    } else {
      actions+='<button class="rtr-drill-btn rtr-drill-btn-soon">▶ SOON</button>';
    }
  }
  var desc=d.desc?'<div class="rtr-drill-desc">'+d.desc+'</div>':'';
  var actionsHtml=actions?'<div class="rtr-drill-actions">'+actions+'</div>':'';
  return '<div class="rtr-drill-row">'
    +'<div class="rtr-drill-num">'+num+'</div>'
    +'<div class="rtr-drill-info"><div class="rtr-drill-name">'+d.name+'</div>'+desc+actionsHtml+'</div>'
    +'<div class="rtr-drill-load">'+d.load+'</div>'
    +'</div>';
}

function setRTRPhase(ph){rtrPhase=ph;rtrWeek=0;renderRTRBody();}
function setRTRWeek(w){rtrWeek=w;renderRTRBody();}

// ── RTR ACCESS CHECK ──
async function checkRTRAccess(){
  if(!currentUser)return;
  if(currentUser.id===COACH_UID){rtrAccess=true;renderRTRCard();updateRTRButton();return;}
  try{
    var res=await sb.from('user_kv')
      .select('value').eq('user_id',currentUser.id).eq('key','rtr_access').maybeSingle();
    if(res.data&&res.data.value){
      rtrAccess=true;
      renderRTRCard();updateRTRButton();
    }
  }catch(e){}
  // Check URL for code on first load
  var params=new URLSearchParams(window.location.search);
  var urlCode=params.get('code');
  if(urlCode&&!rtrAccess){
    redeemRTRCode(urlCode.toUpperCase());
  }
}

async function redeemRTRCode(code){
  var errEl=document.getElementById('rtr-code-error');
  try{
    var res=await sb.from('rehab_codes')
      .select('id,redeemed_at').eq('code',code).maybeSingle();
    if(!res.data){if(errEl)errEl.textContent='Code not found.';return;}
    if(res.data.redeemed_at&&res.data.redeemed_by!==currentUser.id){
      if(errEl)errEl.textContent='This code has already been used.';return;
    }
    // Mark redeemed
    await sb.from('rehab_codes').update({
      redeemed_at:new Date().toISOString(),
      redeemed_by:currentUser.id
    }).eq('id',res.data.id);
    // Store access on user_kv
    await sb.from('user_kv').upsert({
      user_id:currentUser.id,key:'rtr_access',value:'rtr',
      updated_at:new Date().toISOString()
    },{onConflict:'user_id,key'});
    rtrAccess=true;
    renderRTRCard();updateRTRButton();
    // Clean URL
    var url=new URL(window.location.href);
    url.searchParams.delete('code');
    url.searchParams.delete('rtr');
    window.history.replaceState({},'',url.toString());
    switchTab('sc',null);
  }catch(e){if(errEl)errEl.textContent='Something went wrong. Try again.';}
}

function renderRTRLocked(){
  var body=document.getElementById('rtr-body');
  if(!body)return;
  body.innerHTML='<div class="rtr-locked">'
    +'<div class="rtr-locked-icon">🔒</div>'
    +'<div class="rtr-locked-title">Enter your access code</div>'
    +'<div class="rtr-locked-sub">Your coach will send you a personalised link or code to unlock this protocol.</div>'
    +'<div class="rtr-code-input-wrap">'
    +'<input class="rtr-code-input" id="rtr-code-input" type="text" placeholder="RTR-XXXXXX" maxlength="12" autocomplete="off" autocorrect="off" spellcheck="false">'
    +'<button class="rtr-code-btn" onclick="redeemRTRCodeFromInput()">UNLOCK</button>'
    +'</div>'
    +'<div class="rtr-code-error" id="rtr-code-error"></div>'
    +'</div>';
}

