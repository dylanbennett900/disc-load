// Generate disc icon via canvas — bypasses PNG path issues for iOS home screen
(function(){
  try{
    var cv=document.createElement('canvas');
    cv.width=192;cv.height=192;
    var ctx=cv.getContext('2d');
    // Rounded square bg
    var rr=38,s=192;
    ctx.beginPath();
    ctx.moveTo(rr,0);ctx.lineTo(s-rr,0);ctx.quadraticCurveTo(s,0,s,rr);
    ctx.lineTo(s,s-rr);ctx.quadraticCurveTo(s,s,s-rr,s);
    ctx.lineTo(rr,s);ctx.quadraticCurveTo(0,s,0,s-rr);
    ctx.lineTo(0,rr);ctx.quadraticCurveTo(0,0,rr,0);ctx.closePath();
    var bgG=ctx.createLinearGradient(0,0,s,s);
    bgG.addColorStop(0,'#ecfdf5');bgG.addColorStop(1,'#eff6ff');
    ctx.fillStyle=bgG;ctx.fill();
    // Disc gradient
    var cx=96,cy=96;
    var dG=ctx.createLinearGradient(cx-56,cy-56,cx+56,cy+56);
    dG.addColorStop(0,'#059669');dG.addColorStop(1,'#0284c7');
    // Outer dashed arc
    ctx.save();ctx.strokeStyle=dG;ctx.lineWidth=10;
    ctx.setLineDash([55,20]);ctx.lineDashOffset=0;
    ctx.beginPath();ctx.arc(cx,cy,50,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    // Inner ring
    ctx.strokeStyle=dG;ctx.lineWidth=8;ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(cx,cy,25,0,Math.PI*2);ctx.stroke();
    // Velocity line
    ctx.strokeStyle='#0284c7';ctx.lineWidth=7;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(cx+18,cy-18);ctx.lineTo(cx+46,cy-46);ctx.stroke();
    // Dot
    ctx.fillStyle='#059669';
    ctx.beginPath();ctx.arc(cx+46,cy-46,6,0,Math.PI*2);ctx.fill();
    var dataUrl=cv.toDataURL('image/png');
    var lnk=document.querySelector('link[rel="apple-touch-icon"]');
    if(lnk)lnk.href=dataUrl;
  }catch(e){}
})();
