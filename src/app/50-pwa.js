// ── SERVICE WORKER + PWA ──
// Global install modal state — shared between banner + modal
var pwaDeferredPrompt = null;
var pwaIsStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
var pwaIsIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
var pwaIsAndroid = /android/i.test(navigator.userAgent);

function openInstallModal(){
  if(pwaIsStandalone) return; // already installed
  var iosSteps = document.getElementById('install-steps-ios');
  var androidSteps = document.getElementById('install-steps-android');
  var otherSteps = document.getElementById('install-steps-other');
  var nativeBtn = document.getElementById('install-native-btn');
  var badge = document.getElementById('install-platform-badge');
  if(iosSteps) iosSteps.style.display = 'none';
  if(androidSteps) androidSteps.style.display = 'none';
  if(otherSteps) otherSteps.style.display = 'none';
  if(pwaIsIOS){
    if(iosSteps) iosSteps.style.display = '';
    if(badge) badge.textContent = 'iPhone / Safari';
    if(nativeBtn) nativeBtn.style.display = 'none';
  } else if(pwaIsAndroid){
    if(androidSteps) androidSteps.style.display = '';
    if(badge) badge.textContent = 'Android / Chrome';
    // Only show native install button if Chrome has fired beforeinstallprompt
    if(nativeBtn) nativeBtn.style.display = pwaDeferredPrompt ? '' : 'none';
  } else {
    if(otherSteps) otherSteps.style.display = '';
    if(badge) badge.textContent = 'Your browser';
    if(nativeBtn) nativeBtn.style.display = pwaDeferredPrompt ? '' : 'none';
  }
  document.getElementById('install-overlay').classList.add('open');
  document.getElementById('install-sheet').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeInstallModal(){
  document.getElementById('install-overlay').classList.remove('open');
  document.getElementById('install-sheet').classList.remove('open');
  document.body.style.overflow = '';
  try{ localStorage.setItem('install-popup-seen', '1'); }catch(e){}
}

function triggerNativeInstall(){
  if(!pwaDeferredPrompt){ closeInstallModal(); return; }
  pwaDeferredPrompt.prompt();
  pwaDeferredPrompt.userChoice.then(function(){
    pwaDeferredPrompt = null;
    closeInstallModal();
  }).catch(function(){ closeInstallModal(); });
}

// ── AGE VERIFICATION ──
function maybeShowAgeVerifyModal(){
  // Set max date on DOB input to today
  var dobInput = document.getElementById('age-verify-dob');
  if(dobInput){
    var today = new Date();
    var mm = String(today.getMonth()+1).padStart(2,'0');
    var dd = String(today.getDate()).padStart(2,'0');
    dobInput.max = today.getFullYear()+'-'+mm+'-'+dd;
  }
  var modal = document.getElementById('age-verify-modal');
  if(modal) modal.style.display = 'flex';
  // Watch DOB input to show/hide parental consent checkbox for 16-17s
  if(dobInput){
    dobInput.addEventListener('change', function(){
      var age = calcAgeFromDOB(this.value);
      var consentWrap = document.getElementById('age-verify-consent-wrap');
      var err = document.getElementById('age-verify-error');
      if(consentWrap) consentWrap.style.display = (age >= 16 && age < 18) ? 'block' : 'none';
      if(err){ err.style.display = 'none'; err.textContent = ''; }
    });
  }
}

function calcAgeFromDOB(dobStr){
  if(!dobStr) return null;
  var today = new Date();
  var dob = new Date(dobStr);
  var age = today.getFullYear() - dob.getFullYear();
  var m = today.getMonth() - dob.getMonth();
  if(m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

async function submitAgeVerification(){
  var dobInput = document.getElementById('age-verify-dob');
  var err = document.getElementById('age-verify-error');
  var btn = document.getElementById('age-verify-btn');
  var dob = dobInput ? dobInput.value : '';
  var age = calcAgeFromDOB(dob);

  // Clear error
  if(err){ err.style.display = 'none'; err.textContent = ''; }

  // Validate: must have a date
  if(!dob || age === null){
    if(err){ err.textContent = 'Please enter your date of birth.'; err.style.display = 'block'; }
    return;
  }
  // Future date sanity check
  if(age < 0){
    if(err){ err.textContent = 'Please enter a valid date of birth.'; err.style.display = 'block'; }
    return;
  }
  // Under 16 — blocked
  if(age < 16){
    if(err){
      err.innerHTML = 'Sorry — Frisbee Track is for users aged 16 and over. You\'ll need to wait until you\'re 16 to sign up. <br><br>Your account has not been charged.';
      err.style.display = 'block';
    }
    // Sign them out — they cannot use the service
    if(btn){ btn.textContent = 'Sign out'; btn.onclick = function(){ sb.auth.signOut(); }; }
    return;
  }
  // 16-17 — parental consent required
  if(age < 18){
    var consent = document.getElementById('age-verify-consent');
    if(!consent || !consent.checked){
      if(err){ err.textContent = 'You must confirm parental or guardian consent to continue.'; err.style.display = 'block'; }
      return;
    }
  }

  // All good — save to DB
  if(btn){ btn.disabled = true; btn.textContent = 'Saving…'; }
  try{
    var dobDate = dob; // Already in YYYY-MM-DD format from date input
    var res = await sb.from('subscriptions')
      .update({
        dob: dobDate,
        age_verified: true,
        parental_consent: age < 18,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', currentUser.id);
    if(res.error) throw res.error;
    // Update local copy
    if(userSubscription){ userSubscription.age_verified = true; userSubscription.dob = dobDate; }
    // Close modal
    var modal = document.getElementById('age-verify-modal');
    if(modal) modal.style.display = 'none';
  }catch(e){
    console.warn('age verify save failed:', e);
    if(err){ err.textContent = 'Something went wrong saving your details. Please try again.'; err.style.display = 'block'; }
    if(btn){ btn.disabled = false; btn.textContent = 'Continue'; }
  }
}

// Open the modal on first sign-in (once per device, skipped if already installed)
function maybeShowInstallModalOnSignIn(){
  if(pwaIsStandalone) return;
  var seen = null;
  try{ seen = localStorage.getItem('install-popup-seen'); }catch(e){}
  if(seen) return;
  setTimeout(openInstallModal, 1500);
}

(function(){
  var swReg = null;

  // Register service worker
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register(FT_BASE+'sw.js').then(function(reg){
      swReg = reg;
    }).catch(function(e){ console.warn('SW registration failed:', e); });

    // Version check: when the app opens or comes back to the foreground, compare our build with the live one.
    // Home screen apps on iPhone resume a frozen page, so without this they can sit on an old version.
    var _updBanner=false;
    function checkForUpdate(){
      if(_updBanner||typeof FT_BUILD==='undefined')return;
      fetch(FT_BASE+'index.html?v='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.text():''}).then(function(t){
        var m=t&&t.match(/var FT_BUILD=\x27([^\x27]+)\x27/);
        if(!m||m[1]===FT_BUILD)return;
        if(swReg)swReg.update().catch(function(){});
        _updBanner=true;
        var b=document.createElement('button');
        b.textContent='New version available · Tap to update';
        b.style.cssText='position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:400;background:#059669;color:#fff;border:none;border-radius:20px;padding:11px 18px;font:800 13px var(--display,sans-serif);letter-spacing:.5px;box-shadow:0 6px 20px rgba(15,23,42,.25);cursor:pointer';
        b.onclick=function(){b.textContent='Updating…';
          var go=function(){window.location.replace(FT_BASE+'?v='+Date.now())};
          if('caches' in window){caches.keys().then(function(ks){return Promise.all(ks.map(function(k){return caches.delete(k)}))}).then(go,go);}else go();};
        document.body.appendChild(b);
      }).catch(function(){});
    }
    setTimeout(checkForUpdate,3000);
    document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')checkForUpdate();});
    setInterval(checkForUpdate,5*60*1000);

    // Auto-reload when new SW takes control — wait until app is backgrounded
    var refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', function(){
      if(refreshing) return;
      refreshing = true;
      if(document.visibilityState === 'hidden'){
        window.location.reload();
      } else {
        document.addEventListener('visibilitychange', function handler(){
          if(document.visibilityState === 'hidden'){
            document.removeEventListener('visibilitychange', handler);
            window.location.reload();
          }
        });
      }
    });
  }

  // Compact inline banner (separate from the first-sign-in modal)
  var DISMISS_KEY = 'pwa-banner-dismissed';
  var dismissed = null;
  try{ dismissed = localStorage.getItem(DISMISS_KEY); }catch(e){}

  // iOS Safari: no beforeinstallprompt — show manual instruction instead
  if(pwaIsIOS && !pwaIsStandalone && !dismissed){
    setTimeout(function(){
      var sub = document.getElementById('pwa-sub-text');
      var btn = document.getElementById('pwa-install-btn');
      if(sub) sub.textContent = 'Tap Share \u2192 Add to Home Screen';
      if(btn){ btn.textContent = 'Show me'; btn.dataset.ios = '1'; }
      var banner = document.getElementById('pwa-banner');
      if(banner) banner.classList.add('show');
    }, 3000);
  }

  // Android/Chrome: native install prompt
  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    pwaDeferredPrompt = e;
    if(!pwaIsStandalone && !dismissed){
      setTimeout(function(){
        var banner = document.getElementById('pwa-banner');
        if(banner) banner.classList.add('show');
      }, 3000);
    }
  });

  function hideBanner(){
    var banner = document.getElementById('pwa-banner');
    if(banner) banner.classList.remove('show');
    try{ localStorage.setItem(DISMISS_KEY, Date.now()); }catch(e){}
  }

  // Bind button listeners IMMEDIATELY — the script is at the end of <body>
  // so the elements already exist. Relying on DOMContentLoaded here was a bug
  // (listener was added after the event had already fired, so never triggered).
  var installBtn = document.getElementById('pwa-install-btn');
  var dismissBtn = document.getElementById('pwa-dismiss-btn');

  if(installBtn) installBtn.addEventListener('click', function(){
    // iOS: open the full modal with step-by-step instructions
    if(installBtn.dataset.ios){
      openInstallModal();
      hideBanner();
      return;
    }
    // Android: if we have a deferred prompt, use it; otherwise open modal
    if(pwaDeferredPrompt){
      pwaDeferredPrompt.prompt();
      pwaDeferredPrompt.userChoice.then(function(){
        pwaDeferredPrompt = null;
        hideBanner();
      });
    } else {
      openInstallModal();
      hideBanner();
    }
  });

  if(dismissBtn) dismissBtn.addEventListener('click', hideBanner);
})();
