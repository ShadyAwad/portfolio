import { reef } from './daylight-reef.js';
import { BURST_DURATION } from './stellar-return.js';
import { createField, displace, lowCount, particleCount, project } from './current-particles.js';

// 1.0 preserves the original orbit rate. 0.7 runs autonomous paths at 70%.
export const GALAXY_ORBIT_SPEED_MULTIPLIER = .4;

export function mountCurrents(canvas, { grid, quality, reset } = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal };
    let particles;
    let light = document.documentElement.dataset.theme === 'light';
    let scene, mix=light?1:0, aim=mix, ink=mix;
    let burstReturn=false;
    const hand = { x: 0, y: 0, vx: 0, vy: 0, strength: 0, speed: 0, spin: 0 };
    const pulse = { x: 0, y: 0, age: 1, serial: 0 };
    let width, height, scale, radius, cx, cy, bloom;
    let raf, last, time = 0, detail = 1, pressure = 0, low = innerWidth < 650;
    let skyNearShowcase=true;
    const skySections=new Map();
    const showcaseCopy=document.querySelector('#architectural-showcase-card .stanza-summary');
    let featherRAF=0,featherValue='';
    const ramp=x=>{const q=Math.max(0,Math.min(1,x));return q*q*(3-2*q)};
    function updateShowcaseFeather(){
        featherRAF=0;
        let mask='';
        if(light&&showcaseCopy&&!canvas.hidden&&width>50){
            const copy=showcaseCopy.getBoundingClientRect();
            if(copy.width&&copy.height&&copy.left<width-12&&copy.right>0){
                const room=height*.195,t=height*.43;
                const overlap=ramp((t+room-copy.top)/room)*ramp((copy.bottom-t+room)/room);
                if(overlap>.012){
                    const solid=width*.88;
                    const end=Math.min(solid,Math.max(40,copy.left+16));
                    const start=Math.max(0,end-Math.min(135,width*.215));
                    const a=(1-.78*overlap).toFixed(3);
                    // Only the last wisps feather away beneath the copy.
                    // The rest of the original fixed field and its motion are untouched.
                    mask='linear-gradient(to right,black '+start.toFixed(1)+'px,rgba(0,0,0,'+a+') '+end.toFixed(1)+'px,rgba(0,0,0,'+a+') 88%,transparent)';
                }
            }
        }
        if(mask!==featherValue){canvas.style.maskImage=mask;featherValue=mask;}
    }
    const queueShowcaseFeather=()=>{if(!featherRAF)featherRAF=requestAnimationFrame(updateShowcaseFeather)};
    function triggerPulse(x,y){
        if(aim>0&&(!scene?.near(x,y)))return;
        pulse.x=x;pulse.y=y;pulse.age=0;pulse.serial++;
    }
    const input={x:0,y:0,t:0,firstX:0,firstY:0,firstT:0,dirty:false,armed:false};
    let daylightDue=0,lastDayInput=-1000;
    function applyDaylightPointer(){
        if(!input.dirty)return false;
        const dt=Math.max(4,input.t-(input.armed?stamp:input.firstT)),oldX=input.armed?hand.x:input.firstX,oldY=input.armed?hand.y:input.firstY;
        hand.vx=Math.max(-1,Math.min(1,(input.x-oldX)/dt));hand.vy=Math.max(-1,Math.min(1,(input.y-oldY)/dt));hand.speed=Math.min(1,Math.hypot(hand.vx,hand.vy));
        hand.x=input.x;hand.y=input.y;stamp=input.t;
        input.armed=hover||!!drag;input.dirty=false;
        if(drag&&Math.hypot(hand.x-drag.x,hand.y-drag.y)>5)drag.moved=true;
        return true;
    }
    let hover = false, drag, direction = 1, stamp = 0, pageActive = true;

    const mist = document.createElement('canvas');
    mist.width = mist.height = 32;
    const brush = mist.getContext('2d');
    const gas = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    gas.addColorStop(0, '#44bbee80'); gas.addColorStop(.38, '#308bd540'); gas.addColorStop(1, '#316ac500');
    brush.fillStyle = gas; brush.fillRect(0, 0, 32, 32);

    function setQuality(value) {
        low = value;
        pressure = 0;
        quality?.setAttribute('aria-pressed', String(low));
    }
    function advanceMix(dt) {
        if(mix===aim)return;
        const duration=aim?2.5:BURST_DURATION;
        const step=dt*(1/duration);
        mix=Math.abs(mix-aim)<=step?aim:mix+(aim>mix?step:-step);
    }
    function paintSpiral(p,i,dt,prevX,prevY,weight=1,glow,glowOnly=false){
        if (grid && (p.x < -radius || p.x > width + radius)) return;
        if(glow===undefined)glow=displace(p,hand,pulse,radius,dt);
        const x=glowOnly?p.returnX:p.screenX;
        const y=glowOnly?p.returnY:p.screenY;
        const alpha = Math.min(1, p.opacity + glow) * (i < lowCount ? 1 : detail) * weight;
        const size = p.size * Math.min(1.16, .61 + width / 2000);
        if (p.mist) {
            const spread = size * (12 + p.reach * 12);
            ctx.globalAlpha = alpha * .19;
            ctx.drawImage(mist, x - spread / 2, y - spread / 2, spread, spread);
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = light && !glowOnly ? p.lightColor : p.color;
        ctx.fillRect(x, y, size, size);
        // A fine companion grain resolves substructure without a separate orbit solve.
        ctx.globalAlpha = alpha * .66;
        ctx.fillRect(x + scale * p.grainX, y + scale * p.grainY, size * .74, size * .74);
        if (!glowOnly && i % 11 === 0 && dt > 0 && prevX && Math.abs(prevX - x) + Math.abs(prevY - y) < 12) {
            ctx.globalAlpha = alpha * .35;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.beginPath(); ctx.moveTo(prevX, prevY); ctx.lineTo(x, y); ctx.stroke();
        }
    }
    function render(dt) {
        const ease = -Math.expm1(-dt * 8);
        detail += ((low ? 0 : 1) - detail) * ease;
        hand.strength += ((hover || drag ? 1 : 0) - hand.strength) * ease;
        hand.spin += ((drag ? direction : 0) - hand.spin) * ease;hand.dragging=!!drag;
        hand.speed *= Math.exp(-dt * 3);
        hand.vx *= Math.exp(-dt * 3); hand.vy *= Math.exp(-dt * 3);
        pulse.age = Math.min(1, pulse.age + dt);
        ink+=(Number(light)-ink)*Math.min(1,dt*8.3);
        ctx.clearRect(0, 0, width, height);
        if(mix===0){ctx.fillStyle=bloom;ctx.fillRect(cx-scale,cy-scale,scale*2,scale*2);}
        if(mix>0){scene.prep(dt,mix,hand,pulse,ctx,aim===0);scene.pose(mix,ink,burstReturn)}
        const finish=mix>0&&burstReturn?scene.finish():0;
        const nearOrbit=mix>0&&mix<.24&&scene.returning()?1-mix/.24:0;
        const nativeBlend=nearOrbit*nearOrbit*(3-2*nearOrbit);
        const nativeEase=-Math.expm1(-dt*12);
        const count = detail < .002 ? lowCount : particleCount;
        for (let i = 0; i < count; i++) {
            const p = particles[i], prevX = p.screenX, prevY = p.screenY;
            if(mix<1)project(p, time * GALAXY_ORBIT_SPEED_MULTIPLIER, scale, cx, cy);else{p.x=cx;p.y=cy;}
            if(mix>0){
                // The live spiral keeps advancing through the morph. Recover its
                // native pointer motion as the arms finish, including clearing
                // stale dark offsets, instead of restoring those on the last tick.
                if(nativeBlend){
                    const glow=displace(p,hand,pulse,radius,dt,nativeEase);
                    scene.drawPoint(p,i,ctx,mix,cx,cy,detail,p.dx*nativeBlend,p.dy*nativeBlend,glow*nativeBlend);
                    if(finish)p.returnGlow=glow*nativeBlend;
                }else scene.drawPoint(p,i,ctx,mix,cx,cy,detail);
                continue;
            }
            paintSpiral(p,i,dt,prevX,prevY);
        }
        if(mix>0){
            scene.flush(ctx);
            if(finish){
                // Phase the ordinary spiral's actual optical grain in on the
                // same particle coordinates. This avoids a brightness step
                // between the ejection raster and the native resting artwork.
                for(let i=0;i<count;i++)paintSpiral(particles[i],i,0,0,0,finish,particles[i].returnGlow||0,true);
            }
            if(mix<1){
                // putImageData overwrites old pixels instead of alpha blending. Draw
                // the fading glow BEHIND the fresh point pixels so dirty bounds never
                // carve a rectangular hole out of it.
                ctx.globalCompositeOperation='destination-over';
                ctx.globalAlpha=(1-mix)**1.55*scene.halo();
                ctx.fillStyle=bloom;ctx.fillRect(cx-scale,cy-scale,scale*2,scale*2);
                ctx.globalCompositeOperation='source-over';
            }
        }
        ctx.globalAlpha=1;
    }

    function frame(now) {
        const elapsed = now - last;
        if(aim>0||mix>0){
            // Fixed ceiling even on 120/144/165 Hz displays. Never latch light
            // mode into the old global 30fps quality flag after a busy transition.
            const interactive=!!drag||input.dirty||(hover&&now-lastDayInput<190)||pulse.age<1||mix!==aim;
            const period=interactive?1000/60:1000/(skyNearShowcase?30:15);
            if(!daylightDue)daylightDue=now;
            if(now+1.4<daylightDue&&!(input.dirty&&elapsed>=14.8&&!input.armed)){raf=requestAnimationFrame(frame);return;}
            daylightDue=Math.max(daylightDue+period,now+period*.54);
            const dt=Math.min(.12,elapsed/1000);last=now;
            const moved=applyDaylightPointer();hand.moved=moved;if(moved)lastDayInput=now;
            advanceMix(dt);
            if(mix<1)time+=dt;
            render(dt);
            if(mix===0||mix===1)burstReturn=false;
            if(mix===0)daylightDue=0;
            raf=requestAnimationFrame(frame);return;
        }
        const capped = low || (mix===aim && (grid && !hover && !drag && pulse.age >= 1 && hand.strength < .01));
        if (!capped || elapsed >= 1000 / 30 - 1) {
            const start = performance.now();
            last = now;
            const dt = Math.min(.12, elapsed / 1000);
            advanceMix(dt);
            if(mix<1)time+=dt;
            render(dt);
            pressure = Math.max(0, pressure + (performance.now() - start > 11 || elapsed > 35 ? 1 : -1));
            if (!low && !capped && pressure > 18) setQuality(true);
        }
        raf = requestAnimationFrame(frame);
    }
    function release() {
        if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
        drag = undefined;
        hover = false;input.armed=false;
    }
    function sync() {
        cancelAnimationFrame(raf);
        release();input.dirty=input.armed=false;daylightDue=0;lastDayInput=-1000;hand.moved=false;
        hand.spin = hand.strength = hand.vx = hand.vy = hand.speed = 0;
        pulse.age = 1;
        if (canvas.hidden || document.hidden || !pageActive) {scene?.hide();return;}
        if (motion.matches) {
            mix=ink=aim;burstReturn=false;for (const p of particles) p.dx=p.dy=0;
            detail = low ? 0 : 1;
        }
        render(0);
        last = performance.now();
        if (!motion.matches) raf = requestAnimationFrame(frame);
    }
    function resize() {
        width = grid ? Math.max(0, Math.floor(grid.getBoundingClientRect().left)) : innerWidth;
        height = innerHeight;
        if (grid) {
            canvas.hidden = width < 48;
            canvas.style.width = width + 'px';
            if (canvas.hidden) { sync(); return; }
        }
        particles ??= createField();scene??=reef(canvas,particles);
        const dpr = Math.min(devicePixelRatio, width < 650 ? 1 : 1.35);
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        scale = Math.min(width * .56, height * .86);
        if (grid) scale = Math.min(490, Math.max(200, width * 1.7), height * .68);
        radius = Math.max(55, Math.min(138, scale * .29));
        cx = width * (grid ? .46 : .52); cy = height * (grid ? .43 : .54);
        scene.resize(width,height,cx,cy);updateBloom();queueShowcaseFeather();
        sync();
    }
    function updateBloom() {
        bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * .62);
        bloom.addColorStop(0, '#65dcea70'); bloom.addColorStop(.055, '#2994be50');
        bloom.addColorStop(.24, '#153d7630'); bloom.addColorStop(1, '#0b245000');
    }
    const theme = new MutationObserver(() => {
        light = document.documentElement.dataset.theme === 'light';
        const next=light?1:0;if(aim===next)return;
        if(next===0)burstReturn=true;
        else if(mix===0)burstReturn=false;
        aim=next;queueShowcaseFeather();
        if(canvas.hidden||document.hidden||motion.matches){mix=ink=aim;burstReturn=false;}
        canvas.setAttribute('aria-label',light?'Send a ripple through the stellar nebula':'Pulse spiral currents');sync();
    });
    // This canvas is fixed to the viewport, not to the intro. Section visibility
    // only budgets idle animation: scrolling cannot clear the artwork, interrupt
    // a theme switch, or reset an in-flight pointer ripple.
    const dayViewport='IntersectionObserver' in window&&grid?new IntersectionObserver(entries=>{
        for(const e of entries)skySections.set(e.target,e.isIntersecting);
        skyNearShowcase=[...skySections.values()].some(Boolean);
    },{rootMargin:'60px 0px'}):null;
    for(const id of ['profile-card','architectural-showcase-card']){
        const section=document.getElementById(id);
        if(section&&dayViewport){skySections.set(section,true);dayViewport.observe(section);}
    }
    const label=()=>{const ar=document.documentElement.lang==='ar';canvas.setAttribute('aria-label',light?(ar?'???? ?????? ??????':'Send a ripple through the stellar nebula'):(ar?'???? ???????? ?????????':'Pulse spiral currents'))};
    const language=new MutationObserver(()=>{label();queueShowcaseFeather()});language.observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});label();
    theme.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
    canvas.addEventListener('pointermove', e => {
        if (!e.isPrimary || motion.matches) return;
        if(aim>0||mix>0){
            if(!input.dirty&&!input.armed){input.firstX=e.clientX;input.firstY=e.clientY;input.firstT=e.timeStamp;}
            input.x=e.clientX;input.y=e.clientY;input.t=e.timeStamp;input.dirty=true;
            hover=true;return;
        }
        const dt = Math.max(12, e.timeStamp - stamp), k = 1 / dt;
        hand.vx = Math.max(-1, Math.min(1, (e.clientX - hand.x) * k));
        hand.vy = Math.max(-1, Math.min(1, (e.clientY - hand.y) * k));
        hand.speed = Math.min(1, Math.hypot(hand.vx, hand.vy));
        hand.x = e.clientX; hand.y = e.clientY; stamp = e.timeStamp;
        if (drag && Math.hypot(hand.x - drag.x, hand.y - drag.y) > 5) drag.moved = true;
        hover = true;
    }, {...options,passive:true});
    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || motion.matches) return;
        hand.x = e.clientX; hand.y = e.clientY; stamp = e.timeStamp;
        drag = { id: e.pointerId, x: hand.x, y: hand.y, moved: false };
        direction = hand.x > cx ? 1 : -1;
        canvas.setPointerCapture(e.pointerId);
    }, options);
    canvas.addEventListener('pointerup', e => {
        if (drag?.id !== e.pointerId) return;
        applyDaylightPointer();
        if (!drag.moved&&e.type==='pointerup') triggerPulse(e.clientX,e.clientY);
        release();
    }, options);
    canvas.addEventListener('lostpointercapture', release, options);
    canvas.addEventListener('pointercancel', release, options);
    canvas.addEventListener('pointerleave', () => { if (!drag) {hover=false;input.armed=false;} }, options);
    canvas.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && !motion.matches) {
            e.preventDefault();if(!e.repeat)triggerPulse(cx,cy);
        }
    }, options);
    quality?.addEventListener('click', () => { setQuality(!low); if (motion.matches) sync(); }, options);
    reset?.addEventListener('click', () => {
        time = 0;
        for (const p of particles) p.dx = p.dy = 0;
        sync();
    }, options);
    window.addEventListener('scroll',queueShowcaseFeather,{...options,passive:true});
    window.addEventListener('resize', resize, options);
    motion.addEventListener('change', sync, options);
    document.addEventListener('visibilitychange', sync, options);
    window.addEventListener('pagehide', () => { pageActive = false; sync(); }, options);
    window.addEventListener('pageshow', () => { pageActive = true; sync(); }, options);
    setQuality(low);
    resize();
    return () => { cancelAnimationFrame(raf);cancelAnimationFrame(featherRAF); release(); theme.disconnect(); events.abort();dayViewport?.disconnect();language.disconnect(); };
}
