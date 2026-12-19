import {lowCount} from './current-particles.js';
import {BURST_DURATION,CRUSH,HOLD,LAUNCH,burstFlight,burstTremor} from './stellar-return.js';
const TAU=2*Math.PI,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const soft=x=>{x=clamp(x);return x*x*(3-2*x)};
const rng=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const navy=0x103e83,blue=0x216eb5,indigo=0x273472,cyan=0x69afce,mauve=0x877db7,sand=0xdcb8a7,pearl=0xf4daba;
const ribbon=[navy,blue,indigo,cyan,mauve,sand,pearl];
const rgb=(x,i)=>(x>>(16-8*i))&255;
const waves=[
 // Lobe centre in diagonal coordinates, breadth, bank depth, density break, direction.
 [-.45,-.06,.45,.17,2.75,1], [.52,.100,.48,.23,4.25,-1], [.035,.023,.45,.15,1.8,1],
];
// Overlapping cells, not two isolated blobs: thin blue links under a warm ionization front.
const cells=[
 [-.89,.015,.091,.046,3],[-.75,.006,.123,.070,1],[-.61,-.042,.123,.095,0],
 [-.47,-.118,.140,.130,1],[-.35,-.044,.137,.105,0],[-.26,.012,.124,.071,1],
 [-.19,.054,.112,.104,4],[-.04,.068,.144,.105,4], [.12,.08,.139,.096,4],
 [.02,-.115,.115,.086,5],[.147,-.15,.111,.089,6],[.249,-.08,.130,.064,5],
 [.25,.143,.112,.125,3],[.41,.197,.133,.147,1],[.57,.166,.146,.141,0],
 [.65,.084,.131,.105,1],[.79,.010,.132,.136,3],[.83,.153,.133,.121,1],
 [.45,-.022,.174,.052,3],[-.46,-.25,.158,.092,3],[-.56,.11,.193,.108,3],
];
export function reef(canvas,points){
 const rand=rng(3918),norm=()=>rand()+rand()+rand()-1.5;
 const dyes=new Map();const q=[];
 for(let i=0;i<points.length;i++){
   const r=rand(),flow=rand(),lane=rand(),z=rand(),mark=rand(),weight=rand();
   const branch=r<.38?0:r<.74?1:2;const [x,y,w,h,arch,j]=waves[branch];
   const layer=lane<.25?0:lane<.64?1:lane<.84?2:3;
   const far=layer===0,close=layer===3;
   let f=1+(1-norm()*1.1)*.13;let theta=TAU*rand(),k=rand(),shade=0,depth=0;
   let offsetX=0,offsetY=0;
   if(branch===2){
      // Sparse split in the bridge leaves negative space around the copper nursery.
      f=.74+.68*rand();depth=.35+.65*rand();shade=z<.42?3:z<.66?4:z<.91?5:6;k=.65+.55*rand();
   }else{
      // Reject parts of the orbit to avoid drawing complete ellipses.
      if(Math.cos(theta-arch)>.2&&rand()<.80)theta=soft(rand())*3.6+arch+1.05;
      const inner=Math.floor(k*5)/5;
      f=far?.55+rand()*.75:close?.94+.12*rand():.58+inner*.65+norm()*.087;
      depth=.34+.66*rand();shade=mark<.18?2:mark<.47?0:mark<.8?1:3;
   }
   offsetX=norm()*(far?.083:.032+.034*rand());offsetY=norm()*(far?.099:.033+.026*rand());
   const lum=(.26+.74*depth)*(far?.56:1);
   const last=(shade===5||shade===6)&&weight<.24;
   const body=mark<.22;const cell=cells[Math.floor(rand()*cells.length)];
   const cloud={x:cell[0]+norm()*cell[2],y:cell[1]+norm()*cell[3],phase:TAU*rand()};
   const cloudSize=(13+37.5*rand()**1.3)*(far?1.53:1.00);
   const swatch=cell[4];if(body)shade=swatch;
   const color0=parseInt(points[i].color.slice(1),16),key=color0+'-'+shade;
   if(!dyes.has(key)){const ramp=[];for(let l=0;l<17;l++){
     const v=l/16,hi=ribbon[shade],c=rgb(color0,0)*(1-v)+rgb(hi,0)*v,d=rgb(color0,1)*(1-v)+rgb(hi,1)*v,e=rgb(color0,2)*(1-v)+rgb(hi,2)*v;ramp.push([c|0,d|0,e|0])
   }dyes.set(key,ramp)}
   q.push({x,y,w,h,arch,j,branch,layer,far,close,theta,flow,f,k,lum,shade,depth,offsetX,offsetY,last,body,cloud,cloudSize,ink:shade,weighted:weight<.075,eject:Math.floor(layer*4+flow*4),fan:(weight-.5)*.28,colors:dyes.get(key),rate:j*(.041+.091*flow)*(close?1.65:.91)});
 }
 let W=0,H=0,ratio=1,R=1,X=0,Y=0,buffer,clock=0,frameInk=0,arrive=0,course=1,cp=1,sp=0,hasWake=false,dirty;
 // The final surface is the original transparent canvas. CPU rasterize anti-aliased
 // points into one dirty bitmap update instead of asking Skia to paint over 12,000
 // individually styled rectangles every frame. The bitmap is cleared each draw.
 const GW=22,GH=20,span=.124,Ox=-1.30,Oy=-1.18;
 // Only individual 32px brushes are cached, not images of the silhouette.
 const stamp=ribbon.map(hex=>{
   const c=document.createElement('canvas');c.width=c.height=40;const ctx=c.getContext('2d');const r=rgb(hex,0),g=rgb(hex,1),b=rgb(hex,2);
   const img=ctx.createImageData(40,40);
   const rand=rng(hex);
   for(let y=0;y<40;y++)for(let x=0;x<40;x++){let a=(x-20)/19.5,v=(y-20)/19.5;
    const t=Math.atan2(v,a),edge=.10*Math.cos(3*t+hex%7)+.075*Math.sin(5*t+hex%11);
    let u=Math.hypot(a,v)-edge;const alpha=.84*(1-soft(u))**1.7*(.72+.28*rand());
    const i=4*(y*40+x);img.data[i]=r;img.data[i+1]=g;img.data[i+2]=b;img.data[i+3]=255*alpha;
   }
   ctx.putImageData(img,0,0);return c;
 });
 const glints=[];
 const lead={x:0,y:0,u:0,v:0,strength:0,age:0};
 const ripples=[{x:0,y:0,age:2},{x:0,y:0,age:2}];
 let tail=0,lastAction=0,curlMix=0,pulseActive=false,collapse=1,release=0,reverseInk=0,reverseGate=0;
 let nucleus=0,wakeDrag=false,halo=1,centerX=0,centerY=0;
 let burst=false,pinX=0,pinY=0,pinRadius=0,pinTone=0,finish=0;
 const fronts=Array.from({length:16},(_,i)=>({
   delay:.008+.17*(1-i/15)**1.2,depth:i/15,radial:0,fan:0,heat:0
 }));
 const lens={x:0,y:0,vx:0,vy:0,amount:0,r:.42,active:false};
 let flowU=0,flowV=0,pathX=0,pathY=0,turn=0;
 const tile=new Float32Array(GW*GH*2),wakeInk=new Float32Array(GW*GH),flare=new Float32Array(GW*GH);
 const wake=Array.from({length:5},()=>({x:0,y:0,u:0,v:0,strength:0,age:0}));
 let at=0,oldX=0,oldY=0,elapsed=0,had=false;
 function resize(w,h,cx,cy){ratio=canvas.width/w;W=canvas.width;H=canvas.height;R=Math.min(w*.47,h*.36,314);X=cx+.026*w;Y=cy+.025*h;centerX=cx;centerY=cy;lens.r=Math.max(55,Math.min(138,Math.min(490,Math.max(200,w*1.7),h*.68)*.29))/R;buffer=null;}
 function hide(){had=pulseActive=hasWake=false;flowU=flowV=turn=lead.strength=0;lens.amount=0;lens.active=false;for(const p of wake)p.strength=0;for(const p of ripples)p.age=2}
 function near(x,y){return Math.abs(x-X)<R*1.14&&Math.abs(y-Y)<Math.min(135,R*.49);}
 function add(x,y,u,v,scale){const len=Math.hypot(u,v);if(len<.003)return;const p=wake[at];at=(at+1)%wake.length;Object.assign(p,{x,y,u:u/len,v:v/len,strength:clamp(len*13,0,.45)*scale,age:0})}
 function prep(dt,m,hand,pulse,ctx,towardDark){
  clock+=dt;glints.length=0;const x=(hand.x-X)/R,y=(hand.y-Y)/R,enabled=hand.strength>.07;
  wakeDrag=hand.dragging===true;
  const diff=Math.hypot(x-oldX,y-oldY),moving=wakeDrag&&enabled&&hand.moved&&had&&diff<.46&&Math.abs(x)<1.26&&Math.abs(y)<.72;
  const lensOn=enabled&&!wakeDrag,motion=1-Math.exp(-dt*18),fading=1-Math.exp(-dt*13);
  if(lensOn){
    if(!lens.active&&lens.amount<.022){lens.x=x;lens.y=y;}
    lens.x+=(x-lens.x)*motion;lens.y+=(y-lens.y)*motion;
  }
  lens.active=lensOn;lens.amount+=((lensOn?hand.strength:0)-lens.amount)*fading;
  lens.vx+=((lensOn?hand.vx:0)-lens.vx)*motion;lens.vy+=((lensOn?hand.vy:0)-lens.vy)*motion;
  if(!had&&enabled){pathX=x;pathY=y;flowU=flowV=0;}
  const vx=moving?(x-oldX)/Math.max(.013,dt):0,vy=moving?(y-oldY)/Math.max(.013,dt):0;
  const settle=1-Math.exp(-dt*(moving?18:6.9)),follow=1-Math.exp(-dt*23);
  const oldU=flowU,oldV=flowV;
  flowU+=(clamp(vx,-7,7)-flowU)*settle;flowV+=(clamp(vy,-7,7)-flowV)*settle;
  const cross=oldU*flowV-oldV*flowU;
  turn+=(clamp(cross*.83,-1,1)-turn)*(1-Math.exp(-dt*9.8));
  const speed=Math.hypot(flowU,flowV),strength=soft((speed-.11)/3.9)*(Math.abs(hand.spin)>.34?.64:.55);
  if(enabled&&moving){pathX+=(x-pathX)*follow;pathY+=(y-pathY)*follow;}
  else{pathX+=flowU*dt*.063;pathY+=flowV*dt*.063;}
  lead.x=pathX;lead.y=pathY;lead.strength+=(strength-lead.strength)*settle;lead.age=0;if(moving)lead.strength=Math.min(lead.strength,strength+.084);
  if(speed>.035){lead.u=flowU/speed;lead.v=flowV/speed;}
  if(moving&&speed>.4&&elapsed>.069){
      add(pathX,pathY,flowU*.019,flowV*.019,.39);elapsed=0;
  }
  if(pulse.serial!==lastAction){
      if(near(pulse.x,pulse.y)){
          const p=ripples[tail];tail=(tail+1)%ripples.length;
          p.x=(pulse.x-X)/R;p.y=(pulse.y-Y)/R;p.age=0;
      }
      lastAction=pulse.serial;
  }
  pulseActive=false;for(const p of ripples){p.age+=dt;if(p.age<1.25)pulseActive=true;}
  had=enabled;oldX=x;oldY=y;elapsed+=dt;hasWake=lead.strength>.009||lens.amount>.009||pulseActive;
  curlMix+=((towardDark?1:0)-curlMix)*(1-Math.exp(-dt*11));

  for(const p of wake){p.age+=dt;p.strength*=Math.exp(-dt*1.52);p.x+=p.u*dt*.15;p.y+=p.v*dt*.15;if(p.strength>.009)hasWake=true}
  if(hasWake){
    for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){
      const x=Ox+i*span,y=Oy+j*span,k=2*(j*GW+i);let tx=0,ty=0,lum=0,travel=0;
      for(let slot=-1;slot<wake.length;slot++){const p=slot<0?lead:wake[slot];if(p.strength<.009)continue;
        const a=x-p.x,b=y-p.y,l=a*p.u+b*p.v,c=b*p.u-a*p.v,mw=.255+.075*p.age,ml=.545+.18*p.age;
        const d=(l+.11)**2/(ml*ml)+c*c/(mw*mw);if(d>3)continue;
        const w=(1-d/3)**3*p.strength;
        const primary=slot<0;
        // Dust is drawn into the sides of a moving ribbon, then peels away
        // in its curl. Signed velocity dies at rest; there is no cursor zoom.
        const core=(1-.31*clamp(Math.abs(c)/mw));
        const ad=w*core*(primary?.42:.24);
        const across=w*(primary?.41:.29)*clamp(-c/mw,-1,1);
        const roll=w*(.12*(l+.10)/ml*clamp(c/mw,-1,1)+.27*turn*clamp((l+.06)/ml,-1,1));
        tx+=(ad+roll)*p.u-(across+roll)*p.v;
        ty+=(ad+roll)*p.v+(across+roll)*p.u;
        travel+=w;

      }
      if(lens.amount>.009){
        // The dark spiral's exact falloff and inward pull, on the same fixed
        // CSS-pixel scale. Applying it by local displacement keeps the edge
        // seamless and the rest of the painting still.
        const dx=x-lens.x,dy=y-lens.y,r=lens.r,k=1-(dx*dx+dy*dy)/(r*r);
        if(k>0){const w=k*k*lens.amount;tx+=(-.37*dx+.14*r*lens.vx)*w;ty+=(-.37*dy+.14*r*lens.vy)*w;travel+=w*.49;}
      }
      if(pulseActive)for(const p of ripples){if(p.age>=1.25)continue;
        const xx=x-p.x,yy=y-p.y,d=Math.hypot(xx,yy),r=.045+p.age*.81;
        const front=1-soft(Math.abs(d-r)/.145);
        const shoulder=1-soft(Math.abs(d-r*.56)/.162);
        const fall=(1-p.age/1.25)**1.8;
        lum+=front*fall;const push=(front*.139-shoulder*.031)*fall/Math.max(.035,d);
        const twist=front*fall*.054/Math.max(.035,d);
        tx+=xx*push-yy*twist;ty+=yy*push+xx*twist;
      }
      tile[k]=clamp(tx,-.25,.25);tile[k+1]=clamp(ty,-.25,.25);wakeInk[k/2]=Math.min(.85,travel*.94);flare[k/2]=Math.min(1,lum);
    }
  }
  if(!buffer||buffer.width!==W||buffer.height!==H)buffer=ctx.createImageData(W,H);
  else if(dirty){
    const bytes=buffer.data, i0=dirty[0],i1=dirty[2]+1;
    for(let j=dirty[1];j<=dirty[3];j++)bytes.fill(0,4*(j*W+i0),4*(j*W+i1));
  }
  dirty=[W,H,-1,-1];
 }
 function pose(m,ink,burstReturn=false){
  arrive=soft((m-.20)/.79);const g=Math.sin(Math.PI*clamp(m/.97));course=1-.56*g*g;
  cp=Math.cos(.82*g);sp=Math.sin(.82*g);frameInk=Math.round(16*clamp(ink));
  // Darkward only: contract, hold briefly, then let the same identities fly
  // out into the moving original orbits. The release is fast initially and
  // runs out of energy as its arms approach their original positions.
  const seconds=(1-m)*BURST_DURATION;
  const t=burstReturn?Math.min(.365,seconds*.365/CRUSH):1-m;
  const charge=soft(t/.365);
  collapse=1-.9993*charge;
  // Retain the residual blend on re-entering light mode from settled dark.
  const raw=clamp((t-.457)/.543);
  const f=raw*raw/(raw+.035)*1.035;
  release=clamp(1-(1-f)**2.41);
  reverseGate=curlMix;
  reverseInk=soft((t-.246)/.128);
  // The burst hold draws a single pin of light instead of overprinting
  // the nearly coincident particles.
  const seal=soft((t-.318)/.047);
  burst=burstReturn&&reverseGate>.001;
  finish=pinX=pinY=pinRadius=pinTone=0;
  if(burst){
    const flight=clamp((seconds-LAUNCH)/(BURST_DURATION-LAUNCH));
    release=burstFlight(flight,0,.5);
    finish=reverseGate*soft((flight-.699)/.275);
    const h=clamp((seconds-CRUSH)/HOLD),tremor=burstTremor(seconds);
    const tension=Math.sin(Math.PI*h)**2;
    pinX=2.5*tremor;pinY=1.15*tension*Math.sin(9*Math.PI*h+.2);
    pinRadius=tension*.25+tremor*1.06;pinTone=tension*.045+tremor*.09;
    for(const band of fronts){
      const u=clamp((flight-band.delay)/(1-band.delay));
      const b=band.radial=burstFlight(flight,band.delay,band.depth);
      // A little local ejecta scatter, never a second, rotated spiral.
      // The bias and its first derivative vanish at the live endpoint.
      band.fan=b*(1-u)**2*2.4;
      band.heat=soft(u/.19)*(1-soft((u-.14)/.61));
    }
  }
  const open=soft(release/(burst?.168:.142));
  nucleus=reverseGate*seal*(1-open);
  halo=1-reverseGate*soft((t-.165)/.175)*(1-soft((release-.072)/.56));

 }
 function writeGrain(src,off,r,g,b,opacity){
   if(opacity<.007)return;opacity=Math.min(.91,opacity);
   const z=src[off+3];
   if(z===0){src[off]=r;src[off+1]=g;src[off+2]=b;src[off+3]=opacity*255;return;}
   const keep=z*(1-opacity)/255,a=keep+opacity,f=opacity/a,k=1-f;
   src[off]=r*f+src[off]*k;src[off+1]=g*f+src[off+1]*k;src[off+2]=b*f+src[off+2]*k;src[off+3]=a*255;
 }
 function grain(xs,ys,r,g,b,opacity,size){
  const x=xs*ratio,y=ys*ratio,ix=Math.floor(x),iy=Math.floor(y);
  if(ix<1||iy<1||ix>W-3||iy>H-3)return;
  const a=x-ix,c=y-iy,src=buffer.data,k=4*(iy*W+ix);
  const bias=size>.94?.09:0;
  writeGrain(src,k,r,g,b,opacity*((1-a)*(1-c)+bias));writeGrain(src,k+4,r,g,b,opacity*(a*(1-c)+bias));
  writeGrain(src,k+4*W,r,g,b,opacity*((1-a)*c+bias));writeGrain(src,k+4*(W+1),r,g,b,opacity*(a*c+bias));
  if(size>1.19){writeGrain(src,k-4,r,g,b,opacity*.095);writeGrain(src,k+4*(2*W),r,g,b,opacity*.085);}
  dirty[0]=Math.min(dirty[0],ix-1);dirty[1]=Math.min(dirty[1],iy);dirty[2]=Math.max(dirty[2],ix+1);dirty[3]=Math.max(dirty[3],iy+2);
 }
 function drawPoint(o,i,ctx,m,cx,cy,detail,orbitDx=0,orbitDy=0,orbitGlow=0){
  const p=q[i],t=p.theta+p.rate*clock,co=Math.cos(t),si=Math.sin(t);
  let a,b;
  if(p.branch===2){
    const v=.97*co;
    a=p.x+(p.w*1.30)*v+p.offsetX;
    b=.135*Math.sin(4.25*a+.32)+Math.sign(si)*(p.layer===1?.031:.082)+p.offsetY*.72+.031*Math.sin(clock*.35+p.layer+a*4);
  }else{
    const fold=.076*Math.sin(t*3+p.arch)+.10*Math.sin(t*2+p.k*3);
    const roll=.055*Math.sin(clock*.29+p.arch+p.layer*.5);
    a=p.x+p.w*co*p.f+p.offsetX+.05*si+roll;
    b=p.y+p.h*(si*p.f+fold*1.55)+p.offsetY-.05*co+.13*roll;
  }
  // Similar weak slope to the reference; two unequal bays of blue, with a faint transverse wash at centre.
  let ux=a+.050*b,uy=.095*a+.83*b;
  if(p.branch===2){ux+=.04;uy+=p.shade>=5?-.145:.043;}
  // Particle bodies act as translucent scallops. They are individually advected
  // through the same flow as grains and are never baked together.
  if(p.body){
    const j=p.cloud,t=clock*(.16+.29*p.flow)+j.phase;
    const shear=.022+.036*p.depth;
    ux=j.x+.06*ux+shear*Math.sin(t+.83*j.x);
    uy=j.y+.08*uy+shear*.71*Math.cos(t*.96+1.9*j.y);
  }
  let nudge=0,swirl=0;
  if(hasWake){
    let gx=clamp((ux-Ox)/span,0,GW-1.001),gy=clamp((uy-Oy)/span,0,GH-1.001),j=gx|0,k=gy|0,h=2*(k*GW+j),a=gx-j,b=gy-k;
    const su=(1-a)*(1-b),sv=a*(1-b),tu=(1-a)*b,tv=a*b;const o=h/2;swirl=su*wakeInk[o]+sv*wakeInk[o+1]+tu*wakeInk[o+GW]+tv*wakeInk[o+GW+1];
    const base=.76+.34*p.depth,amount=base*(1+swirl*(p.body?-.19:p.far?.65:.29));
    ux+=amount*(su*tile[h]+sv*tile[h+2]+tu*tile[h+GW*2]+tv*tile[h+GW*2+2]);
    uy+=amount*(su*tile[h+1]+sv*tile[h+3]+tu*tile[h+GW*2+1]+tv*tile[h+GW*2+3]);
    if(pulseActive){const a=h/2;nudge=su*flare[a]+sv*flare[a+1]+tu*flare[a+GW]+tv*flare[a+GW+1];}
  }
  const dx=o.x-cx,dy=o.y-cy,ox=cx+(dx*cp-dy*sp)*course,oy=cy+(dx*sp+dy*cp)*course;
  let x=ox+(X+R*ux-ox)*arrive,y=oy+(Y+R*uy-oy)*arrive;
  let heat=0;
  if(reverseGate>.001){
      // Compact coordinates come from the same nebular location. Destination
      // coordinates are the live dark particle positions, not a second star set.
      const a=X+R*ux-cx,b=Y+R*uy-cy,n=a*collapse,v=b*collapse*.91;
      // Aim straight at each point's live, time-phased orbit, not toward a
      // separate draft spiral. Slight radial staging favors near/deeper grains
      // without imposing an angular offset. The bias and its slope both vanish
      // at full extension, so the finish inherits native orbital velocity.
      const ease=1-release;
      const staging=release*(1+ease*ease*(.22*(p.depth-.5)-.22*o.reach));
      let rx=cx+n+(dx+orbitDx-n)*staging,ry=cy+v+(dy+orbitDy-v)*staging;
      if(burst){
          const band=fronts[p.eject],side=band.fan*p.fan;
          rx=cx+n+(dx+orbitDx-n)*band.radial-dy*side;
          ry=cy+v+(dy+orbitDy-v)*band.radial+dx*side;
          heat=band.heat*reverseGate;
      }
      // Reverse direction may change mid-flight; keep the poses continuous
      // by damping their blend instead of snapping to an opposite timeline.
      x+=(rx-x)*reverseGate;y+=(ry-y)*reverseGate;
  }
  if(finish){o.returnX=x;o.returnY=y;if(finish>.999)return;}
  const continuity=1-.31*arrive+.10*Math.sin(Math.PI*m),focus=p.close?.99:p.far?.65:.81;
  const alpha=clamp(((o.opacity+orbitGlow)*(1-arrive)+p.lum*focus*arrive)*continuity*(i<lowCount?1:detail))*(1-nucleus)*(1-finish);
  const size=o.size*(1-arrive)+(p.weighted?1.35:p.close?1.02:.71)*arrive;
  const color=p.colors[frameInk],ray=m>.81&&((p.last&&p.weighted)||(!p.far&&p.branch!==2&&i%45===0));
  const forwardMist=p.body?soft((m-.36)/.59):0;
  const mist=forwardMist*(1-reverseGate*reverseInk);
  if(mist>0){
    const size=p.cloudSize*(.25+.75*arrive)*Math.min(1,R/240)*(1-reverseGate*(1-collapse)*.77);
    const weight=mist*(1-nucleus)*(1-finish)*(.17+.31*p.depth)*(p.ink===3?.91:p.ink>4?1.03:1);
    glints.push(x,y,size,p.ink,weight,0);
    if(p.far&&p.ink<3)glints.push(x+p.offsetX*R*.65,y+p.offsetY*R*.72,size*1.64,3,weight*.24,0);
  }
  if(mist<.98){
    const brightness=alpha*(p.far?.55:1)*(1-mist)*(1+.35*swirl);
    if(heat>.03&&p.weighted){
      // Brief hot fragments leave individual tails towards the source.
      const lit=heat*(p.close?.57:.35),trail=heat*(.010+.021*p.flow);
      grain(x-(x-cx)*trail,y-(y-cy)*trail,131,186,235,brightness*lit*.50,size);
      grain(x,y,color[0]+(226-color[0])*lit,color[1]+(220-color[1])*lit,color[2]+(237-color[2])*lit,brightness*(1+.25*lit),size+.34*lit);
    }else grain(x,y,color[0],color[1],color[2],brightness,size+swirl*.42);
  }
  if(nucleus<.96&&(ray||(nudge>.14&&i%9===0)||(swirl>.27&&!p.body&&i%16===1))){const shine=nudge*.95+swirl*.28;glints.push(x+.18,y+.14,1.19+(i%5===0?.48:0)+shine*.55,0,Math.min(1,alpha*.95+shine*.76)*(1-nucleus),1);}
 }
 function flush(ctx){
  if(dirty[2]>=dirty[0])ctx.putImageData(buffer,0,0,dirty[0],dirty[1],dirty[2]-dirty[0]+1,dirty[3]-dirty[1]+1);
  ctx.fillStyle='#fffaf2';
  for(let l=0;l<glints.length;l+=6){
    if(glints[l+5])continue;
    const x=glints[l],y=glints[l+1],r=glints[l+2];
    ctx.globalAlpha=glints[l+4];ctx.drawImage(stamp[glints[l+3]],x-r*.5,y-r*.5,r,r);
  }
  for(let l=0;l<glints.length;l+=6){if(glints[l+5]){const r=glints[l+2];ctx.globalAlpha=glints[l+4];ctx.fillRect(glints[l]-r*.5,glints[l+1]-r*.5,r,r)}}
  if(nucleus>.004){
    ctx.globalAlpha=nucleus*(.92+pinTone);ctx.fillStyle='#a5d9f3';
    ctx.beginPath();ctx.arc(centerX+pinX,centerY+pinY,2.35+pinRadius,0,TAU);ctx.fill();
    ctx.globalAlpha=nucleus;ctx.fillStyle='#edfaff';
    ctx.beginPath();ctx.arc(centerX+pinX,centerY+pinY,1.46+.45*pinRadius,0,TAU);ctx.fill();
  }

 }
 return {prep,drawPoint,resize,hide,pose,near,flush,halo:()=>halo,returning:()=>reverseGate>.001,finish:()=>finish};
}
