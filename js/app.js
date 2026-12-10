/* ============================================================
   SensitiveSplat project page — interactions
   Every interaction maps to a claim in the paper.
   ============================================================ */

const TOTAL_GAUSS = 131072;                                  // 2 views x 256 x 256
const FPS_TABLE  = {0:117,40:166,50:236,60:268,70:280,80:282};   // paper Fig 6 (exact)
// paper Table 1, RE10K: PSNR (dB) by method at prune 40/60/80 (exact)
const PSNR_RE10K = {
  "Ours":        {40:22.30, 60:21.55, 80:19.69},
  "EcoSplat":    {40:22.30, 60:21.24, 80:19.44},
  "C3G":         {40:17.47, 60:13.45, 80:9.51},
  "GlobalSplat": {40:14.85, 60:11.56, 80:8.03}
};

/* dial scene packs */
const SCENES = [
  { dir:"assets/dial"  },
  { dir:"assets/dial2" },
  { dir:"assets/dial3" },
  { dir:"assets/dial4" },
  { dir:"assets/dial5" },
  { dir:"assets/dial6" }
];
const BUDGETS = [0,10,20,30,40,50];   // target renders + masks exist for every step

function lerpTable(t,x){
  const ks=Object.keys(t).map(Number).sort((a,b)=>a-b);
  if(x<=ks[0]) return t[ks[0]];
  if(x>=ks[ks.length-1]) return t[ks[ks.length-1]];
  for(let i=0;i<ks.length-1;i++){ if(x>=ks[i]&&x<=ks[i+1]){ const f=(x-ks[i])/(ks[i+1]-ks[i]); return t[ks[i]]+(t[ks[i+1]]-t[ks[i]])*f; } }
  return t[ks[0]];
}
function nearest(arr,x){ return arr.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a); }

/* ---------- Budget dial ---------- */
(function(){
  const slider=document.getElementById("dialSlider"); if(!slider) return;
  const scenesHost=document.getElementById("dialScenes");
  const lyRender =document.getElementById("lyRender");
  const lyRss    =document.getElementById("lyRss");
  const lyMaskBase=document.getElementById("lyMaskBase");
  const lyMask   =document.getElementById("lyMask");
  let scene=0, budget=+slider.value;

  // build the scene picker from context thumbnails
  SCENES.forEach((s,i)=>{
    const b=document.createElement("button");
    b.className="schip"; b.type="button"; b.dataset.scene=i;
    b.setAttribute("aria-pressed", i===0?"true":"false");
    b.innerHTML=`<img src="${s.dir}/context.png" alt="scene ${i+1}"/><span class="n">${i+1}</span>`;
    b.addEventListener("click",()=>{
      scene=i;
      scenesHost.querySelectorAll(".schip").forEach(x=>x.setAttribute("aria-pressed","false"));
      b.setAttribute("aria-pressed","true"); paint();
    });
    scenesHost.appendChild(b);
  });

  // build percentage preset chips (quick budget choice)
  const presetHost=document.getElementById("dialPresets");
  if(presetHost){
    BUDGETS.forEach(p=>{
      const c=document.createElement("button");
      c.className="pchip"; c.type="button"; c.dataset.p=p; c.textContent=p+"%";
      c.setAttribute("aria-pressed", p===budget?"true":"false");
      c.addEventListener("click",()=>{ budget=p; slider.value=p; readout(); paint(); syncPresets(); });
      presetHost.appendChild(c);
    });
  }
  function syncPresets(){
    if(!presetHost) return;
    presetHost.querySelectorAll(".pchip").forEach(c=>c.setAttribute("aria-pressed", (+c.dataset.p===budget)?"true":"false"));
  }

  function paint(){
    const d=SCENES[scene].dir, b=nearest(BUDGETS,budget);
    lyRender.src   = `${d}/render_${b}.png`;
    lyRss.src      = `${d}/rss.png`;
    lyMaskBase.src = `${d}/maskbase.png`;
    lyMask.src     = `${d}/mask_${b}.png`;
  }
  function readout(){
    const bf=budget/100;
    document.getElementById("rBpct").textContent=budget;
    document.getElementById("rG").textContent=Math.round(TOTAL_GAUSS*(1-bf)/1000)+"k";
    document.getElementById("rP").textContent="×"+(lerpTable(FPS_TABLE,budget)/117).toFixed(1);
    slider.style.setProperty("--fill",(budget/50*100)+"%");
  }
  slider.addEventListener("input",()=>{budget=+slider.value;readout();paint();syncPresets();});
  readout(); paint(); syncPresets();
})();

/* ---------- Before / after (multi-scene) ---------- */
(function(){
  const grid=document.getElementById("baGrid"); if(!grid) return;
  const baSlider=document.getElementById("baSlider");
  let bud = baSlider ? +baSlider.value : 40;
  grid.innerHTML=SCENES.map(s=>`
    <div class="ba" data-dir="${s.dir}">
      <img class="ba__base" src="${s.dir}/render_${nearest(BUDGETS,bud)}.png" alt="pruned view"/>
      <img class="ba__top" src="${s.dir}/render_0.png" alt="dense view"/>
      <span class="ba__lab l">Dense</span>
      <span class="ba__lab r"><span class="baRp">${bud}</span>% pruned</span>
      <div class="ba__handle"></div>
    </div>`).join("");

  function setBud(b){
    bud=b; const bb=nearest(BUDGETS,b);
    grid.querySelectorAll(".ba").forEach(ba=>{
      ba.querySelector(".ba__base").src=`${ba.dataset.dir}/render_${bb}.png`;
      ba.querySelector(".baRp").textContent=b;
    });
    const pct=document.getElementById("baPct"); if(pct) pct.textContent=b;
    if(baSlider) baSlider.style.setProperty("--fill",(b/50*100)+"%");
  }
  if(baSlider){ baSlider.addEventListener("input",()=>setBud(+baSlider.value)); setBud(bud); }

  [...grid.querySelectorAll(".ba")].forEach(ba=>{
    const top=ba.querySelector(".ba__top"), handle=ba.querySelector(".ba__handle");
    const set=px=>{const r=ba.getBoundingClientRect();const p=Math.min(Math.max((px-r.left)/r.width,0),1);
      top.style.clipPath=`inset(0 ${(1-p)*100}% 0 0)`; handle.style.left=(p*100)+"%";};
    requestAnimationFrame(()=>{const r=ba.getBoundingClientRect();set(r.left+r.width*0.5);});
    let drag=false; const x=e=>(e.touches?e.touches[0].clientX:e.clientX);
    ba.addEventListener("mousedown",e=>{drag=true;set(x(e));});
    ba.addEventListener("touchstart",e=>{drag=true;set(x(e));},{passive:true});
    ba.addEventListener("mousemove",e=>{if(drag||e.buttons)set(x(e)); else if(e.buttons===0)set(x(e));});
    window.addEventListener("mousemove",e=>{if(drag)set(x(e));});
    window.addEventListener("touchmove",e=>{if(drag)set(x(e));},{passive:true});
    window.addEventListener("mouseup",()=>drag=false);
    window.addEventListener("touchend",()=>drag=false);
  });
})();

/* ---------- Results gallery (global budget slider, all scenes move together) ---------- */
(function(){
  const host=document.getElementById("gal"); if(!host) return;
  const slider=document.getElementById("gridSlider"), pct=document.getElementById("gridPct");
  const SC=["186f18684ed4b516","195ca8350ff27f6f","1db274e904e3fb07","2ccd2d98696c87e0",
    "3c44d53659dbe4fe","4393f3a15ed6fb9a","49b8f80c849dc341","5019141f04d70770",
    "501e33ece7f036a5","50b2183db14d713d","5dbf866479511338","6ea698b2758e7b75"];
  const BUD=[0,10,20,30,40,50,60];
  host.innerHTML=SC.map(s=>`<div class="gcard"><img data-s="${s}" src="assets/grid/${s}_0.jpg" alt="scene render"/></div>`).join("");
  const imgs=[...host.querySelectorAll("img")];
  // preload all budgets
  SC.forEach(s=>BUD.forEach(b=>{const i=new Image();i.src=`assets/grid/${s}_${b}.jpg`;}));
  function apply(b){
    imgs.forEach(im=>im.src=`assets/grid/${im.dataset.s}_${b}.jpg`);
    pct.textContent=b; slider.style.setProperty("--fill",(b/60*100)+"%");
  }
  slider.addEventListener("input",()=>apply(+slider.value));
  apply(0);
})();

/* ---------- Speed: two self-drawing plots with axis values ---------- */
// Multi-series line chart. Every plotted point is an exact paper value.
function makeChart(id, series, xticks, yticks, opts){
  const cv=document.getElementById(id); if(!cv) return;
  const ctx=cv.getContext("2d"); const W=cv.width,H=cv.height;
  const L=58,R=30,T=opts.legend?58:30,B=46;
  const xmin=xticks[0], xmax=xticks[xticks.length-1];
  const ymin=yticks[0], ymax=yticks[yticks.length-1];
  const X=x=>L+((x-xmin)/(xmax-xmin))*(W-L-R);
  const Y=v=>H-B-((v-ymin)/(ymax-ymin))*(H-B-T);
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  // value interpolated along a series at absolute x
  function vAt(pts,x){ if(x<=pts[0][0])return pts[0][1];
    for(let i=0;i<pts.length-1;i++){ if(x>=pts[i][0]&&x<=pts[i+1][0]){
      const f=(x-pts[i][0])/(pts[i+1][0]-pts[i][0]); return pts[i][1]+(pts[i+1][1]-pts[i][1])*f; } }
    return pts[pts.length-1][1]; }
  function frame(p){
    const xb=xmin+(xmax-xmin)*p;
    ctx.clearRect(0,0,W,H);
    // y grid + labels
    ctx.font="600 13px 'JetBrains Mono',monospace";
    yticks.forEach(v=>{ const y=Y(v);
      ctx.strokeStyle="rgba(255,255,255,.07)"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(L,y); ctx.lineTo(W-R,y); ctx.stroke();
      ctx.fillStyle="#A9A7C4"; ctx.textAlign="right"; ctx.fillText(opts.yfmt(v),L-12,y+4); });
    // x axis + labels
    ctx.strokeStyle="rgba(255,255,255,.16)"; ctx.beginPath(); ctx.moveTo(L,H-B); ctx.lineTo(W-R,H-B); ctx.stroke();
    ctx.fillStyle="#A9A7C4"; ctx.textAlign="center";
    xticks.forEach(x=>ctx.fillText(x+"%",X(x),H-B+18));
    ctx.textAlign="right"; ctx.fillText(opts.xlabel||"Prune",W-R,H-B+32);
    // legend
    if(opts.legend){ let lx=L; const ly=30;
      series.forEach(s=>{ ctx.fillStyle=s.color; ctx.fillRect(lx,ly-9,16,4);
        ctx.fillStyle="#D8D6EC"; ctx.font=(s.bold?"700":"600")+" 12px 'JetBrains Mono',monospace"; ctx.textAlign="left";
        ctx.fillText(s.name,lx+21,ly-3); lx+=21+ctx.measureText(s.name).width+20; }); }
    // lines + points, revealed left->right
    series.forEach(s=>{
      const shown=s.pts.filter(([x])=>x<=xb+1e-6);
      const path=shown.map(([x,v])=>[X(x),Y(v)]);
      if(xb<xmax && shown.length<s.pts.length) path.push([X(xb),Y(vAt(s.pts,xb))]);
      ctx.strokeStyle=s.color; ctx.lineWidth=s.bold?3.4:2.0; ctx.lineJoin="round"; ctx.beginPath();
      path.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py)); ctx.stroke();
      shown.forEach(([x,v])=>{ ctx.fillStyle=s.color; ctx.beginPath(); ctx.arc(X(x),Y(v),s.bold?4.6:3.3,0,7); ctx.fill(); });
      if(s.labels && p>0.98){ ctx.fillStyle="#EDECF7"; ctx.font="700 13px 'JetBrains Mono',monospace"; ctx.textAlign="center";
        s.pts.forEach(([x,v])=>ctx.fillText(opts.lblfmt(v),X(x),Y(v)-12)); }
    });
  }
  const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion:reduce)").matches;
  if(reduce){ frame(1); return; }
  let start=0,played=false;
  function anim(now){ if(!start)start=now; const p=ease(Math.min(1,(now-start)/1500)); frame(p);
    if(p<1) requestAnimationFrame(anim); }
  frame(0);
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(e.isIntersecting && !played){ played=true; start=0; requestAnimationFrame(anim); io.disconnect(); }
  }),{threshold:.35});
  io.observe(cv);
}
(function(){
  const toPts=t=>Object.keys(t).map(Number).sort((a,b)=>a-b).map(k=>[k,t[k]]);
  // FPS vs prune — single line, exact paper Fig 6
  makeChart("fpsChart",
    [{name:"SensitiveSplat",color:"#8FA0D8",bold:true,labels:true,pts:toPts(FPS_TABLE)}],
    [0,40,60,80],[100,150,200,250,300],
    {yfmt:v=>Math.round(v),lblfmt:v=>Math.round(v),xlabel:"Prune",legend:false});
  // PSNR vs prune — multi-method, exact paper Table 1 (RE10K)
  const COL={"Ours":"#15B892","EcoSplat":"#E8A24B","C3G":"#E0557A","GlobalSplat":"#9B7BE0"};
  const series=["Ours","C3G","GlobalSplat"].map(n=>(
    {name:n,color:COL[n],bold:n==="Ours",labels:n==="Ours",pts:toPts(PSNR_RE10K[n])}));
  makeChart("psnrChart", series, [40,60,80], [8,12,16,20,24],
    {yfmt:v=>v.toFixed(0),lblfmt:v=>v.toFixed(1),xlabel:"Prune",legend:true});
})();

/* ---------- Sensitivity-lens method animation ---------- */
(function(){
  const root=document.getElementById("lens"); if(!root) return;
  const stage=document.getElementById("lensStage");
  const beats=[...document.querySelectorAll("#lensBeats .pstage")];
  const cap=document.getElementById("lensCap");
  const ctxA=document.getElementById("ctxA"), ctxB=document.getElementById("ctxB");
  const lBase=document.getElementById("lBase"), lRSS=document.getElementById("lRSS");
  const lRegions=document.getElementById("lRegions"), lMask=document.getElementById("lMask");
  const lBudget=document.getElementById("lBudget");
  const band=document.getElementById("lBand"), seam=document.getElementById("lSeam"), stats=document.getElementById("lStats");
  const betaVal=document.getElementById("betaVal"), betaRail=document.getElementById("betaRail");

  const PACKS=["assets/dial","assets/dial2","assets/dial3"];
  const END=60;                                   // budgeted endpoint (% pruned)
  let pack=0, loaded={};

  const setVar=(n,v)=>stage.style.setProperty(n,v);
  const op=(el,v)=>el.style.opacity=v;
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const lerp=(a,b,t)=>a+(b-a)*t;
  function setBeat(k){beats.forEach(s=>{const i=+s.dataset.k;s.dataset.active=(i===k);s.dataset.done=(i<k);});}
  function setCap(t){cap.textContent=t;}
  function setBeta(keptPct){betaVal.innerHTML=Math.round(keptPct)+'<i>%</i>';betaRail.style.width=keptPct+'%';}

  function preload(d){
    if(loaded[d]) return loaded[d];
    const names=["context","rss","regions"].map(n=>`${d}/${n}.png`)
      .concat([0,10,20,30,40,50,60].flatMap(b=>[`${d}/render_${b}.png`,`${d}/mask_${b}.png`]));
    loaded[d]=Promise.all(names.map(s=>new Promise(r=>{const im=new Image();im.onload=im.onerror=()=>r();im.src=s;})));
    return loaded[d];
  }

  function dress(d){
    ctxA.src=`${d}/context.png`; ctxB.style.display="none";
    lBase.src=`${d}/render_0.png`;
    lRSS.src=`${d}/rss.png`;
    lRegions.src=`${d}/regions.png`;
    lMask.src=`${d}/mask_0.png`;
    lBudget.src=`${d}/render_${END}.png`;
  }
  function resetStage(){
    op(lRSS,0); op(lRegions,0); op(lMask,0); op(lBudget,0);
    op(band,0); op(seam,0); op(stats,0);
    setVar('--b','-30%'); setVar('--w','0%'); setVar('--seam','-5%');
    setBeta(100); setBeat(0);
    setCap("Encoder predicts one 3D Gaussian per pixel.");
  }

  // timeline: each beat has start (s), dur (s), enter(), run(p)
  const TL=[
    {t:0.0,d:1.2,enter(){setBeat(0);setCap("Encoder predicts one 3D Gaussian per pixel.");},run(){}},
    {t:1.2,d:2.6,enter(){setBeat(1);setCap("Rendering Sensitivity Score: one backward pass through the renderer.");op(lRSS,1);op(band,1);},
      run(p){const x=lerp(-30,118,ease(p));setVar('--b',x+'%');}},
    {t:3.8,d:1.6,enter(){setBeat(2);setCap("K-means regions: the budget is allocated by aggregate sensitivity.");op(band,0);op(lRSS,0);op(lRegions,1);},run(){}},
    {t:5.4,d:3.2,enter(){setBeat(3);setCap("Low-sensitivity Gaussians are pruned while per-region anchors are kept.");op(lRegions,0);op(lMask,1);},
      run(p){const b=Math.round(ease(p)*(END/10))*10; lMask.src=`${PACKS[pack]}/mask_${b}.png`; setBeta(100-b);}},
    {t:8.6,d:1.6,enter(){setBeat(4);setCap("A sensitivity-aware decoder re-predicts the surviving Gaussians.");op(lBudget,1);},
      run(p){setVar('--w',(ease(p)*100)+'%'); if(p>0.96) op(lMask,0);}},
    {t:10.2,d:1.6,enter(){setBeat(5);setCap("Self-distillation anchors the student to its full-budget teacher.");op(seam,1);},
      run(p){setVar('--seam',lerp(-5,106,ease(p))+'%'); if(p>0.95) op(seam,0);}},
    {t:11.8,d:1.9,enter(){setCap("60% fewer Gaussians · up to 2.4× faster · quality within ~1 dB.");op(stats,1);},run(){}}
  ];
  const TOTAL=TL[TL.length-1].t+TL[TL.length-1].d;

  let raf=0, start=0, idx=-1, running=false;
  function frame(now){
    if(!start) start=now;
    const e=(now-start)/1000;
    if(e>=TOTAL){                                   // loop: swap pack, restart
      cancelAnimationFrame(raf); idx=-1;
      pack=(pack+1)%PACKS.length;
      preload(PACKS[pack]).then(()=>{ dress(PACKS[pack]); resetStage(); start=0;
        raf=requestAnimationFrame(frame); });
      return;
    }
    let i=0; for(let k=0;k<TL.length;k++){ if(e>=TL[k].t) i=k; }
    if(i!==idx){ idx=i; TL[i].enter(); }
    const b=TL[i]; TL[i].run(Math.max(0,Math.min(1,(e-b.t)/b.d)));
    raf=requestAnimationFrame(frame);
  }
  function play(){ if(running) return; running=true; dress(PACKS[pack]); resetStage();
    preload(PACKS[pack]).then(()=>{ start=0; idx=-1; raf=requestAnimationFrame(frame); }); }
  function stop(){ running=false; cancelAnimationFrame(raf); }

  const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion:reduce)").matches;
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(e.isIntersecting){ if(reduce){ dress(PACKS[0]); resetStage(); op(lBudget,1); setVar('--w','100%'); op(stats,1); setBeta(40); setBeat(5); setCap("60% fewer Gaussians · up to 2.4× faster · quality within ~1 dB."); }
      else play(); }
    else stop();
  }),{threshold:.25});
  io.observe(root);
})();

/* ---------- Comparison-with-baselines table (real paper numbers) ---------- */
(function(){
  const tbl=document.getElementById("benchTbl"); if(!tbl) return;
  const dsHost=document.getElementById("benchDatasets");
  const vHost=document.getElementById("benchViews");
  const DATASETS=["RE10K","ACID","DL3DV"];
  const VIEWS=[6,9,16,32];
  const BETAS=["40","60","80"];
  const OURS="SensitiveSplat";
  // row = [ p40,l40,s40 , p60,l60,s60 , p80,l80,s80 ]  (null -> "—")
  const DATA={
    RE10K:{sparse:true,dec:3,order:["EAGLES","LightGaussian","PUP-3DGS","EcoSplat",OURS],rows:{
      "EAGLES":[16.53,0.598,0.556, 16.40,0.606,0.552, 16.24,0.614,0.547],
      "LightGaussian":[16.60,0.596,0.558, 16.42,0.604,0.552, 16.06,0.618,0.542],
      "PUP-3DGS":[16.47,0.601,0.558, 16.08,0.618,0.543, 15.59,0.638,0.529],
      "EcoSplat":[22.30,0.242,0.766, 21.24,0.273,0.733, 19.44,0.321,0.677],
      [OURS]:[22.30,0.223,0.756, 21.55,0.245,0.738, 19.69,0.298,0.684]}},
    ACID:{sparse:true,dec:3,order:["EAGLES","LightGaussian","PUP-3DGS",OURS],rows:{
      "EAGLES":[19.43,0.620,0.555, 19.77,0.605,0.565, 19.46,0.618,0.556],
      "LightGaussian":[19.79,0.605,0.566, 19.59,0.612,0.560, 18.66,0.628,0.541],
      "PUP-3DGS":[19.38,0.617,0.558, 18.53,0.643,0.538, 18.00,0.659,0.527],
      [OURS]:[22.55,0.288,0.668, 21.99,0.313,0.652, 20.48,0.371,0.604]}},
    DL3DV:{sparse:false,dec:2,views:{
      6:{order:["EAGLES","LightGaussian","PUP-3DGS",OURS],rows:{
        "EAGLES":[10.46,0.68,0.24, 9.21,0.69,0.19, 7.69,0.70,0.13],
        "LightGaussian":[11.36,0.67,0.26, 10.30,0.68,0.22, 9.17,0.70,0.18],
        "PUP-3DGS":[10.75,0.67,0.25, 9.70,0.68,0.21, 8.42,0.70,0.16],
        [OURS]:[19.80,0.38,0.56, 19.47,0.44,0.53, 19.02,0.51,0.49]}},
      9:{order:["EAGLES","LightGaussian","PUP-3DGS",OURS],rows:{
        "EAGLES":[11.38,0.66,0.29, 9.81,0.68,0.23, 8.15,0.70,0.16],
        "LightGaussian":[13.25,0.65,0.33, 12.27,0.67,0.29, 10.87,0.68,0.24],
        "PUP-3DGS":[12.24,0.65,0.31, 10.75,0.67,0.26, 9.18,0.69,0.20],
        [OURS]:[19.14,0.39,0.54, 18.94,0.44,0.52, 18.66,0.50,0.49]}},
      16:{order:["EAGLES","LightGaussian","PUP-3DGS","ZPressor",OURS],rows:{
        "EAGLES":[12.79,0.66,0.34, 11.03,0.67,0.28, 9.00,0.69,0.21],
        "LightGaussian":[14.58,0.65,0.37, 13.81,0.66,0.34, 12.38,0.68,0.30],
        "PUP-3DGS":[13.85,0.66,0.35, 12.40,0.66,0.31, 10.49,0.68,0.25],
        "ZPressor":[16.33,0.38,0.53, 12.65,0.51,0.37, null,null,null],
        [OURS]:[18.60,0.42,0.49, 18.49,0.46,0.48, 18.33,0.50,0.46]}},
      32:{order:["EAGLES","LightGaussian","PUP-3DGS","ZPressor",OURS],rows:{
        "EAGLES":[13.94,0.67,0.37, 12.83,0.67,0.35, 10.82,0.69,0.28],
        "LightGaussian":[14.36,0.66,0.38, 13.84,0.67,0.36, 12.53,0.68,0.32],
        "PUP-3DGS":[14.34,0.66,0.38, 13.63,0.67,0.36, 11.94,0.69,0.31],
        "ZPressor":[13.71,0.49,0.39, 10.56,0.60,0.26, null,null,null],
        [OURS]:[17.24,0.48,0.45, 17.19,0.50,0.44, 17.19,0.50,0.44]}}}}
  };
  let ds="RE10K", vw=6;
  dsHost.innerHTML=DATASETS.map(d=>`<button class="seg__b" type="button" data-d="${d}">${d}</button>`).join("");
  vHost.innerHTML=VIEWS.map(v=>`<button class="chip" type="button" data-v="${v}">${v} views</button>`).join("");
  const fmt=(v,i,dec)=>v==null?"—":(i%3===0?v.toFixed(2):v.toFixed(dec));
  function render(){
    const cfg=DATA[ds], sparse=cfg.sparse, dec=cfg.dec;
    vHost.style.display=sparse?"none":"";
    dsHost.querySelectorAll(".seg__b").forEach(b=>b.setAttribute("aria-pressed",b.dataset.d===ds));
    vHost.querySelectorAll(".chip").forEach(b=>b.setAttribute("aria-pressed",(+b.dataset.v)===vw));
    const pack=sparse?cfg:cfg.views[vw];
    const head=`<thead>`+
      `<tr><th rowspan="2" class="lcol">Method</th>`+
        BETAS.map((b,gi)=>`<th colspan="3" class="grp${gi?' gsep':''}">Prune ${b}%</th>`).join("")+`</tr>`+
      `<tr>`+BETAS.map((b,gi)=>`<th class="${gi?'gsep':''}">PSNR&uarr;</th><th>LPIPS&darr;</th><th>SSIM&uarr;</th>`).join("")+`</tr></thead>`;
    const body=`<tbody>${pack.order.map(m=>{
      const ours=m===OURS, row=pack.rows[m]||[];
      const cells=row.map((v,i)=>`<td class="num${i%3===0&&i?' gsep':''}">${fmt(v,i,dec)}</td>`).join("");
      return `<tr class="${ours?'ours':''}"><td class="meth lcol">${m}${ours?' <span class="star">★</span>':''}</td>${cells}</tr>`;
    }).join("")}</tbody>`;
    tbl.innerHTML=head+body;
  }
  dsHost.addEventListener("click",e=>{const b=e.target.closest(".seg__b");if(b){ds=b.dataset.d;render();}});
  vHost.addEventListener("click",e=>{const b=e.target.closest(".chip");if(b){vw=+b.dataset.v;render();}});
  render();
})();

/* ---------- KaTeX equation ---------- */
(function(){
  if(typeof katex==="undefined") return;
  const el=document.getElementById("rssEq"); if(!el) return;
  try{
    katex.render("S_i \\;=\\; \\sum_{(x,y)\\in\\Omega}\\left\\{\\left\\lvert\\dfrac{\\partial I^{v_1}_{x,y}}{\\partial \\mu_i}\\right\\rvert + \\cdots + \\left\\lvert\\dfrac{\\partial I^{v_m}_{x,y}}{\\partial \\mu_i}\\right\\rvert\\right\\}",
      el,{displayMode:true,throwOnError:false});
    const fb=document.getElementById("rssEqFallback"); if(fb) fb.style.display="none";
  }catch(e){}
})();

/* ---------- BibTeX copy ---------- */
(function(){
  const btn=document.getElementById("copyBib"); if(!btn) return;
  btn.addEventListener("click",()=>{
    const t=document.getElementById("bibText").innerText;
    navigator.clipboard.writeText(t).then(()=>{ btn.textContent="Copied ✓"; setTimeout(()=>btn.textContent="Copy",1600); });
  });
})();

/* ---------- Stub links (paper/code not public yet) ---------- */
(function(){
  document.querySelectorAll('[data-stub]').forEach(a=>a.addEventListener("click",e=>{
    if(a.getAttribute("href")==="#"){ e.preventDefault(); }
  }));
})();

/* ---------- Teaser play / pause + seek bar ---------- */
(function(){
  const vid=document.getElementById("teaserVid"), btn=document.getElementById("teaserBtn");
  if(!vid||!btn) return;
  const bar=document.getElementById("teaserBar"), prog=document.getElementById("teaserProg"),
        buf=document.querySelector(".teaser__buf"), timeEl=document.getElementById("teaserTime");
  function sync(){ const p=vid.paused; btn.dataset.state=p?"paused":"playing";
    btn.setAttribute("aria-label",p?"Play teaser":"Pause teaser"); }
  const toggle=()=>{ vid.paused?vid.play():vid.pause(); sync(); };
  btn.addEventListener("click",e=>{ e.stopPropagation(); toggle(); });
  vid.addEventListener("click",toggle);               // click anywhere on the video
  vid.addEventListener("play",sync); vid.addEventListener("pause",sync); sync();

  const mmss=t=>{ t=Math.max(0,t|0); return Math.floor(t/60)+":"+String(t%60).padStart(2,"0"); };
  function tick(){
    const d=vid.duration||0, pct=d?vid.currentTime/d*100:0;
    if(prog) prog.style.width=pct+"%";
    if(bar) bar.setAttribute("aria-valuenow",Math.round(pct));
    if(timeEl) timeEl.textContent=mmss(vid.currentTime)+" / "+mmss(d);
    if(buf&&vid.buffered.length) buf.style.width=(vid.buffered.end(vid.buffered.length-1)/(d||1)*100)+"%";
  }
  vid.addEventListener("timeupdate",tick);
  vid.addEventListener("loadedmetadata",tick);
  function seekAt(clientX){ const r=bar.getBoundingClientRect();
    const f=Math.max(0,Math.min(1,(clientX-r.left)/r.width));
    if(vid.duration) vid.currentTime=f*vid.duration; tick(); }
  let drag=false;
  bar.addEventListener("pointerdown",e=>{ drag=true; bar.setPointerCapture(e.pointerId); seekAt(e.clientX); e.stopPropagation(); });
  bar.addEventListener("pointermove",e=>{ if(drag) seekAt(e.clientX); });
  bar.addEventListener("pointerup",e=>{ drag=false; });
  bar.addEventListener("click",e=>e.stopPropagation());
  bar.addEventListener("keydown",e=>{ if(!vid.duration) return;
    if(e.key==="ArrowRight"){ vid.currentTime=Math.min(vid.duration,vid.currentTime+2); tick(); e.preventDefault(); }
    else if(e.key==="ArrowLeft"){ vid.currentTime=Math.max(0,vid.currentTime-2); tick(); e.preventDefault(); } });
})();

/* ---------- Scroll reveal ---------- */
(function(){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}}),{threshold:.12});
  document.querySelectorAll(".reveal").forEach(el=>io.observe(el));
})();
