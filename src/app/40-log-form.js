// ── FORM CONTROLS ──
var formOpen=false;
function toggleForm(){
  formOpen=!formOpen;
  document.getElementById("aform").style.display=formOpen?"block":"none";
  document.getElementById("btnadd").textContent=formOpen?"Cancel":"+ Add";
  if(formOpen&&sType==="training"&&!document.getElementById("drill-rows").children.length)addDrillRow();
}
function setType(t){
  sType=t;
  document.getElementById("tb-game").className="tbtn"+(t==="game"?" on":"");
  document.getElementById("tb-training").className="tbtn"+(t==="training"?" on":"");
  document.getElementById("fw-game").style.display=t==="game"?"block":"none";
  document.getElementById("fw-training").style.display=t==="training"?"block":"none";
  var fb=document.getElementById("tb-fc");if(fb)fb.className="tbtn"+(t==="fc"?" on":"");
  var fw=document.getElementById("fw-fc");if(fw)fw.style.display=t==="fc"?"block":"none";
  var rb=document.getElementById("tb-rtr");if(rb)rb.className="tbtn"+(t==="rtr"?" on":"");
  var cbt=document.getElementById("tb-camp");if(cbt)cbt.className="tbtn"+(t==="camp"?" on":"");
  var cw=document.getElementById("fw-camp");if(cw)cw.style.display=t==="camp"?"block":"none";
  if(t==="camp"){var dc=document.getElementById("fdate-camp");if(dc&&!dc.value)dc.value=srDateKey();renderCampForm();}
  var rw=document.getElementById("fw-rtr");if(rw)rw.style.display=t==="rtr"?"block":"none";
  if(t==="rtr"){if(rtrLogIdx===null)rtrLogIdx=rtrNextIdx();var dr=document.getElementById("fdate-rtr");if(dr&&!dr.value)dr.value=srDateKey();renderRTRLogForm();}
  if(t==="training"&&!document.getElementById("drill-rows").children.length)addDrillRow();
  if(t==="fc"){if(!fcPhase)fcPhase=dbspPhase||'p1';var de=document.getElementById("fdate-fc");if(de&&!de.value)de.value=srDateKey();renderFCForm();}
}
// ── F&C session logging from the Log Session form ──
var fcPhase=null,fcSess='speed',_fcRows=null;
function fcAccess(){return (currentUser&&currentUser.id===COACH_UID)||(typeof canAccess==='function'&&canAccess('ai_prescription'));}
function updateFCButton(){var b=document.getElementById('tb-fc');if(b){var ok=fcAccess();b.style.display=ok?'':'none';if(!ok&&sType==='fc')setType('training');}updateRTRButton();}
// ── RTR session logging (one press, like F&C). Only for players with return-to-run access ──
var rtrLogIdx=null;
function rtrLogAccess(){return !!(currentUser&&(currentUser.id===COACH_UID||rtrAccess));}
function updateRTRButton(){var b=document.getElementById('tb-rtr');if(!b)return;var ok=rtrLogAccess();b.style.display=ok?'':'none';if(!ok&&sType==='rtr')setType('training');}
function rtrLogList(){var out=[];['linear','cod'].forEach(function(ph){(RTR_PHASES[ph]?RTR_PHASES[ph].weeks:[]).forEach(function(w){out.push({ph:ph,s:w})})});return out;}
function rtrNextIdx(){
  var list=rtrLogList(),done=-1;
  sessions.forEach(function(x){var m=/^RTR Session (\d+)/.exec(x.label||'');if(m)done=Math.max(done,parseInt(m[1])-1)});
  return Math.min(list.length-1,done+1);
}
// RTR drill -> app drill key. Mechanics drills fold into the warm-up/drilling minutes.
var RTR_MAP=[[/^50m Straights/,'r_straight'],[/^50m Swerves/,'r_swerve'],[/^50m Lane Changes/,'r_swerve'],[/^Speed Build Up/,'r_speedbuild'],
  [/Mungo/,'c_mungo'],[/^Curved Speed/,'r_curved'],[/^Accel 10m/,'c_shortaccel'],[/Shuffle \+ 15m Accel/,'c_shortaccel'],[/^J Bend/,'c_jrun'],[/^Box Drill/,'c_boxdrill']];
function rtrRows(s){
  var rows=[{dk:'r_warm',val1:1,txt:'Warm-up + mechanics drilling · 15 min'}];
  (s.main||[]).forEach(function(d){
    var m=/^×\s*(\d+)/.exec(d.load||'');if(!m)return;
    var hit=RTR_MAP.find(function(x){return x[0].test(d.name)});if(!hit)return;
    rows.push({dk:hit[1],val1:parseInt(m[1]),txt:d.name+' '+d.load});
  });
  return rows;
}
function renderRTRLogForm(){
  var list=rtrLogList();
  document.getElementById('rtr-log-sess').innerHTML=list.map(function(x,i){return '<button class="dbsp-phase-btn'+(i===rtrLogIdx?' on':'')+'" style="flex:1 0 30%" onclick="rtrLogIdx='+i+';renderRTRLogForm()">'+x.s.label.replace('Session ','S')+(x.ph==='cod'?' · COD':'')+'</button>'}).join('');
  var cur=list[rtrLogIdx];if(!cur){document.getElementById('rtr-log-rows').innerHTML='';return;}
  var rows=rtrRows(cur.s),t={dist:0,hsr:0,vhsr:0,dec:0,dur:0};
  rows.forEach(function(r){var l=drillLoad(r.dk,r.val1,r.val2);t.dist+=l.dist;t.hsr+=l.hsr;t.vhsr+=l.vhsr;t.dec+=l.dec||0;t.dur+=l.durMin;});
  document.getElementById('rtr-log-rows').innerHTML=rows.map(function(r){return "<div style='padding:7px 0;border-bottom:1px solid var(--bd);font-size:13px'>"+escHtml(r.txt)+"</div>"}).join('');
  document.getElementById('rtr-log-prev').innerHTML='Estimated load: <b>'+Math.round(t.dist)+'m</b> total · <b>'+Math.round(t.hsr)+'m</b> HSR · <b>'+Math.round(t.vhsr)+'m</b> VHSR · '+Math.round(t.dec)+' decels · ~'+Math.round(t.dur)+' min';
}
// F&C checklist: every drill can be unticked (didn't do it) and its reps/minutes changed. Used when logging and when editing a logged F&C session.
function fcUnit(r){return /^(warmup|drilling)$/.test(r.dk)?'min':'reps'}
function fcRowName(r){return /^(warmup|drilling)$/.test(r.dk)?r.txt.replace(/ · \d+ min$/,''):r.txt.replace(/ · \d+ reps$/,'')}
function fcChecklistHtml(rows,pfx,cb){
  var inp='padding:5px 6px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:14px;font-weight:700;text-align:center';
  return rows.map(function(r,i){
    var on=r.mas?r.on!==false:r.on!==false;
    return "<div style='padding:7px 0;border-bottom:1px solid var(--bd);font-size:13px;display:flex;align-items:center;gap:8px;flex-wrap:wrap'>"
      +"<label style='flex:1;min-width:140px;display:flex;gap:8px;align-items:center'><input type='checkbox' id='"+pfx+"on"+i+"' "+(on?'checked':'')+" onchange='"+cb+"' style='width:18px;height:18px;flex:0 0 auto;accent-color:var(--green)'>"+escHtml(fcRowName(r))+"</label>"
      +"<input type='number' id='"+pfx+"v"+i+"' min='1' max='99' value='"+r.val1+"' oninput='"+cb+"' style='width:52px;"+inp+"'><span style='font-size:11px;color:var(--t3);min-width:26px'>"+fcUnit(r)+"</span>"
      +(r.mas?"<input type='number' id='"+pfx+"d"+i+"' min='30' max='150' value='"+r.val2+"' oninput='"+cb+"' style='width:58px;"+inp+"'><span style='font-size:11px;color:var(--t3)'>m/rep</span>":"")
      +"</div>";
  }).join('')+"<div style='font-size:11px;color:var(--t3);margin-top:6px'>Untick anything you didn't do.</div>";
}
function fcChecklistRead(rows,pfx){
  return rows.map(function(r,i){
    var on=document.getElementById(pfx+'on'+i);if(on&&!on.checked)return null;
    var v=document.getElementById(pfx+'v'+i),d=document.getElementById(pfx+'d'+i);
    var v1=v?Math.max(1,Math.min(99,parseInt(v.value)||r.val1)):r.val1;
    var v2=r.mas?(d?Math.max(30,Math.min(150,parseInt(d.value)||r.val2)):r.val2):r.val2;
    var o={dk:r.dk,val1:v1,txt:fcRowName(r)};if(v2!==undefined)o.val2=v2;if(r.mas)o.mas=true;return o;
  }).filter(Boolean);
}
function fcLoadText(rows){var t={dist:0,hsr:0,vhsr:0,dur:0};
  rows.forEach(function(r){var l=drillLoad(r.dk,r.val1,r.val2);t.dist+=l.dist;t.hsr+=l.hsr;t.vhsr+=l.vhsr;t.dur+=l.durMin;});
  return rows.length?'Estimated load: <b>'+Math.round(t.dist)+'m</b> total · <b>'+Math.round(t.hsr)+'m</b> HSR · <b>'+Math.round(t.vhsr)+'m</b> VHSR · ~'+Math.round(t.dur)+' min':'Nothing ticked';}
function renderFCForm(){
  var prog=dbspProgram(),tk=dbspTeamKey(),isCoach=currentUser&&currentUser.id===COACH_UID;
  document.getElementById('fc-prog').innerHTML=isCoach
    ?'Program: '+Object.keys(TEAM_PROGRAMS).map(function(k){return '<button class="dbsp-phase-btn'+(k===tk?' on':'')+'" style="flex:0 0 auto;padding:4px 9px;margin-left:4px" onclick="dbspCoachTeam=\''+k+'\';renderFCForm();if(typeof renderDBSPBody===\'function\')renderDBSPBody()">'+TEAM_PROGRAMS[k].label+'</button>'}).join('')
    :(tk?TEAM_PROGRAMS[tk].label+' program':'');
  document.getElementById('fc-phase').innerHTML=['p1','p2','p3'].map(function(p,i){return '<button class="dbsp-phase-btn'+(fcPhase===p?' on':'')+'" onclick="fcPhase=\''+p+'\';renderFCForm()">Phase '+(i+1)+'</button>'}).join('');
  document.getElementById('fc-sess').innerHTML=[['speed','Speed Day'],['accel','Acceleration Day']].map(function(o){return '<button class="dbsp-phase-btn'+(fcSess===o[0]?' on':'')+'" onclick="fcSess=\''+o[0]+'\';renderFCForm()">'+o[1]+'</button>'}).join('');
  var sess=prog[fcPhase]&&prog[fcPhase][fcSess];
  if(!sess){document.getElementById('fc-rows').innerHTML='';return;}
  _fcRows=dbspBuildLog(sess);
  document.getElementById('fc-rows').innerHTML=fcChecklistHtml(_fcRows,'fcl-','fcPreview()');
  fcPreview();
}
function fcRowsFinal(){return _fcRows?fcChecklistRead(_fcRows,'fcl-'):[];}
function fcPreview(){var el=document.getElementById('fc-prev');if(el)el.innerHTML=fcLoadText(fcRowsFinal());}
function drillInputHtml(dk){
  var t=getDrillType(dk);
  if(t==='points')return'<input type="number" class="di1" value="6" min="1" max="25" oninput="updatePreview()"><span class="dmin">pts</span>';
  if(t==='reps')return'<input type="number" class="di1" value="8" min="1" max="50" oninput="updatePreview()"><span class="dmin">reps</span>';
  if(t==='blocks')return'<input type="number" class="di1" value="2" min="1" max="2" oninput="updatePreview()"><span class="dmin">blocks</span>';
  if(t==='reps_fixed')return'<input type="number" class="di1" value="3" min="1" max="20" oninput="updatePreview()"><span class="dmin">reps</span>';
  if(t==='mas')return'<input type="number" class="di1" value="16" min="1" max="60" oninput="updatePreview()"><span class="dmin">×</span><input type="number" class="di2" value="85" min="10" max="400" oninput="updatePreview()" style="width:50px"><span class="dmin">m</span>';
  return'<input type="number" class="di1" value="20" min="1" max="180" oninput="updatePreview()"><span class="dmin">min</span>';
}
function updateDrillRow(id){
  var row=document.getElementById(id);if(!row)return;
  var dk=row.querySelector('select').value;
  row.querySelector('.drill-inputs').innerHTML=drillInputHtml(dk);updatePreview();
}
function addDrillRow(){
  var id="dr"+(drid++),div=document.createElement("div");
  div.className="drill-row";div.id=id;
  var defaultDk=Object.keys(DRILLS)[0];
  div.innerHTML='<select onchange="updateDrillRow(\''+id+'\')">'+DRILL_OPTS+'</select>'
    +'<div class="drill-inputs">'+drillInputHtml(defaultDk)+'</div>'
    +'<button class="btnx" onclick="rmDrillRow(\''+id+'\')">×</button>';
  document.getElementById("drill-rows").appendChild(div);updatePreview();
}
function rmDrillRow(id){var el=document.getElementById(id);if(el)el.parentNode.removeChild(el);updatePreview();}
function getDrillRows(){
  var r=[];
  document.getElementById("drill-rows").querySelectorAll(".drill-row").forEach(function(row){
    var dk=row.querySelector("select").value;
    var di1=row.querySelector(".di1"),di2=row.querySelector(".di2");
    var v1=parseInt(di1?di1.value:0)||0,v2=parseInt(di2?di2.value:0)||0;
    if(v1>0)r.push({dk:dk,val1:v1,val2:v2||undefined});
  });
  return r;
}
function updatePreview(){
  var rows=getDrillRows(),prev=document.getElementById("drill-preview");
  if(!rows.length){prev.style.display="none";return;}
  var tot={dist:0,hsr:0,vhsr:0,dur:0};
  rows.forEach(function(r){var l=drillLoad(r.dk,r.val1,r.val2);tot.dist+=l.dist;tot.hsr+=l.hsr;tot.vhsr+=l.vhsr;tot.dur+=l.durMin;});
  prev.style.display="block";
  prev.innerHTML="<b style='color:var(--t2)'>Total: </b>"+Math.round(tot.dur)+"min · "
    +"Dist <b style='color:var(--cyan)'>"+tot.dist+"m</b> · "
    +"HSR <b style='color:var(--green)'>"+tot.hsr+"m</b> · "
    +"VHSR <b style='color:var(--amber)'>"+tot.vhsr+"m</b>";
}

// ── Training camp logging: 1 or 2 days, one session per day, scaled by blocks done ──
var campLen=2,campBlocks=[[true,true],[true,true]];
function setCampLen(n){campLen=n;document.querySelectorAll('#camp-len .dbsp-phase-btn').forEach(function(b){b.classList.toggle('on',+b.dataset.len===n)});renderCampForm();}
function campDate(i){var v=document.getElementById('fdate-camp').value;if(!v)return'';var d=new Date(v+'T00:00:00');d.setDate(d.getDate()+i);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function toggleCampBlock(day,b){campBlocks[day][b]=!campBlocks[day][b];renderCampForm();}
function campDays(){var out=[];for(var i=0;i<campLen;i++){var n=campBlocks[i].filter(Boolean).length;if(n)out.push({i:i,dk:'camp_d'+(i+1),blocks:n,date:campDate(i)});}return out;}
function renderCampForm(){
  var el=document.getElementById('camp-rows');if(!el)return;
  var dn=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],h='';
  for(var i=0;i<campLen;i++){
    var dt=campDate(i),dl=dt?dn[new Date(dt+'T00:00:00').getDay()]+' '+dt.slice(8)+'/'+dt.slice(5,7):'';
    h+='<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><div style="width:92px;font-size:12px;font-weight:700;color:var(--t2)">Day '+(i+1)+(dl?' <span style="font-weight:400;color:var(--t3)">'+dl+'</span>':'')+'</div>';
    for(var b=0;b<2;b++){var on=campBlocks[i][b];
      h+='<button onclick="toggleCampBlock('+i+','+b+')" style="padding:6px 12px;border-radius:7px;font-size:11px;font-weight:700;border:1.5px solid '+(on?'var(--green)':'var(--bd2)')+';background:'+(on?'rgba(5,150,105,.12)':'transparent')+';color:'+(on?'var(--green)':'var(--t3)')+'">'+(on?'✓ ':'')+'Block '+(b+1)+'</button>';}
    h+='</div>';
  }
  el.innerHTML=h;
  var t={dist:0,hsr:0,vhsr:0,acc:0,dur:0},ds=campDays();
  ds.forEach(function(d){var l=drillLoad(d.dk,d.blocks);t.dist+=l.dist;t.hsr+=l.hsr;t.vhsr+=l.vhsr;t.acc+=l.acc;t.dur+=l.durMin;});
  document.getElementById('camp-prev').innerHTML=ds.length?'<b style="color:var(--t2)">'+(ds.length>1?'Camp total':'Total')+': </b>'+Math.round(t.dur/60*10)/10+' h · Dist <b style="color:var(--cyan)">'+(t.dist/1000).toFixed(1)+' km</b> · HSR <b style="color:var(--green)">'+t.hsr+' m</b> · VHSR <b style="color:var(--amber)">'+t.vhsr+' m</b> · Accels <b style="color:var(--purple)">'+t.acc+'</b>'+(ds.length>1?'<div style="margin-top:4px;color:var(--t3)">Logged as one session per day</div>':''):'Tick at least one block';
}
async function addCamp(){
  var ds=campDays();if(!ds.length){showSave('error','Tick at least one block');return;}
  if(!document.getElementById('fdate-camp').value){showSave('error','Pick a start date');return;}
  var lbl=document.getElementById('flabel-camp').value.trim()||'Training camp',made=[];
  ds.forEach(function(d){
    var s=makeTraining(lbl+(campLen>1?' · Day '+(d.i+1):''),[{dk:d.dk,val1:d.blocks}],d.date);
    sessions.push(s);made.push(s);
  });
  document.getElementById('flabel-camp').value='';campBlocks=[[true,true],[true,true]];
  toggleForm();renderAll();
  for(var k=0;k<made.length;k++)await saveSession(made[k]);
}
async function addSession(){
  if(sType==="camp")return addCamp();
  var newSession;
  if(sType==="game"){
    var lbl=document.getElementById("flabel").value.trim();
    var pts=parseInt(document.getElementById("fpts").value);
    var lvl=document.getElementById("flevel").value;
    var date=document.getElementById("fdate-game").value;
    newSession=makeGame(lbl||(BM[lvl].label+" ("+pts+"pts)"),pts,lvl,date);
    document.getElementById("flabel").value="";document.getElementById("fdate-game").value="";
  } else if(sType==="rtr"){
    var rl=rtrLogList()[rtrLogIdx],rr=rl?rtrRows(rl.s):[];
    if(!rl||!rr.length)return;
    newSession=makeTraining('RTR '+rl.s.label,rr,document.getElementById("fdate-rtr").value);
    rtrLogIdx=null;
  } else if(sType==="fc"){
    var fs=dbspProgram()[fcPhase]&&dbspProgram()[fcPhase][fcSess];var fr=fcRowsFinal();
    if(!fs)return;if(!fr.length){showSave('error','Tick at least one drill');return;}
    newSession=makeTraining(fs.label,fr,document.getElementById("fdate-fc").value);
  } else {
    var lbl2=document.getElementById("flabel-tr").value.trim();
    var date2=document.getElementById("fdate-tr").value;
    var rows=getDrillRows();if(!rows.length)return;
    newSession=makeTraining(lbl2||"Training session",rows,date2);
    document.getElementById("flabel-tr").value="";document.getElementById("fdate-tr").value="";
    document.getElementById("drill-rows").innerHTML="";
    document.getElementById("drill-preview").style.display="none";
  }
  sessions.push(newSession);toggleForm();renderAll();
  await saveSession(newSession);
}

// ── CONFIRM DELETE ──
var _pendingDeleteId=null;
function removeSession(id){
  var s=sessions.find(function(x){return x.id===id;});if(!s)return;
  _pendingDeleteId=id;
  document.getElementById("confirm-msg").textContent=(s.label||(s.type==="game"?"Game":"Training session"));
  document.getElementById("confirm-modal").style.display="flex";
}
function closeConfirm(){_pendingDeleteId=null;document.getElementById("confirm-modal").style.display="none";}
async function confirmDelete(){
  var id=_pendingDeleteId;closeConfirm();if(!id)return;
  var s=sessions.find(function(x){return x.id===id;});
  sessions=sessions.filter(function(x){return x.id!==id;});
  renderAll();
  if(s&&s._dbId)await deleteSession(s._dbId);
}

// ── EDIT SESSION ──
var _editId=null;
// Editing a logged F&C session: the full program session as a checklist, ticked for what was logged
var _editFcRows=null;
function fcTemplateFor(label){
  var progs=[dbspProgram()].concat(Object.keys(TEAM_PROGRAMS).map(function(k){return TEAM_PROGRAMS[k].sessions}));
  for(var i=0;i<progs.length;i++)for(var ph in progs[i]){var P=progs[i][ph];
    for(var t of ['speed','accel'])if(P&&P[t]&&P[t].label===label)return P[t];}
  return null;
}
function fcEditRows(s){
  var tpl=fcTemplateFor(s.label),stored=(s.drills||[]).slice(),used={};
  var rows=(tpl?dbspBuildLog(tpl):[]).map(function(r){
    var name=fcRowName(r),idx=stored.findIndex(function(d,i){return !used[i]&&d.dk===r.dk&&(!d.txt||d.txt===name)});
    var o=Object.assign({},r);
    if(idx>=0){used[idx]=1;o.on=true;o.val1=stored[idx].val1;if(stored[idx].val2!==undefined)o.val2=stored[idx].val2;}else o.on=false;
    return o;});
  stored.forEach(function(d,i){if(!used[i])rows.push({dk:d.dk,val1:d.val1,val2:d.val2,mas:!!d.mas,on:true,
    txt:d.txt||((DRILLS[d.dk]&&DRILLS[d.dk].label)||d.dk)});});
  return rows;
}
function editSession(id){
  var s=sessions.find(function(x){return x.id===id;});if(!s)return;
  _editId=id;var ig=s.type==="game",html="";_editFcRows=null;
  if(!ig&&isFcLabel(s.label)){
    _editFcRows=fcEditRows(s);
    html="<div style='font-family:var(--display);font-size:16px;font-weight:800;margin-bottom:8px'>"+escHtml(s.label)+"</div>"
      +"<div class='ff' style='margin-bottom:12px'><label>Date</label><input type='date' id='edit-date' value='"+(s.date||'')+"' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'></div>"
      +fcChecklistHtml(_editFcRows,'fce-','fcEditPreview()')
      +"<div id='fce-prev' style='margin-top:10px;padding:9px 12px;border-radius:var(--radius-sm);background:var(--sf3);border:1px solid var(--bd2);font-size:11px;color:var(--t2)'></div>";
    document.getElementById("edit-body").innerHTML=html;
    document.getElementById("edit-modal").style.display="flex";
    fcEditPreview();return;
  }
  if(ig){
    html+="<div class='ff' style='margin-bottom:10px'><label>Label</label><input type='text' id='edit-label' value='"+escHtml(s.label||'')+"' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'></div>"
      +"<div class='ff' style='margin-bottom:10px'><label>Date</label><input type='date' id='edit-date' value='"+(s.date||'')+"' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'></div>"
      +"<div class='ff' style='margin-bottom:10px'><label>Level</label><select id='edit-level' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'>"
      +"<option value='international'"+(s.lvl==='international'?' selected':'')+">International</option>"
      +"<option value='domestic'"+(s.lvl==='domestic'?' selected':'')+">Domestic</option></select></div>"
      +"<div class='ff'><label>Points played: <span class='rv' id='edit-pts-v'>"+(s.pts||12)+"</span></label>"
      +"<input type='range' min='1' max='25' value='"+(s.pts||12)+"' id='edit-pts' oninput=\"document.getElementById('edit-pts-v').textContent=this.value\" style='width:100%;accent-color:var(--green);margin-top:3px'></div>";
  } else {
    html+="<div class='ff' style='margin-bottom:10px'><label>Label</label><input type='text' id='edit-label' value='"+escHtml(s.label||'')+"' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'></div>"
      +"<div class='ff' style='margin-bottom:12px'><label>Date</label><input type='date' id='edit-date' value='"+(s.date||'')+"' style='width:100%;padding:8px 10px;border-radius:7px;border:1.5px solid var(--bd2);background:var(--sf2);color:var(--t);font-size:13px'></div>"
      +"<div style='font-size:9px;color:var(--t3);letter-spacing:.8px;text-transform:uppercase;margin-bottom:7px;font-weight:700'>Drills</div>"
      +"<div id='edit-drill-rows'></div>"
      +"<button onclick='addEditDrillRow()' style='margin-top:7px;padding:5px 12px;border-radius:7px;border:1.5px solid var(--bd2);background:transparent;color:var(--t2);font-size:11px;font-weight:700'>+ Add drill</button>"
      +"<div id='edit-drill-preview' style='margin-top:10px;padding:9px 12px;border-radius:var(--radius-sm);background:var(--sf3);border:1px solid var(--bd2);font-size:10px;color:var(--t2);display:none'></div>";
  }
  document.getElementById("edit-body").innerHTML=html;
  document.getElementById("edit-modal").style.display="flex";
  if(!ig&&s.drills){
    var edrid=0;
    s.drills.forEach(function(d){
      var rid="edr"+(edrid++),div=document.createElement("div");
      div.className="drill-row";div.id=rid;
      div.innerHTML='<select onchange="updateEditPreview()">'+DRILL_OPTS+'</select>'
        +'<div class="drill-inputs">'+drillInputHtml(d.dk)+'</div>'
        +'<button class="btnx" onclick="rmEditDrillRow(\''+rid+'\')">×</button>';
      document.getElementById("edit-drill-rows").appendChild(div);
      div.querySelector("select").value=d.dk;updateEditDrillRow(rid,d);
    });
    updateEditPreview();
  }
}
var _editDrid=100;
function addEditDrillRow(){
  var id="edr"+(_editDrid++),div=document.createElement("div");
  div.className="drill-row";div.id=id;
  var defaultDk=Object.keys(DRILLS)[0];
  div.innerHTML='<select onchange="updateEditDrillRowSel(\''+id+'\')">'+DRILL_OPTS+'</select>'
    +'<div class="drill-inputs">'+drillInputHtml(defaultDk)+'</div>'
    +'<button class="btnx" onclick="rmEditDrillRow(\''+id+'\')">×</button>';
  document.getElementById("edit-drill-rows").appendChild(div);updateEditPreview();
}
function updateEditDrillRow(rid,d){
  var row=document.getElementById(rid);if(!row)return;
  var inputWrap=row.querySelector(".drill-inputs");
  inputWrap.innerHTML=drillInputHtml(d.dk);
  var di1=row.querySelector(".di1"),di2=row.querySelector(".di2");
  if(di1)di1.value=d.val1||d.durMin||1;
  if(di2&&d.val2)di2.value=d.val2;
  updateEditPreview();
}
function updateEditDrillRowSel(rid){
  var row=document.getElementById(rid);if(!row)return;
  var dk=row.querySelector("select").value;
  row.querySelector(".drill-inputs").innerHTML=drillInputHtml(dk);updateEditPreview();
}
function rmEditDrillRow(id){var el=document.getElementById(id);if(el)el.parentNode.removeChild(el);updateEditPreview();}
function getEditDrillRows(){
  var r=[],container=document.getElementById("edit-drill-rows");if(!container)return r;
  container.querySelectorAll(".drill-row").forEach(function(row){
    var dk=row.querySelector("select").value;
    var di1=row.querySelector(".di1"),di2=row.querySelector(".di2");
    var v1=parseInt(di1?di1.value:0)||0,v2=parseInt(di2?di2.value:0)||0;
    if(v1>0)r.push({dk:dk,val1:v1,val2:v2||undefined});
  });
  return r;
}
function updateEditPreview(){
  var rows=getEditDrillRows(),prev=document.getElementById("edit-drill-preview");
  if(!prev||!rows.length){if(prev)prev.style.display="none";return;}
  var tot={dist:0,hsr:0,vhsr:0,dur:0};
  rows.forEach(function(r){var l=drillLoad(r.dk,r.val1,r.val2);tot.dist+=l.dist;tot.hsr+=l.hsr;tot.vhsr+=l.vhsr;tot.dur+=l.durMin;});
  prev.style.display="block";
  prev.innerHTML="<b style='color:var(--t2)'>Total: </b>"+Math.round(tot.dur)+"min · Dist <b style='color:var(--cyan)'>"+tot.dist+"m</b> · HSR <b style='color:var(--green)'>"+tot.hsr+"m</b> · VHSR <b style='color:var(--amber)'>"+tot.vhsr+"m</b>";
}
function escHtml(s){return s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');}
function fcEditPreview(){var el=document.getElementById('fce-prev');if(el&&_editFcRows)el.innerHTML=fcLoadText(fcChecklistRead(_editFcRows,'fce-'));}
function closeEdit(){_editFcRows=null;_editId=null;document.getElementById("edit-modal").style.display="none";}
async function saveEdit(){
  var s=sessions.find(function(x){return x.id===_editId;});if(!s){closeEdit();return;}
  if(_editFcRows){
    var fr=fcChecklistRead(_editFcRows,'fce-');
    if(!fr.length){var rid=s.id;closeEdit();removeSession(rid);return;} // nothing ticked = delete the log (asks first)
    s.date=document.getElementById("edit-date").value||s.date;
    s.drills=fr;
    var ft={dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,acl:0,dur:0};
    fr.forEach(function(d){var l=drillLoad(d.dk,d.val1,d.val2);ft.dist+=l.dist;ft.hsr+=l.hsr;ft.vhsr+=l.vhsr;ft.acc+=l.acc;ft.hacc+=l.hacc;ft.dec+=l.dec;ft.hdec+=l.hdec;ft.acl+=l.acl;ft.dur+=l.durMin;});
    Object.assign(s,ft);
  } else {
  s.label=document.getElementById("edit-label").value.trim()||s.label;
  s.date=document.getElementById("edit-date").value;
  if(s.type==="game"){
    var newLvl=document.getElementById("edit-level").value;
    var newPts=parseInt(document.getElementById("edit-pts").value);
    var pp=BM[newLvl].pp;
    s.lvl=newLvl;s.pts=newPts;
    s.dist=Math.round(newPts*pp.dist);s.hsr=Math.round(newPts*pp.hsr);
    s.vhsr=Math.round(newPts*pp.vhsr);s.acc=Math.round(newPts*pp.acc);
    s.hacc=Math.round(newPts*pp.hacc);s.dec=Math.round(newPts*pp.dec);
    s.hdec=Math.round(newPts*pp.hdec);s.acl=Math.round(newPts*pp.acl);
    s.dur=+(newPts*pp.dur).toFixed(1);
  } else {
    var newDrills=getEditDrillRows();
    if(newDrills.length){
      s.drills=newDrills;
      var tot={dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,acl:0,dur:0};
      newDrills.forEach(function(d){var l=drillLoad(d.dk,d.val1,d.val2);tot.dist+=l.dist;tot.hsr+=l.hsr;tot.vhsr+=l.vhsr;tot.acc+=l.acc;tot.hacc+=l.hacc;tot.dec+=l.dec;tot.hdec+=l.hdec;tot.acl+=l.acl;tot.dur+=l.durMin;});
      Object.assign(s,tot);
    }
  }
  }
  closeEdit();renderAll();if(typeof renderHomeV2==='function')renderHomeV2();
  if(SUPABASE_READY&&currentUser&&s._dbId){
    showSave("saving","Saving…");
    var res=await sb.from("sessions").update({data:s,label:s.label}).eq("id",s._dbId);
    if(res.error)showSave("error","Save failed");else showSave("saved","Saved ✓");
  }
}

// ── SELF-REPORT / RECOVERY ──
function srDateKey(){ var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }

function toggleSelfReport(){
  srPanelOpen=!srPanelOpen;
  var panel=document.getElementById('self-report-panel');
  if(!panel)return;
  if(srPanelOpen){panel.style.display='block';renderSRPanel();}
  else{panel.style.display='none';}
  renderSRButton();
}
function setSelfReportState(state){
  recoveryStates[srDateKey()]=state;
  renderSRPanel();renderSRButton();renderWeekCalendar();persistRecoveryStates();
}
function clearSRState(){
  delete recoveryStates[srDateKey()];
  renderSRPanel();renderSRButton();renderWeekCalendar();persistRecoveryStates();
}
function persistRecoveryStates(){
  if(!currentUser||!SUPABASE_READY)return;
  sb.from('user_kv').upsert({user_id:currentUser.id,key:'recovery_states',value:JSON.stringify(recoveryStates)},{onConflict:'user_id,key'});
}
function setRecoveryState(dateStr,state){
  if(state===null){delete recoveryStates[dateStr];}
  else{recoveryStates[dateStr]=state;}
  renderWeekCalendar();persistRecoveryStates();
}
function renderSRButton(){
  var btn=document.getElementById('sr-trigger-btn');
  if(!btn)return;
  var state=recoveryStates[srDateKey()];
  var wc=state?RECOVERY_PROTOCOLS[state].color:'var(--cyan)';
  var label=state?RECOVERY_PROTOCOLS[state].label+' <span style="font-size:9px;opacity:.7">\u2713 checked in</span>':'How are you pulling up? <span class="ci-dot"></span>';
  if(state){
    var p=RECOVERY_PROTOCOLS[state];
    btn.style.cssText='flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border-radius:20px;font-size:12px;font-weight:800;font-family:var(--display);letter-spacing:.5px;transition:all .18s;cursor:pointer;border:1.5px solid '+p.color+';color:'+p.color+';background:'+p.color+'12;box-shadow:0 2px 8px '+p.color+'30;';
  } else {
    btn.style.cssText='flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 16px;border-radius:20px;font-size:12px;font-weight:800;font-family:var(--display);letter-spacing:.5px;transition:all .18s;cursor:pointer;border:1.5px solid var(--cyan);color:var(--cyan);background:transparent;box-shadow:0 2px 8px rgba(2,132,199,0.12);';
  }
  var svg='<svg width="14" height="14" viewBox="0 0 14 14" fill="none" style="display:inline-block;vertical-align:-2px;flex-shrink:0"><path d="M1 9Q2.5 7 4 9Q5.5 11 7 9Q8.5 7 10 9Q11.5 11 13 9" stroke="'+wc+'" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M1 6Q2.5 4 4 6Q5.5 8 7 6Q8.5 4 10 6Q11.5 8 13 6" stroke="'+wc+'" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".4"/></svg>';
  btn.innerHTML=svg+label;
}
// ── DAILY CHECK-IN (feeling + sleep + niggles + note) ──
var CI_AREAS=['Hamstring','Quad','Calf','Groin / adductor','Hip','Knee','Ankle','Foot','Lower back','Shoulder','Other'];
var CI_SLEEP=[{v:5.5,l:'<6'},{v:6,l:'6'},{v:7,l:'7'},{v:8,l:'8'},{v:9,l:'9+'}];
var checkins={},ciDraft=null,ciEditing=false,ciSaving=false;
function ciToday(){return checkins[srDateKey()]||null}
function ciEsc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
async function loadCheckins(){
  if(!currentUser||!SUPABASE_READY)return;
  try{
    var since=new Date();since.setDate(since.getDate()-30);
    var res=await sb.from('athlete_checkins').select('date,feeling,sleep_hrs,niggles,note').eq('user_id',currentUser.id).gte('date',since.toISOString().slice(0,10));
    checkins={};(res.data||[]).forEach(function(r){checkins[r.date]=r;recoveryStates[r.date]=r.feeling;});
  }catch(e){}
}
function ciStart(){
  var t=ciToday();
  ciDraft=t?{feeling:t.feeling,sleep_hrs:t.sleep_hrs!=null?+t.sleep_hrs:null,niggles:JSON.parse(JSON.stringify(t.niggles||[])),hasNig:(t.niggles||[]).length>0,note:t.note||''}
           :{feeling:recoveryStates[srDateKey()]||null,sleep_hrs:null,niggles:[],hasNig:null,note:''};
}
function ciSet(k,v){if(!ciDraft)ciStart();ciDraft[k]=v;if(k==='hasNig'){if(v&&!ciDraft.niggles.length)ciDraft.niggles.push({area:null,side:null,sev:3});if(!v)ciDraft.niggles=[];}renderSRPanel();}
function ciNig(i,k,v){ciDraft.niggles[i][k]=v;if(k!=='sev')renderSRPanel();else{var el=document.getElementById('ci-sev-'+i);if(el)el.textContent=v+'/10';}}
function ciAddNig(){ciDraft.niggles.push({area:null,side:null,sev:3});renderSRPanel();}
function ciDelNig(i){ciDraft.niggles.splice(i,1);if(!ciDraft.niggles.length)ciDraft.hasNig=false;renderSRPanel();}
function ciEdit(){ciEditing=true;ciStart();renderSRPanel();}
async function saveCheckin(){
  if(!ciDraft||!ciDraft.feeling||ciSaving)return;
  var nig=(ciDraft.niggles||[]).filter(function(n){return n.area});
  var row={date:srDateKey(),feeling:ciDraft.feeling,sleep_hrs:ciDraft.sleep_hrs,niggles:nig.map(function(n){return{area:n.area,side:n.side||null,sev:+n.sev||0}}),note:(ciDraft.note||'').trim().slice(0,500)||null};
  recoveryStates[row.date]=row.feeling;
  if(currentUser&&SUPABASE_READY){
    ciSaving=true;renderSRPanel();
    var res=await sb.from('athlete_checkins').upsert(Object.assign({user_id:currentUser.id,updated_at:new Date().toISOString()},row),{onConflict:'user_id,date'});
    ciSaving=false;
    if(res.error){showSave('error','Check-in not saved');renderSRPanel();return;}
    persistRecoveryStates();
  }
  checkins[row.date]=row;ciEditing=false;ciDraft=null;
  showSave('saved','Checked in ✓');
  renderSRPanel();renderSRButton();renderWeekCalendar();if(typeof renderHomeV2==='function')renderHomeV2();
}
function ciSummary(t){
  var tags=[];
  if(t.sleep_hrs!=null)tags.push('<span class="ci-tag">Sleep '+(+t.sleep_hrs<6?'<6':+t.sleep_hrs>=9?'9+':+t.sleep_hrs)+'h</span>');
  (t.niggles||[]).forEach(function(n){tags.push('<span class="ci-tag warn">'+ciEsc((n.side&&n.side!=='both'?n.side.toUpperCase()+' ':n.side==='both'?'Both ':'')+n.area)+' '+n.sev+'/10</span>')});
  if(!(t.niggles||[]).length)tags.push('<span class="ci-tag">No niggles</span>');
  return '<div class="ci-sum">'+tags.join('')+'</div>'+(t.note?'<div style="font-size:11.5px;color:var(--t2);margin-bottom:8px">“'+ciEsc(t.note)+'”</div>':'');
}
function renderSRPanel(){
  var inner=document.getElementById('sr-panel-inner');
  if(!inner)return;
  var t=ciToday(),state=t?t.feeling:recoveryStates[srDateKey()];
  var panel=document.querySelector('.sr-panel');
  if(panel){panel.style.borderColor=state&&!ciEditing?RECOVERY_PROTOCOLS[state].color+'44':'rgba(2,132,199,0.2)';}
  if(state&&!ciEditing&&(t||!currentUser)){
    var proto=RECOVERY_PROTOCOLS[state];
    inner.innerHTML="<div class='sr-confirmed'>"
      +"<div style='width:8px;height:8px;border-radius:50%;background:"+proto.color+";flex-shrink:0'></div>"
      +"<span style='font-weight:700;color:"+proto.color+"'>"+proto.label+"</span>"
      +"<span style='color:var(--t3)'>— "+proto.desc+"</span>"
      +"</div>"
      +(t?ciSummary(t):'')
      +"<div class='sr-protocol'>"+proto.options.map(function(o,i){
        return "<div class='sr-protocol-opt'><span class='sr-protocol-num' style='color:"+proto.color+"'>"+(i+1)+"</span><span>"+o+"</span></div>";
      }).join('')+"</div>"
      +"<button class='sr-change-btn' onclick='ciEdit()'>↺ edit today's check-in</button>";
    return;
  }
  if(!ciDraft)ciStart();
  var d=ciDraft,h='';
  h+="<div class='ci-sec'>How are you pulling up?</div><div class='sr-state-btns'>"+Object.keys(RECOVERY_PROTOCOLS).map(function(k){
      var p=RECOVERY_PROTOCOLS[k],on=d.feeling===k;
      return "<button class='sr-state-btn"+(on?" on":"")+"' style='border-color:"+p.color+";color:"+p.color+";"+(on?"background:"+p.color+";":"")+"' onclick='ciSet(\"feeling\",\""+k+"\")'>"
        +"<span class='sr-btn-label'>"+p.label+"</span><span class='sr-btn-desc'>"+p.btnDesc+"</span></button>";
    }).join('')+"</div>";
  h+="<div class='ci-sec'>Sleep last night (hrs)</div><div class='ci-chips'>"+CI_SLEEP.map(function(o){
      return "<button class='ci-chip"+(d.sleep_hrs===o.v?" on":"")+"' onclick='ciSet(\"sleep_hrs\","+(d.sleep_hrs===o.v?"null":o.v)+")'>"+o.l+"</button>"}).join('')+"</div>";
  h+="<div class='ci-sec'>Any niggles?</div><div class='ci-chips'>"
    +"<button class='ci-chip"+(d.hasNig===false?" on":"")+"' onclick='ciSet(\"hasNig\",false)'>No</button>"
    +"<button class='ci-chip"+(d.hasNig===true?" on":"")+"' onclick='ciSet(\"hasNig\",true)'>Yes</button></div>";
  if(d.hasNig){
    d.niggles.forEach(function(n,i){
      h+="<div class='ci-nig'><div class='ci-nig-top'><span>Niggle "+(i+1)+"</span><button class='ci-nig-x' onclick='ciDelNig("+i+")' aria-label='Remove'>&times;</button></div>"
        +"<div class='ci-chips'>"+CI_AREAS.map(function(a){return "<button class='ci-chip sm"+(n.area===a?" on":"")+"' onclick='ciNig("+i+",\"area\",\""+a+"\")'>"+a+"</button>"}).join('')+"</div>"
        +"<div class='ci-chips' style='margin-top:8px'>"+[['l','Left'],['r','Right'],['both','Both']].map(function(o){return "<button class='ci-chip sm"+(n.side===o[0]?" on":"")+"' onclick='ciNig("+i+",\"side\",\""+o[0]+"\")'>"+o[1]+"</button>"}).join('')+"</div>"
        +"<div class='ci-sev'><span style='font-size:11px;color:var(--t3)'>How much is it bothering you?</span></div>"
        +"<div class='ci-sev'><input type='range' min='0' max='10' step='1' value='"+(n.sev||0)+"' oninput='ciNig("+i+",\"sev\",+this.value)'><b id='ci-sev-"+i+"'>"+(n.sev||0)+"/10</b></div></div>";
    });
    h+="<button class='sr-change-btn' style='margin-top:8px' onclick='ciAddNig()'>+ add another niggle</button>";
  }
  h+="<div class='ci-sec'>Anything else? <span style='text-transform:none;letter-spacing:0;font-weight:500'>(optional)</span></div>"
    +"<textarea class='ci-note' maxlength='500' placeholder='e.g. big week at work, travelling Friday' oninput='ciDraft.note=this.value'>"+ciEsc(d.note)+"</textarea>";
  var missingArea=d.hasNig&&d.niggles.some(function(n){return !n.area});
  h+="<button class='ci-save' "+(!d.feeling||missingArea||ciSaving?"disabled":"")+" onclick='saveCheckin()'>"+(ciSaving?"Saving…":ciEditing?"Update check-in":"Check in")+"</button>";
  h+="<div class='ci-msg'>"+(!d.feeling?"Pick how you're pulling up to check in.":missingArea?"Pick where the niggle is.":!currentUser?"Sign in to save your check-ins.":"")+"</div>";
  if(ciEditing)h+="<div style='text-align:center'><button class='sr-change-btn' onclick='ciEditing=false;ciDraft=null;renderSRPanel()'>cancel</button></div>";
  inner.innerHTML=h;
}

