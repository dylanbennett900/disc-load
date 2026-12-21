// ── STATE ──
var ctx="international", sType="game", uid=10, drid=0;
var chartMetric="hsr";

// ── SESSION DATA ──
function makeGame(lbl,pts,lvl,date){
  var b=BM[lvl],pp=b.pp;
  return{id:uid++,label:lbl,type:"game",lvl:lvl,pts:pts,date:date||'',
    dist:Math.round(pts*pp.dist),hsr:Math.round(pts*pp.hsr),vhsr:Math.round(pts*pp.vhsr),
    acc:Math.round(pts*pp.acc),hacc:Math.round(pts*pp.hacc),dec:Math.round(pts*pp.dec),
    hdec:Math.round(pts*pp.hdec),acl:Math.round(pts*pp.acl),dur:+(pts*pp.dur).toFixed(1)};
}
function getDrillType(dk){
  if(DRILLS[dk])return DRILLS[dk].inputType||'mins';
  if(COND_DRILLS[dk])return'reps';
  if(MAS_DRILLS[dk])return MAS_DRILLS[dk].inputType||'mas';
  if(CAMP_BLOCKS[dk])return'blocks';
  return'mins';
}
function drillLoad(dk,val1,val2){
  if(DRILLS[dk]){
    var d=DRILLS[dk];
    if(d.inputType==='points'){
      var pp=BM[ctx]?BM[ctx].pp:BM.international.pp;
      var pts=val1;
      return{dk:dk,inputType:'points',pts:pts,durMin:+(pts*pp.dur).toFixed(1),
        dist:Math.round(pts*pp.dist),hsr:Math.round(pts*pp.hsr),vhsr:Math.round(pts*pp.vhsr),
        acc:Math.round(pts*pp.acc),hacc:Math.round(pts*pp.hacc),
        dec:Math.round(pts*pp.dec),hdec:Math.round(pts*pp.hdec),acl:Math.round(pts*pp.acl)};
    }
    return{dk:dk,inputType:'mins',durMin:val1,
      dist:Math.round(val1*d.dist_pm),hsr:Math.round(val1*d.hsr_pm),vhsr:Math.round(val1*d.vhsr_pm),
      // dec:acc ratios from Match Database v2 training periods (Break Mark/AP ~0.2, 4v4 ~0.45)
      acc:Math.round(val1*d.acc_pm),hacc:Math.round(val1*(d.hacc_pm!=null?d.hacc_pm:d.acc_pm*.2)),
      dec:Math.round(val1*(d.dec_pm!=null?d.dec_pm:d.acc_pm*(d.low?.2:.45))),hdec:Math.round(val1*(d.hdec_pm!=null?d.hdec_pm:d.acc_pm*(d.low?.05:.1))),
      acl:Math.round(val1*d.dist_pm*.18)};
  }
  if(COND_DRILLS[dk]){
    var c=COND_DRILLS[dk],r=val1;
    return{dk:dk,inputType:'reps',reps:r,durMin:+(r*(c.dur||0.5)).toFixed(1),
      dist:Math.round(r*c.dist),hsr:Math.round(r*c.hsr),vhsr:Math.round(r*c.vhsr),
      acc:Math.round(r*c.acc),hacc:Math.round(r*c.hacc),
      dec:Math.round(r*c.dec),hdec:Math.round(r*c.hdec),acl:Math.round(r*c.acl)};
  }
  if(MAS_DRILLS[dk]){
    var m=MAS_DRILLS[dk];
    if(m.inputType==='reps_fixed'){
      var reps=val1,totalDist=reps*m.distPerRep;
      return{dk:dk,inputType:'reps_fixed',reps:reps,durMin:+(totalDist/200).toFixed(1),
        dist:Math.round(totalDist),hsr:Math.round(totalDist*m.hsr_ratio),vhsr:0,
        acc:Math.round(reps*m.acc_per_rep),hacc:Math.round(reps*m.hacc_per_rep),
        dec:Math.round(reps*m.dec_per_rep),hdec:Math.round(reps*m.hdec_per_rep),
        acl:Math.round(reps*m.acl_per_rep)};
    }
    var reps2=val1,distPerRep=val2||50,totalDist2=reps2*distPerRep;
    return{dk:dk,inputType:'mas',reps:reps2,distPerRep:distPerRep,durMin:+(totalDist2/200).toFixed(1),
      dist:Math.round(totalDist2),hsr:Math.round(totalDist2*m.hsr_ratio),
      vhsr:Math.round(totalDist2*m.vhsr_ratio),
      acc:Math.round(totalDist2/100*m.acc_per100),hacc:Math.round(totalDist2/100*m.acc_per100*.3),
      dec:Math.round(totalDist2/100*m.acc_per100*.55),hdec:Math.round(totalDist2/100*m.acc_per100*.16),
      acl:Math.round(totalDist2*.18)};
  }
  if(CAMP_BLOCKS[dk]){
    var cb=CAMP_BLOCKS[dk],b=val1;
    return{dk:dk,inputType:'blocks',blocks:b,durMin:b*cb.dur,
      dist:Math.round(b*cb.dist),hsr:Math.round(b*cb.hsr),vhsr:Math.round(b*cb.vhsr),
      acc:Math.round(b*cb.acc),hacc:Math.round(b*cb.hacc),
      dec:Math.round(b*cb.dec),hdec:Math.round(b*cb.hdec),acl:Math.round(b*cb.acl)};
  }
  return{dk:dk,inputType:'mins',durMin:val1,dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,acl:0};
}
function makeTraining(lbl,drillArr,date){
  var tot={dist:0,hsr:0,vhsr:0,acc:0,hacc:0,dec:0,hdec:0,acl:0,dur:0};
  drillArr.forEach(function(d){
    var l=drillLoad(d.dk,d.val1,d.val2);
    tot.dist+=l.dist;tot.hsr+=l.hsr;tot.vhsr+=l.vhsr;
    tot.acc+=l.acc;tot.hacc+=l.hacc;tot.dec+=l.dec;tot.hdec+=l.hdec;tot.acl+=l.acl;tot.dur+=l.durMin;
  });
  return Object.assign({id:uid++,label:lbl,type:"training",src:"real",drills:drillArr,date:date||''},tot);
}

