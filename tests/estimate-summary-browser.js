import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const debug = process.env.STUDIO_CHROME_DEBUG;
const url = process.env.STUDIO_PREVIEW_URL;

export async function checkEstimateSummary(t) {
    async function connect(endpoint) {
        const socket = new WebSocket(endpoint);
        await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
        let id = 0;
        const pending = new Map();
        const errors = [];
        socket.addEventListener('message', ({ data }) => {
            const message = JSON.parse(data);
            if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
            if (!message.id) return;
            const callback = pending.get(message.id);
            pending.delete(message.id);
            if (message.error) callback.reject(Error(message.error.message));
            else callback.resolve(message.result);
        });
        return { socket, errors, command: (method, params = {}) => new Promise((resolve, reject) => {
            pending.set(++id, { resolve, reject });
            socket.send(JSON.stringify({ id, method, params }));
        }) };
    }
    const browser = await connect((await (await fetch(new URL('/json/version', debug))).json()).webSocketDebuggerUrl);
    const { browserContextId } = await browser.command('Target.createBrowserContext');
    const { targetId } = await browser.command('Target.createTarget', { url: 'about:blank', browserContextId });
    const tabs = await (await fetch(new URL('/json/list', debug))).json();
    const page = await connect(tabs.find(tab => tab.id === targetId).webSocketDebuggerUrl);
    t.after(async () => {
        page.socket.close();
        await browser.command('Target.disposeBrowserContext', { browserContextId });
        browser.socket.close();
    });
    const c = page.command;
    const ev = async expression => {
        const result = await c('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
        if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
        return result.result.value;
    };
    const check = async expression => assert(await ev(expression), expression);
    const wait = async expression => {
        for (let i = 0; i < 100; i++) {
            if (await ev(expression)) return;
            await new Promise(resolve => setTimeout(resolve, 50));
        }
        await check(expression);
    };
    const shot = async name => {
        if (process.env.ESTIMATE_SCREENSHOTS) await fs.writeFile(`${process.env.ESTIMATE_SCREENSHOTS}/${name}.png`,
            Buffer.from((await c('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    };
    await c('Page.enable');
    await c('Runtime.enable');
    await c('Page.addScriptToEvaluateOnNewDocument', { source: `
        window.q = s => document.querySelector(s);
        window.click = s => q(s).click();
        window.set = (s,v,type='input') => { if(q(s).type==='checkbox')q(s).checked=v;else q(s).value=v;q(s).dispatchEvent(new Event(type,{bubbles:true})); };
        window.navigationBehavior = null;
        const originalScrollIntoView = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function(options) {
            window.navigationBehavior = options?.behavior;
            return originalScrollIntoView.call(this, options);
        };
    ` });
    await c('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await c('Page.navigate', { url });
    await wait("Boolean(q('.estimate-summary')) && q('#lang-toggle').textContent==='AR'");
    await check("q('.studio-invite').hidden && q('[data-studio-host]').hidden");
    await ev("click('.configurator-toggle');q('#tier').focus();q('#tier').scrollIntoView({block:'center',behavior:'instant'})");
    await shot('v22-basic-calculator');
    await check("q('.studio-invite').hidden");
    const changeTier = async () => {
        await c('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
        await c('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    };
    await changeTier();
    await wait("!q('.studio-invite').hidden");
    await check("q('#studio-invite-title').textContent==='Want to see it take shape?' && !q('.studio-invite').getAnimations().length");
    await ev("q('.studio-invite').scrollIntoView({block:'center',behavior:'instant'})");
    await shot('v22-studio-invitation');
    await ev("click('[data-studio-invite-dismiss]');q('#tier').focus()");
    await changeTier();
    await check("q('.studio-invite').hidden && sessionStorage.getItem('portfolio-studio-invite-dismissed')==='1'");
    // Start a fresh invitation session to exercise the action itself.
    await ev("sessionStorage.removeItem('portfolio-studio-invite-dismissed')");
    await c('Page.reload');
    await wait("Boolean(q('.estimate-summary')) && q('#lang-toggle').textContent==='AR'");
    await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await ev("click('.configurator-toggle');q('#tier').focus()");
    await changeTier();
    await wait("!q('.studio-invite').hidden");
    await ev("q('.studio-invite').scrollIntoView({block:'center',behavior:'instant'})");
    await shot('v22-invitation-normal-motion');
    await ev("q('[data-studio-invite-open]').focus()");
    await c('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await c('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await wait("q('#configurator-studio').open && !q('[data-studio-host]').hidden");
    await check("q('.studio-invite').hidden && document.activeElement===q('#configurator-studio > summary')");
    await check("navigationBehavior==='smooth'");
    // Let the invitation's smooth scroll settle before issuing an instant scroll.
    await ev(`new Promise(resolve => {
        let previous = scrollY;
        let stable = 0;
        function sample() {
            stable = scrollY === previous ? stable + 1 : 0;
            previous = scrollY;
            if (stable >= 5) resolve(true);
            else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
    })`);
    await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'})");
    await wait("q('.estimate-summary').dataset.duplicate==='false'");
    await check("q('[data-estimate-source]').value==='basic' && q('[data-estimate-value]').textContent.includes(q('#price-display').dataset.price)");
    await ev("scrollBy({top:180,behavior:'instant'})");
    await wait("q('.estimate-summary').getBoundingClientRect().top>=0 && q('.estimate-summary').getBoundingClientRect().top<20");
    await shot('v22-studio-estimate');
    await ev("q('.architecture-switch').children[1].click()");
    await check("!q('.architecture-explorer').hidden && q('.estimate-summary').getBoundingClientRect().top<20");
    await shot('v22-system-architecture');
    await ev("q('.architecture-switch').children[0].click()");
    await ev("set('#tier','5');q('#price-display').scrollIntoView({block:'center',behavior:'instant'})");
    await wait("q('.estimate-summary').dataset.duplicate==='true'");
    await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'})");
    await wait("q('.estimate-summary').dataset.duplicate==='false'");
    await check("q('[data-estimate-value]').textContent.includes('1,400')");
    await ev("click('#architecture-planner > summary')");
    await wait("q('[data-estimate-source]').value==='engineering'");
    await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'})");
    await check("q('[data-estimate-value]').textContent === q('.commercial-summary > div:last-child dd').textContent");
    await ev("set('[data-commercial-input=rateCents]','14')");
    await check("q('[data-estimate-value]').textContent === q('.commercial-summary > div:last-child dd').textContent");
    await shot('v22-updated-engineering');
    await ev("set('[data-commercial-input=rateCents]','')");
    await check("q('[data-estimate-value]').textContent==='Unavailable' && q('[data-estimate-note]').textContent.includes('valid rate')");
    await ev("set('[data-commercial-input=rateCents]','14');window.beforeAuth=q('[data-estimate-value]').textContent;click('#architecture-planner > summary');set('.studio-settings [name=auth]',true,'change')");
    await check("q('[data-estimate-source]').value==='engineering'");
    await check("q('[data-estimate-value]').textContent!==beforeAuth");
    await ev("click('#architecture-planner > summary')");
    await check("q('[data-estimate-value]').textContent === q('.commercial-summary > div:last-child dd').textContent");
    await ev("click('#architecture-planner > summary')");
    await ev("click('[data-estimate-toggle]')");
    await check("q('#estimate-summary-detail').hidden && sessionStorage.getItem('portfolio-estimate-minimized')==='1'");
    await shot('v22-minimized');
    await c('Page.reload');
    await wait("Boolean(q('.estimate-summary')) && q('#lang-toggle').textContent==='AR'");
    await ev("click('.configurator-toggle');click('#configurator-studio > summary')");
    await wait("!q('[data-studio-host]').hidden");
    await check("q('#estimate-summary-detail').hidden && q('.studio-invite').hidden");
    await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'});q('[data-estimate-toggle]').focus()");
    await c('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await c('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await check("!q('#estimate-summary-detail').hidden");
    await ev("click('[data-estimate-toggle]')");
    await c('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
    await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'})");
    await shot('v22-en-dark-mobile-reduced-motion');
    await ev("click('#theme-toggle');click('#lang-toggle')");
    await wait("document.documentElement.lang==='ar'");
    for (const width of [390, 320]) {
        await c('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: true });
        await ev("q('.studio-blueprint').scrollIntoView({block:'center',behavior:'instant'})");
        await check("document.documentElement.scrollWidth<=innerWidth && q('.estimate-summary').dir==='rtl'");
        await check("q('.estimate-summary').getBoundingClientRect().height<100 && q('.estimate-summary').getBoundingClientRect().bottom<q('.studio-preview-tools').getBoundingClientRect().top");
        await shot(`v22-ar-light-${width}`);
    }
    await check("q('.studio-invite').hidden && q('.estimate-summary [data-estimate-toggle]').getAttribute('aria-label')==='توسيع التقدير'");
    if (process.env.ESTIMATE_AXE_SOURCE) {
        await ev(await fs.readFile(process.env.ESTIMATE_AXE_SOURCE, 'utf8'));
        const violations = await ev("axe.run(q('.estimate-summary')).then(r=>r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})))");
        assert.deepEqual(violations, []);
    }
    await ev("click('[data-estimate-toggle]');click('[data-estimate-breakdown]')");
    await check("document.activeElement===q('#price-display') && navigationBehavior==='instant'");
    assert.deepEqual(page.errors, []);
}
