import './portfolio-controls.css';
import { bindContactComposer } from './contact-composer.js';

const dock = document.getElementById('contact-dock');
const links = [...dock.children];
const events = new AbortController();
const composer = document.getElementById('contact-composer');
const localizeContact = bindContactComposer(dock.querySelector('[data-contact-open]'), composer, events.signal);
const pointerEffects = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
let centers = [];
let frame = 0;
let pointerX = 0;

function resetDock() {
    cancelAnimationFrame(frame);
    frame = 0;
    centers = [];
    links.forEach(link => link.style.removeProperty('--dock-scale'));
}

dock.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !pointerEffects.matches) return;
    if (!centers.length) centers = links.map(link => {
        const bounds = link.getBoundingClientRect();
        return bounds.left + bounds.width / 2;
    });
    pointerX = event.clientX;
    if (frame) return;
    frame = requestAnimationFrame(() => {
        frame = 0;
        links.forEach((link, index) => {
            const proximity = Math.max(0, 1 - Math.abs(pointerX - centers[index]) / 100);
            link.style.setProperty('--dock-scale', 1 + .34 * proximity ** 2);
        });
    });
}, { signal: events.signal });

dock.addEventListener('pointerleave', resetDock, { signal: events.signal });
dock.addEventListener('pointercancel', resetDock, { signal: events.signal });
dock.querySelector('[data-contact-open]').addEventListener('click', resetDock, { signal: events.signal });
document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetDock();
}, { signal: events.signal });
pointerEffects.addEventListener('change', resetDock, { signal: events.signal });

const toggle = document.querySelector('.configurator-toggle');
const panel = document.getElementById(toggle.getAttribute('aria-controls'));
const openLabel = toggle.querySelector('[data-i18n="configuratorOpen"]');
const closeLabel = toggle.querySelector('[data-i18n="configuratorClose"]');
const studio = document.getElementById('configurator-studio');
const studioHost = studio.querySelector('[data-studio-host]');
const summary = studio.querySelector('summary');
let studioCopy = {};

function syncStudio() {
    const hidden = panel.inert || !studio.open;
    if (studioHost.hidden !== hidden) {
        if (hidden && !panel.inert && studioHost.contains(document.activeElement)) summary.focus({ preventScroll: true });
        studioHost.hidden = hidden;
        studioHost.dispatchEvent(new Event('studio-visibility'));
    }
    summary.textContent = studio.open ? studioCopy.studioClose ?? 'Collapse Design Studio' : studioCopy.studioOpen ?? 'Open Design Studio';
}

studio.addEventListener('toggle', syncStudio, { signal: events.signal });

toggle.addEventListener('click', () => {
    const expanded = toggle.getAttribute('aria-expanded') === 'false';
    if (!expanded && panel.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    toggle.setAttribute('aria-expanded', String(expanded));
    panel.inert = !expanded;
    openLabel.hidden = expanded;
    closeLabel.hidden = !expanded;
    syncStudio();
}, { signal: events.signal });

function revealConfiguratorAnchor() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target || !panel.contains(target)) return;
    for (let node = target; node && node !== panel; node = node.parentElement) {
        if (node instanceof HTMLDetailsElement) node.open = true;
    }
    if (panel.inert) toggle.click();
    requestAnimationFrame(async () => {
        await Promise.allSettled(panel.getAnimations().map(animation => animation.finished));
        if (!panel.inert && location.hash && document.getElementById(id) === target &&
            (() => { try { return decodeURIComponent(location.hash.slice(1)) === id; } catch { return false; } })()) {
            target.scrollIntoView({ block: 'start', behavior: 'instant' });
        }
    });
}
window.addEventListener('hashchange', revealConfiguratorAnchor, { signal: events.signal });
revealConfiguratorAnchor();

export function localizePortfolioControls(copy) {
    localizeContact(copy);
    studioCopy = copy;
    syncStudio();
    dock.setAttribute('aria-label', copy.dockContact ?? 'Contact');
    dock.dir = document.documentElement.dir;
    document.getElementById('profile-card').dir = document.documentElement.dir;
}

if (import.meta.hot) import.meta.hot.dispose(() => {
    composer.close();
    resetDock();
    events.abort();
});
