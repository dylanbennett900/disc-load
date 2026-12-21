// ── SESSION CLASSIFICATION + GYM SCHEDULING ──

function classifyRunningSession(s) {
  if (!s) return null;
  if (s.type === 'game') return 'team';
  var dist = Math.max(s.dist || 0, 1);
  var hsr  = s.hsr  || 0;
  var vhsr = s.vhsr || 0;
  var acc  = s.acc  || 0;
  var acl  = s.acl  || 0;

  // Extensive: speed / MAS focus — GPS thresholds
  if (vhsr > 250 || hsr > 1100 || (hsr / dist > 0.22 && vhsr / dist > 0.07))
    return 'extensive';

  // Intensive: accel focus — acc OR AL threshold
  if (acc > 65 || acl > 1800)
    return 'intensive';

  // Drill composition fallback for app-calculated values
  if (s.drills && s.drills.length) {
    var masKeys   = ['m_mas','m_straight','m_swerve','m_100otm'];
    var accelKeys = ['c_boxdrill','c_mungo','c_shuttles','c_jrun','c_zdrill',
                     'c_shortaccel','c_ndrill','c_speedgrid','m_604020'];
    var speedKeys = ['c_speedbuild','c_butterfly','c_curved','c_offset'];
    var masCount = 0, accelCount = 0, speedCount = 0;
    s.drills.forEach(function(d) {
      if (masKeys.indexOf(d.dk)   >= 0) masCount++;
      if (accelKeys.indexOf(d.dk) >= 0) accelCount++;
      if (speedKeys.indexOf(d.dk) >= 0) speedCount++;
    });
    if (masCount > 0)             return 'extensive';
    if (accelCount > speedCount)  return 'intensive';
    if (speedCount > 0)           return 'extensive';
  }

  return 'team';
}

function getGymSchedule(days, band) {
  var isTaper = (band === 'low');
  var placements = {};

  var classified = days.map(function(day) {
    if (!day.sessions.length) return null;
    var types = day.sessions.map(classifyRunningSession);
    if (types.indexOf('extensive') >= 0) return 'extensive';
    if (types.indexOf('intensive') >= 0) return 'intensive';
    return 'team';
  });

  var INTENTS = {
    'FB Pwr':       'Open the week — explosive, quality over load.',
    'LB Pwr':       'Mid-week — pairs with team training.',
    'LB Str':       'Close the week — always last, never before a speed session.',
    'GD -2 Pwr Up': 'Two days out — activation only. Protect the legs.'
  };

  // ── TAPER ──
  if (isTaper) {
    var fbDay = -1;
    for (var i = 0; i < 7; i++) { if (classified[i] === 'extensive') { fbDay = i; break; } }
    if (fbDay < 0) { for (var i = 0; i < 7; i++) { if (classified[i] !== null) { fbDay = i; break; } } }
    if (fbDay < 0) fbDay = 0;
    placements[fbDay] = { session: 'FB Pwr', intent: INTENTS['FB Pwr'] };

    var tEl = document.getElementById('tourn-date');
    if (tEl && tEl.value) {
      var tourn = new Date(tEl.value);
      var diff  = Math.round((tourn - getSelectedRange().start) / 86400000);
      var gd2   = diff - 2;
      if (gd2 >= 0 && gd2 < 7 && gd2 !== fbDay)
        placements[gd2] = { session: 'GD -2 Pwr Up', intent: INTENTS['GD -2 Pwr Up'] };
    }
    return placements;
  }

  // ── STANDARD WEEK ──
  var hasAny = classified.some(function(c) { return c !== null; });

  if (!hasAny) {
    placements[0] = { session: 'FB Pwr', intent: INTENTS['FB Pwr'] };
    placements[2] = { session: 'LB Pwr', intent: INTENTS['LB Pwr'] };
    placements[4] = { session: 'LB Str', intent: INTENTS['LB Str'] };
    return placements;
  }

  var pickDay = function(preferType, excluded, fromEnd) {
    for (var i = 0; i < 7; i++) {
      if (excluded.indexOf(i) < 0 && classified[i] === preferType) return i;
    }
    if (fromEnd) {
      for (var i = 6; i >= 0; i--) { if (excluded.indexOf(i) < 0) return i; }
    } else {
      for (var i = 0; i < 7; i++) { if (excluded.indexOf(i) < 0) return i; }
    }
    return 0;
  };

  var taken = [];
  var fbDay    = pickDay('extensive', taken, false); taken.push(fbDay);
  var lbPwrDay = pickDay('team',      taken, false); taken.push(lbPwrDay);
  var lbStrDay = pickDay('intensive', taken, true);  taken.push(lbStrDay);

  // Cap LB Str at Saturday (day 5) — avoid Sunday which leaves 0 days before Monday FB Pwr
  if(lbStrDay===6){
    var sat=5;
    if(taken.indexOf(sat)<0){lbStrDay=sat;taken[taken.length-1]=sat;}
  }

  // Sort chronologically — FB Pwr first, LB Str last
  var ordered      = [fbDay, lbPwrDay, lbStrDay].sort(function(a, b) { return a - b; });
  var sessionOrder = ['FB Pwr', 'LB Pwr', 'LB Str'];
  ordered.forEach(function(day, i) {
    placements[day] = { session: sessionOrder[i], intent: INTENTS[sessionOrder[i]] };
  });

  // OFC: High or Moderate weeks — attach to gym day with lowest running acl
  // High: suggest session 1 or 3; Moderate: suggest session 2 or 4
  if (band === 'high' || band === 'moderate') {
    var gymKeys = Object.keys(placements).map(Number);
    var minLoad = Infinity, ofcDay = gymKeys[0];
    gymKeys.forEach(function(gd) {
      var load = days[gd].sessions.reduce(function(sum, ss) { return sum + (ss.acl || 0); }, 0);
      if (load < minLoad) { minLoad = load; ofcDay = gd; }
    });
    // Pick session suggestion based on band: high→1or3, moderate→2or4
    var ofcSuggestions = band === 'high' ? [0, 2] : [1, 3]; // 0-indexed into OFC_SESSIONS
    var weekSeed = days[0] ? days[0].date.getDate() : 0;
    placements[ofcDay].ofc = true;
    placements[ofcDay].ofcSession = OFC_SESSIONS[ofcSuggestions[weekSeed % 2]];
  }

  return placements;
}

function getRecoveryPlacement(days, gymPlacements) {
  var srState = recoveryStates[srDateKey()];
  if (!srState || srState === 'good') return null;

  var today    = new Date();
  var todayIdx = -1;
  days.forEach(function(day, i) {
    if (day.date.toDateString() === today.toDateString()) todayIdx = i;
  });
  if (todayIdx < 0) return null;

  for (var i = todayIdx; i < 7; i++) {
    var hasGym = gymPlacements.hasOwnProperty(i);
    var hasPM  = days[i].sessions.length > 0;
    if (hasGym && !hasPM) return { dayIdx: i, slot: 'pm' };
    if (!hasGym)          return { dayIdx: i, slot: 'am'  };
  }
  return null;
}

function getRecoveryOption(srState, dayIdx, days, dateStr) {
  var proto = RECOVERY_PROTOCOLS[srState];
  if (!proto) return null;
  var load = (days[dayIdx] && days[dayIdx].sessions)
    ? days[dayIdx].sessions.reduce(function(sum, ss) { return sum + (ss.acl || 0); }, 0)
    : 0;
  var isHighLoad = load > 2000;
  var opts = proto.options.filter(function(opt) {
    if (!isHighLoad) return true;
    var l = opt.toLowerCase();
    return l.indexOf('flush run') < 0 && l.indexOf('flush walk') < 0;
  });
  var seed  = dateStr ? parseInt(dateStr.slice(-2), 10) : 0;
  return { label: proto.label, color: proto.color, option: opts[seed % opts.length] };
}

function renderWeekCalendar(){
  var el=document.getElementById("week-calendar");
  if(!el)return;
  var range=getSelectedRange(),wkStart2=range.start;
  var dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  var today=new Date();

  var ICO={
    disc:   '<svg width="11" height="11" viewBox="0 0 14 14" fill="none" style="display:block;flex-shrink:0"><ellipse cx="7" cy="9.5" rx="5.5" ry="2.2" stroke="currentColor" stroke-width="1.4"/><path d="M1.5 9.5Q3.5 4.5 7 4Q10.5 4.5 12.5 9.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/></svg>',
    pulse:  '<svg width="11" height="11" viewBox="0 0 14 14" fill="none" style="display:block;flex-shrink:0"><polyline points="1,7 4,7 5.5,3.5 7.5,10.5 9,7 13,7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>',
    barbell:'<svg width="11" height="11" viewBox="0 0 14 14" fill="none" style="display:block;flex-shrink:0"><line x1="2" y1="7" x2="12" y2="7" stroke="currentColor" stroke-width="1.5"/><rect x="4.5" y="4.2" width="5" height="5.6" rx="1" stroke="currentColor" stroke-width="1.4"/><rect x=".5" y="5" width="2" height="4" rx=".6" fill="currentColor"/><rect x="11.5" y="5" width="2" height="4" rx=".6" fill="currentColor"/></svg>',
    wave:   '<svg width="11" height="11" viewBox="0 0 14 14" fill="none" style="display:block;flex-shrink:0"><path d="M1 9Q2.5 7 4 9Q5.5 11 7 9Q8.5 7 10 9Q11.5 11 13 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M1 6Q2.5 4 4 6Q5.5 8 7 6Q8.5 4 10 6Q11.5 8 13 6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none" opacity=".3"/></svg>'
  };
  function sIco(s){return s.type==='game'?ICO.disc:ICO.pulse;}

  // Build day data
  var days=[];
  for(var d=0;d<7;d++){
    var dayDate=new Date(wkStart2);
    dayDate.setDate(wkStart2.getDate()+d);
    var daySessions=sessions.filter(function(s){
      if(!s.date)return false;
      var sd=new Date(s.date);
      return sd.toDateString()===dayDate.toDateString();
    });
    days.push({date:dayDate,sessions:daySessions});
  }
  var undated=sessions.filter(function(s){return!s.date&&isCurrentWeekSelected();});
  var band=getCurrentBand();
  var gymPlacements=getGymSchedule(days,band);
  var srState=recoveryStates[srDateKey()];
  var recPlacement=(srState&&srState!=='good')?getRecoveryPlacement(days,gymPlacements):null;
  var wn=selectedWeek?selectedWeek.wn:("W"+isoWeek(new Date())+" '"+String(isoYear(new Date())).slice(2));
  var hasSessions=weekSessions().length>0||undated.length>0;

  // Recovery pill class by srState
  function recPillClass(state){
    if(state==='fatigued')return 'cal-pill cal-pill-recovery-fatigued';
    if(state==='sore')return 'cal-pill cal-pill-recovery-sore';
    return 'cal-pill cal-pill-recovery-both';
  }

  // ── WEEK LABEL ──
  var html="<div style='font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;"
    +"color:var(--t3);margin-bottom:8px;font-family:var(--display)'>"+wn+" \u2014 Week View</div>";

  // ── ROWS ──
  html+="<div class='cal-week'>";
  days.forEach(function(day,i){
    var isToday=day.date.toDateString()===today.toDateString();
    var isSel=calSelectedDay===i;
    var gp=gymPlacements[i];
    var isRecAM=recPlacement&&recPlacement.dayIdx===i&&recPlacement.slot==='am';
    var isRecPM=recPlacement&&recPlacement.dayIdx===i&&recPlacement.slot==='pm';
    var dateStr=day.date.toISOString().split('T')[0];

    var rowCls="cal-row"+(isToday?" is-today":"")+(isSel?" is-expanded":"");
    html+="<div class='"+rowCls+"' onclick='calSelectDay("+i+")'>"
      +"<div class='cal-row-day'>"
      +"<div class='cal-row-dayname'>"+dayNames[i]+"</div>"
      +"<div class='cal-row-date'>"+day.date.getDate()+"</div>"
      +"</div>"
      +"<div class='cal-row-pills'>";

    // Gym pill
    if(gp){
      html+="<span class='cal-pill cal-pill-gym'>"+ICO.barbell+gp.session+"</span>";
    }
    // Recovery AM pill
    if(isRecAM&&srState){
      var proto=RECOVERY_PROTOCOLS[srState];
      if(proto)html+="<span class='"+recPillClass(srState)+"'>"+ICO.wave+proto.label+"</span>";
    }
    // Session pills (PM)
    if(day.sessions.length){
      day.sessions.forEach(function(s){
        var ig=s.type==='game';
        var lbl=s.label||(ig?'Game':'Training');
        var cls=ig?'cal-pill cal-pill-game':'cal-pill cal-pill-training';
        html+="<span class='"+cls+"'>"+sIco(s)+lbl+"</span>";
      });
    }
    // Recovery PM pill
    if(isRecPM&&srState){
      var proto=RECOVERY_PROTOCOLS[srState];
      if(proto)html+="<span class='"+recPillClass(srState)+"'>"+ICO.wave+proto.label+"</span>";
    }
    // Rest indicator
    if(!gp&&!day.sessions.length&&!isRecAM&&!isRecPM){
      html+="<span class='cal-pill cal-pill-rest'>Rest</span>";
    }

    html+="</div></div>"; // end pills + row

    // Expanded detail drawer
    if(isSel){
      var expandCls="cal-expand"+(isToday?" is-today-expand":"");
      html+="<div class='"+expandCls+"'>";

      // AM slot
      html+="<div class='cal-slot'><div class='cal-slot-row'>"
        +"<div class='cal-slot-label'>AM</div>"
        +"<div class='cal-slot-content'>";
      if(isRecAM){
        var ro=getRecoveryOption(srState,i,days,dateStr);
        if(ro){
          html+="<div class='cal-recovery'>"
            +"<span class='cal-ico' style='color:"+ro.color+";margin-top:1px'>"+ICO.wave+"</span>"
            +"<div style='flex:1;min-width:0'>"
            +"<div class='cal-recovery-lbl' style='color:"+ro.color+"'>Recovery \u2014 "+ro.label+"</div>"
            +"<div class='cal-recovery-tip'>"+ro.option+"</div>"
            +"</div></div>";
        }
      } else if(gp){
        html+="<div class='cal-gym-card'>"
          +"<span class='cal-ico' style='color:var(--green);margin-top:1px'>"+ICO.barbell+"</span>"
          +"<div style='flex:1;min-width:0'>"
          +"<div class='cal-gym-name'>"+gp.session+"</div>"
          +"<div class='cal-gym-intent'>"+gp.intent+"</div>"
          +(gp.ofc
            ?"<div class='cal-gym-ofc-tap' onclick='openOFCSheetTo(\""+(gp.ofcSession?gp.ofcSession.num:'01')+"\")'>+ OFC: "+(gp.ofcSession?gp.ofcSession.title:'Session')+" <svg width=\'8\' height=\'8\' viewBox=\'0 0 8 8\' fill=\'none\'><path d=\'M2 4h4M4 2l2 2-2 2\' stroke=\'currentColor\' stroke-width=\'1.2\' stroke-linecap=\'round\'/></svg></div>"
            :"")
          +"</div></div>";
      } else {
        html+="<div class='cal-empty-pm'>\u2014</div>";
      }
      html+="</div></div></div>";

      // PM slot
      html+="<div class='cal-slot'><div class='cal-slot-row'>"
        +"<div class='cal-slot-label'>PM</div>"
        +"<div class='cal-slot-content'>";
      if(day.sessions.length){
        day.sessions.forEach(function(s){
          var ig=s.type==='game';
          html+="<div class='cal-session' onclick='editSession("+s.id+")'>"
            +"<span class='cal-ico' style='color:"+(ig?"var(--cyan)":"var(--green)")+"'>"+sIco(s)+"</span>"
            +"<div class='cal-session-body'>"
            +"<div class='cal-session-name'>"+(s.label||(ig?"Game":"Training"))+"</div>"
            +"<div class='cal-session-stats'>HSR <b>"+s.hsr+"m</b>"
            +(s.vhsr>0?" \xb7 VHSR <b>"+s.vhsr+"m</b>":"")
            +(ig?" \xb7 <b>"+s.pts+"pts</b>":"")
            +"</div></div></div>";
        });
      }
      if(isRecPM){
        var ro2=getRecoveryOption(srState,i,days,dateStr);
        if(ro2){
          html+="<div class='"+(day.sessions.length?"cal-recovery-inline":"cal-recovery")+"'>"
            +"<span class='cal-ico' style='color:"+ro2.color+";margin-top:1px'>"+ICO.wave+"</span>"
            +"<div style='flex:1;min-width:0'>"
            +"<div class='cal-recovery-lbl' style='color:"+ro2.color+"'>Recovery \u2014 "+ro2.label+"</div>"
            +"<div class='cal-recovery-tip'>"+ro2.option+"</div>"
            +"</div></div>";
        }
      }
      if(!day.sessions.length&&!isRecPM){
        html+="<div class='cal-empty-pm'>\u2014</div>";
      }
      html+="</div></div></div>";
      html+="</div>"; // end cal-expand
    }
  });
  html+="</div>"; // end cal-week

  // Unscheduled sessions
  if(undated.length){
    html+="<div class='cal-unscheduled'><div class='cal-unscheduled-title'>Unscheduled this week</div>"
      +undated.map(function(s){
        var ig=s.type==='game';
        return "<div class='cal-unsession'>"
          +"<span class='cal-ico' style='color:"+(ig?"var(--cyan)":"var(--green)")+"'>"+(ig?ICO.disc:ICO.pulse)+"</span>"
          +"<span style='font-size:11px;font-weight:700;flex:1;color:var(--t)'>"+(s.label||"Session")+"</span>"
          +"<span style='font-size:10px;color:var(--t3)'>HSR <b style='color:var(--green)'>"+s.hsr+"m</b></span>"
          +"<button class='btnedit' onclick='editSession("+s.id+")' style='margin-left:6px'>Edit</button>"
          +"</div>";
      }).join("")
      +"<div style='font-size:9px;color:var(--t4);margin-top:6px'>Add a date to place sessions on the calendar.</div>"
      +"</div>";
  }
  if(!hasSessions){
    html+="<div style='font-size:11px;color:var(--t3);padding:4px 2px 12px'>No sessions logged for "
      +wn+". Log one in the Sessions tab.</div>";
  }

  el.innerHTML=html;
}

function calSelectDay(idx){
  // Toggle: tap same row again to collapse
  calSelectedDay=(calSelectedDay===idx)?-1:idx;
  renderWeekCalendar();
}

