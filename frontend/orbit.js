/* A rippled torus in 3D. Each longitudinal strip encodes the same share of
   feedback. Project a precomputed mesh so this also works without WebGL. */
function createOrbit(canvas, totals, initialPause) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return {pause(){}, focus(){}, destroy(){}};
  const box=canvas.parentElement;
  const n=Object.values(totals).reduce((a,b)=>a+b,0);
  const tau=2*Math.PI, bands=240, width=42;
  const palette={positive:[73,249,201],neutral:[156,149,255],negative:[255,130,104],mixed:[255,206,98],unknown:[152,170,197]};
  let w,h,scale,last=0,frame=0,paused=initialPause,visible=true,drag=null;
  let yaw=-.26,pitch=.48,spin=0,vx=0,vy=0,focused="";
  const points=[], slices=Array.from({length:32},()=>[]);
  const colors=Object.keys(palette);
  const fade=(color,k)=>`rgba(${color.join(",")},${k})`;
  let toneIndex=0,limit=totals.positive;
  for (let i=0; i<bands; i++) {
    while (n && (i+.5)/bands*n >= limit && toneIndex < colors.length-1) limit+=totals[colors[++toneIndex]];
    const a=tau*i/bands;
    const tone=n?colors[toneIndex]:"unknown";
    const radius=.695+.085*Math.cos(a*3+.5);
    for (let j=0; j<width; j++) {
      const b=tau*j/width;
      const bead=.265+.048*Math.sin(2*a+b*3)+.027*Math.cos(5*a-b*2);
      const r=radius+bead*Math.cos(b);
      points.push({
        x:r*Math.cos(a),y:r*Math.sin(a),z:.265*Math.sin(a*3+.28)+bead*Math.sin(b),
        nx:Math.cos(b)*Math.cos(a),ny:Math.cos(b)*Math.sin(a),nz:Math.sin(b),
        phase:b+a*4, tone, color:fade(palette[tone],1), i,j
      });
    }
  }
  function strokeOrbit(a,ry,phase) {
    const r=scale*1.23;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0,0,r,r*ry,0,0,tau);
    ctx.strokeStyle="rgba(172,197,245,.17)";
    ctx.lineWidth=.78; ctx.stroke();
    for (let k=0;k<3;k++) {
      const t=phase+k*tau/3;
      ctx.beginPath();ctx.arc(r*Math.cos(t),r*ry*Math.sin(t),k?1.5:2.6,0,tau);
      ctx.fillStyle=k?"#8998b7":"#c8e7ff";ctx.fill();
    }
    ctx.restore();
  }
  function draw() {
    if (!w || !h) return;
    ctx.clearRect(0,0,w,h);
    ctx.save();ctx.translate(w*.5,h*.5);
    strokeOrbit(-.39,.68,spin*.58+.7);
    strokeOrbit(.47,.64,-spin*.5+2.3);
    const ax=pitch+.16*Math.sin(spin*.9), ay=yaw+.28*Math.sin(spin*.58);
    const sz=Math.sin(spin),cz=Math.cos(spin);
    const cx=Math.cos(ax),sx=Math.sin(ax),cy=Math.cos(ay),sy=Math.sin(ay);
    for (const bucket of slices) bucket.length=0;
    for (const p of points) {
      const x=cz*p.x-sz*p.y,y=sz*p.x+cz*p.y;
      const z1=p.z*cy-x*sy;
      const z=y*sx+z1*cx;
      const perspective=scale*4/(4-z);
      p.u=(x*cy+p.z*sy)*perspective;
      p.v=(y*cx-z1*sx)*perspective;
      const normal=(sz*p.nx+cz*p.ny)*sx+(p.nz*cy-(cz*p.nx-sz*p.ny)*sy)*cx;
      p.light=Math.max(.075,Math.min(1,(.55+.39*normal+.12*Math.cos(p.phase-spin*5)+.19*z)));
      p.size=Math.max(.68,scale*(.0078+.004*p.light+.002*z));
      slices[Math.min(31,Math.max(0,Math.floor((z+1.25)*12.8)))].push(p);
    }
    ctx.globalCompositeOperation="lighter";
    for (const bucket of slices) for (const p of bucket) {
      const opacity=(n?1:.19)*(focused && focused!==p.tone ? .13 : 1);
      ctx.fillStyle=p.color;
      ctx.globalAlpha=p.light*opacity;
      const s=p.size;
      ctx.fillRect(p.u-s*.5,p.v-s*.5,s,s);
      if (p.light>.72 && p.j%3===0) {
        ctx.globalAlpha=.065*opacity;
        ctx.fillRect(p.u-s*1.9,p.v-s*1.9,s*3.8,s*3.8);
      }
    }
    ctx.lineWidth=Math.max(.55,scale*.0046);
    for (let j=0;j<width;j+=3) {
      for(let i=0;i<bands;i++) {
        const p=points[i*width+j],q=points[((i+1)%bands)*width+j];
        ctx.strokeStyle=p.color;
        ctx.globalAlpha=p.light*(n ? .58 : .08)*(focused && focused!==p.tone ? .13 : 1);
        ctx.beginPath();ctx.moveTo(p.u,p.v);ctx.lineTo(q.u,q.v);ctx.stroke();
      }
    }
    ctx.restore();
  }
  function resize(){
    const dpr=Math.min(window.devicePixelRatio||1,2);
    w=box.clientWidth;h=box.clientHeight;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    scale=Math.min(w*.39,h*.415);
    draw();
  }
  function tick(now) {
    frame=0;
    if(paused||!visible||document.hidden||drag) return;
    const dt=Math.min(50,now-last);
    if(dt>=31){
      last=now; spin+=dt*.00024; yaw+=vx;pitch+=vy;vx*=.91;vy*=.91;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  function resume(){
    if(frame) cancelAnimationFrame(frame);
    frame=0;
    if(!paused && visible && !document.hidden && !drag) frame=requestAnimationFrame(tick);
  }
  canvas.onpointerdown=e=>{
    if(drag || e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};vx=vy=0;
  };
  canvas.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId) return;
    vx=(e.clientX-drag.x)*.008;vy=(drag.y-e.clientY)*.008;
    yaw+=vx; pitch+=vy; drag.x=e.clientX;drag.y=e.clientY;
    draw();
  };
  canvas.onlostpointercapture=()=>{drag=null;resume();};
  const ro=new ResizeObserver(resize);
  const io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resume();});
  ro.observe(box);io.observe(box);
  document.addEventListener("visibilitychange",resume);
  resize();resume();
  return {
    pause(value){paused=value;vx=vy=0;resume();},
    focus(tone){focused=tone;draw();},
    destroy(){if(frame) cancelAnimationFrame(frame);ro.disconnect();io.disconnect();document.removeEventListener("visibilitychange",resume);}
  };
}
