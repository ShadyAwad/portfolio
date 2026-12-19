import { mountStellarLifecycle } from './stellar-lifecycle.js';
import './space-atmosphere.css';
import './galaxy.css';
import { mountCurrents } from './spiral-currents.js';
import { mountStarfield } from './starfield.js';
import { createStellarLayers } from './stellar-perspective.js';

const atmosphere = document.querySelector('.space-atmosphere');
const comet = atmosphere.querySelector('.space-comet');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const events = new AbortController();
const { signal } = events;
let timer;
let inPage = true;
const active = () => inPage && !document.hidden;
const canvas = document.getElementById('starfield');
const grid = document.getElementById('portfolio-grid');
// Interactive particle art is a desktop gutter feature, not just a
// visually hidden mobile canvas. Never mount its controller on handhelds,
// including landscape/desktop-site browser modes when touch is primary.
const desktopLayout = matchMedia('(min-width: 980px)');
const touchPrimary = matchMedia('(hover: none) and (pointer: coarse)');
const isHandheld = navigator.userAgentData?.mobile
    || navigator.userAgentData?.platform === 'Android'
    || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let field, disposeField, disposeStar, starfield, mobileStars;
function unmountSpiral() {
    disposeField?.();
    field?.remove();
    field = disposeField = undefined;
}
function syncSpiral() {
    if (!grid || isHandheld || touchPrimary.matches || !desktopLayout.matches) {
        unmountSpiral();
        return;
    }
    if (field) return;
    field = document.createElement('canvas');
    field.className = 'galaxy-orbit';
    field.tabIndex = 0;
    field.setAttribute('role', 'button');
    field.setAttribute('aria-label', 'Pulse spiral currents');
    canvas.after(field);
    disposeField = mountCurrents(field, { grid });
}
desktopLayout.addEventListener('change', syncSpiral, { signal });
touchPrimary.addEventListener('change', syncAtmosphere, { signal });

function stop() {
    clearTimeout(timer);
    comet.classList.remove('is-flying');
}

function schedule() {
    stop();
    if ((!starfield && !mobileStars) || !active() || motion.matches) return;
    timer = setTimeout(() => {
        if (!active() || motion.matches) return;
        const distance = 38 + Math.random() * 19;
        const drop = 12 + Math.random() * 26;
        const pathX = innerWidth * distance / 100;
        comet.style.setProperty('--comet-top', (6 + Math.random() * 10) + 'px');
        comet.style.setProperty('--comet-distance', distance + 'vw');
        comet.style.setProperty('--comet-drop', drop + 'px');
        comet.style.setProperty('--comet-angle', Math.atan2(drop, pathX) + 'rad');
        comet.style.setProperty('--comet-peak', (.32 + Math.random() * .2).toFixed(2));
        comet.style.setProperty('--comet-duration', (1150 + Math.round(Math.random() * 420)) + 'ms');
        comet.classList.add('is-flying');
    }, 48000 + Math.random() * 26000);
}

comet.addEventListener('animationend', schedule, { signal });
function sync() {
    mobileStars?.classList.toggle('is-paused', !active());
    starfield?.sync();
    schedule();
}
function unmountDesktopSky() {
    stop();
    unmountSpiral();
    starfield?.destroy();
    disposeStar?.();
    starfield = disposeStar = undefined;
}
function mountMobileStars() {
    const group = document.createElement('div');
    group.className = 'handheld-stars';
    group.setAttribute('aria-hidden', 'true');
    // Same compact budget, colors and outward drift as the original space
    // field. The points fade at the start/end of their depth trip, but their
    // individual boxes never need a full-viewport composited surface.
    for (const [layer, stars] of createStellarLayers([41, 32, 25]).entries()) {
        for (const star of stars) {
            const dot = document.createElement('span');
            dot.className = 'handheld-star';
            dot.dataset.depth = layer;
            dot.style.setProperty('--sx', (star.x * 100).toFixed(2) + 'vw');
            dot.style.setProperty('--sy', (star.y * 100).toFixed(2) + 'dvh');
            dot.style.setProperty('--grain', star.size.toFixed(2) + 'px');
            dot.style.setProperty('--shine', (.77 * star.brightness).toFixed(3));
            dot.style.setProperty('--trip', (1 / star.speed).toFixed(2) + 's');
            dot.style.setProperty('--offset', (-star.phase / star.speed).toFixed(2) + 's');
            group.append(dot);
        }
    }
    canvas.after(group);
    return group;
}
function syncAtmosphere() {
    const handheld = isHandheld || touchPrimary.matches;
    document.documentElement.toggleAttribute('data-static-sky', Boolean(handheld));
    if (handheld) {
        // Mobile toolbar movement exposed a black fixed backdrop tile.
        // Handheld page paint is deliberately canvas-free; do not ask the
        // compositor for a transparent full-screen surface on this path.
        unmountDesktopSky();
        mobileStars ??= mountMobileStars();
        sync();
        return;
    }
    mobileStars?.remove();
    mobileStars = undefined;
    disposeStar ??= mountStellarLifecycle();
    syncSpiral();
    starfield ??= mountStarfield(canvas, motion, active);
    sync();
}
document.addEventListener('visibilitychange', sync, { signal });
motion.addEventListener('change', sync, { signal });
window.addEventListener('pagehide', () => {
    inPage = false;
    sync();
}, { signal });
window.addEventListener('pageshow', () => {
    inPage = true;
    sync();
}, { signal });
syncAtmosphere();

if (import.meta.hot) import.meta.hot.dispose(() => {
    events.abort();
    unmountDesktopSky();
    mobileStars?.remove();
});
