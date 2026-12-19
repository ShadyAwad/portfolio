// Motion-design model, not an astrophysics simulation.
export const BURST_DURATION=2.78, CRUSH=.80, HOLD=.50, LAUNCH=CRUSH+HOLD;
const unit=x=>Math.max(0,Math.min(1,x));
export function burstFlight(t,delay,depth) {
    const u=unit((t-delay)/(1-delay)),rest=1-u;
    // Particle flights accelerate from zero and decelerate into orbit.
    // Fast thin ejecta lead the layered slower material.
    const speed=u*u*(6+u*(-8+3*u));
    return speed+speed*rest*rest*(.76*depth-.26);
}
export function burstTremor(seconds) {
    const h=unit((seconds-CRUSH)/HOLD),p=Math.PI*h;
    return Math.sin(p)**2*(.58*Math.sin(8*p)+.42*Math.sin(14*p+.67));
}
