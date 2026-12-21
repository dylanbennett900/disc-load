// ── AI PRESCRIPTION ──
async function getAIPrescription(){
  if(!canAccess('ai_prescription')){showUpgradeModal('ai_prescription');return;}
  var btn=document.getElementById("ai-prescribe-btn");
  var output=document.getElementById("ai-prescription-output");
  btn.disabled=true;
  btn.innerHTML='<div class="ai-spinner"></div>Getting prescription…';
  output.innerHTML='<div class="ai-loading"><div class="ai-spinner"></div>Analysing your week…</div>';

  var T=weekTotals(),G=weeklyTarget(),band=getCurrentBand(),wo=getWeeksOut();
  var metrics=[
    {k:'hsr',l:'HSR'},{k:'vhsr',l:'VHSR'},{k:'dist',l:'Total Distance'},
    {k:'acc',l:'Accels'},{k:'hacc',l:'Hard Accels'},{k:'dec',l:'Decels'},
    {k:'hdec',l:'Hard Decels'},{k:'acl',l:'Accel Load'}
  ];
  var metricStr=metrics.map(function(m){
    var pct=Math.round((T[m.k]/Math.max(G[m.k],1))*100);
    var gap=Math.round(G[m.k]-T[m.k]);
    return m.l+": "+T[m.k]+" / "+G[m.k]+" ("+pct+"%, gap: "+(gap>0?"+":"")+gap+")";
  }).join("\n");

  // Pre-compute metric gating in JS and pass explicit drill restrictions to the model
  var hsrPct  = Math.round((T.hsr  / Math.max(G.hsr,  1)) * 100);
  var vhsrPct = Math.round((T.vhsr / Math.max(G.vhsr, 1)) * 100);
  var accPct  = Math.round((T.acc  / Math.max(G.acc,  1)) * 100);

  var drillRules = "\n\nDRILL RESTRICTIONS — computed from this athlete's data. You MUST follow these exactly:\n";
  drillRules += "- HSR at "  + hsrPct  + "% → " + (hsrPct  >= 100 ? "DO NOT prescribe MAS. HSR target is met." : "MAS is appropriate to top up HSR.") + "\n";
  drillRules += "- VHSR at " + vhsrPct + "% → " + (vhsrPct >= 120 ? "DO NOT prescribe any speed work. VHSR has exceeded the hard ceiling." : vhsrPct >= 100 ? "DO NOT prescribe Speed Build Ups, Butterfly Speed Efforts, or Curved Sprints. VHSR target is met." : "Speed Build Ups are appropriate to top up VHSR.") + "\n";
  drillRules += "- Accels at " + accPct + "% → " + (accPct  >= 100 ? "DO NOT prescribe Box Drill, D Strafe Mungo, or Ground Shuttles. Accels target is met." : "Box Drill and accel drills are appropriate to top up Accels.") + "\n";
  drillRules += "Only prescribe a drill if its line above explicitly says it is appropriate.";

  var userMsg="Week band: "+band+"\nWeeks to tournament: "+wo+"\nContext level: "+ctx+"\n\nMetrics (actual / target):\n"+metricStr+drillRules;

  try{
    var sessionRes=await sb.auth.getSession();
    var token=sessionRes.data&&sessionRes.data.session?sessionRes.data.session.access_token:'';
    if(!token){throw new Error('Please sign in to get a prescription.');}
    var edgeFnUrl=SUPABASE_URL+"/functions/v1/ai-prescription";
    var res=await fetch(edgeFnUrl,{
      method:"POST",
      headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"apikey":SUPABASE_ANON_KEY},
      body:JSON.stringify({message:userMsg,system:COACHING_BRIEF})
    });
    if(!res.ok){
      var err=await res.json();
      // If gated server-side, prompt upgrade
      if(res.status===403){
        showUpgradeModal('ai_prescription');
        output.innerHTML='';
        btn.disabled=false;
        btn.innerHTML='<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="white" stroke-width="1.5"/><path d="M5 7l1.5 1.5L9.5 5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Get Prescription';
        return;
      }
      throw new Error(err.error||"Edge Function error");
    }
    var data=await res.json();
    var text=data.text;
    var html=text
      .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
      .split("\n\n").map(function(p){return"<p style='margin-bottom:8px'>"+p.replace(/\n/g,"<br>")+"</p>";}).join("");
    html=injectDrillIcons(html);
    output.innerHTML="<div class='ai-result'>"+html+"</div>";
  }catch(e){
    output.innerHTML="<div class='ai-error'><strong>Prescription unavailable:</strong> "+e.message+"</div>";
  }
  btn.disabled=false;
  btn.innerHTML='<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><circle cx="7" cy="7" r="5.5" stroke="white" stroke-width="1.5"/><path d="M5 7l1.5 1.5L9.5 5" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg> Get Prescription';
}


