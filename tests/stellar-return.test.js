import test from 'node:test';
import assert from 'node:assert/strict';
import {BURST_DURATION,CRUSH,HOLD,LAUNCH,burstFlight,burstTremor} from '../src/components/stellar-return.js';

test('stellar burst holds a single-point envelope for half a second',()=>{
    assert.equal(HOLD,.50);
    assert.equal(LAUNCH-CRUSH,HOLD);
    assert.ok(BURST_DURATION>LAUNCH);
    for(const t of [0,.4,CRUSH,LAUNCH,LAUNCH+.1,BURST_DURATION])assert.ok(Math.abs(burstTremor(t))<1e-10);
    assert.ok(Math.max(...Array.from({length:31},(_,i)=>burstTremor(CRUSH+HOLD*i/30)))>.45);
    assert.ok(Math.min(...Array.from({length:31},(_,i)=>burstTremor(CRUSH+HOLD*i/30)))<-.45);
});

test('ejecta travels in staggered bands with bounded extent and zero end-slip',()=>{
    for(const depth of [0,.25,.5,.75,1]){
        const delay=.008+.17*(1-depth)**1.2;
        assert.equal(burstFlight(delay,delay,depth),0);
        assert.equal(burstFlight(1,delay,depth),1);
        assert.ok(burstFlight(delay+.0001,delay,depth)<1e-6);
        assert.ok(Math.abs(burstFlight(.9999,delay,depth)-1)<1e-7);
        const radii=Array.from({length:101},(_,i)=>burstFlight(i*.01,delay,depth));
        assert.ok(Math.min(...radii)>=0);
        assert.ok(Math.max(...radii)<1.01);
    }
    assert.ok(burstFlight(.28,.008,1)>burstFlight(.28,.178,0)*3);
});
