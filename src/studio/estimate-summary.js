import { selectEstimates, formatEngineeringMoney } from './estimate-results.js';
import { commercialCopy } from './commercial/copy.js';
import './estimate-summary.css';

const copy = {
    title: ['Current estimate', 'التقدير الحالي'],
    basic: ['Basic tier estimate', 'تقدير الباقة الأساسية'],
    engineering: ['Engineering planning range', 'نطاق التخطيط الهندسي'],
    model: ['Estimate model', 'نموذج التقدير'],
    basicNote: ['Selected tier and paid add-ons only. Final pricing depends on project requirements.', 'يشمل الباقة والإضافات المدفوعة المختارة فقط. يعتمد السعر النهائي على متطلبات المشروع.'],
    engineeringNote: ['Planning only: labor with contingency + one-time expenses. Excludes taxes, recurring infrastructure, ongoing support and unlisted fees. Rates and scope require confirmation.', 'للتخطيط فقط: أجور العمل مع الاحتياطي والمصاريف لمرة واحدة. لا يشمل الضرائب أو البنية التحتية المتكررة أو الدعم المستمر أو الرسوم غير المدرجة. يلزم تأكيد الأسعار والنطاق.'],
    breakdown: ['Full breakdown', 'التفصيل الكامل'],
    minimize: ['Minimize estimate', 'تصغير التقدير'],
    reopen: ['Expand estimate', 'توسيع التقدير'],
    unavailable: ['Unavailable', 'غير متاح']
};

export function mountEstimateSummary(store) {
    const host = document.querySelector('[data-studio-host]');
    const planner = document.getElementById('architecture-planner');
    const basicTotal = document.querySelector('.price-row');
    const advancedTotal = document.querySelector('.commercial-summary');
    const dock = document.createElement('aside');
    dock.className = 'estimate-summary';
    dock.setAttribute('aria-labelledby', 'estimate-summary-title');
    dock.innerHTML = `<div class="estimate-summary-row">
        <div><span id="estimate-summary-title"></span><strong data-estimate-value dir="auto"></strong><small data-estimate-model></small></div>
        <button type="button" data-estimate-toggle aria-controls="estimate-summary-detail"></button>
        </div><div id="estimate-summary-detail">
        <label><span data-estimate-label></span><select data-estimate-source><option value="basic"></option><option value="engineering"></option></select></label>
        <p data-estimate-note></p><a href="#price-display" data-estimate-breakdown></a>
        </div><span class="estimate-announcement" role="status" aria-live="polite" aria-atomic="true"></span>`;
    host.querySelector('#application-design-studio').after(dock);
    const value = dock.querySelector('[data-estimate-value]');
    const model = dock.querySelector('[data-estimate-model]');
    const detail = dock.querySelector('#estimate-summary-detail');
    const toggle = dock.querySelector('[data-estimate-toggle]');
    const source = dock.querySelector('select');
    const link = dock.querySelector('a');
    const status = dock.querySelector('[role=status]');
    const events = new AbortController();
    const key = 'portfolio-estimate-minimized';
    let minimized = matchMedia('(max-width: 600px)').matches;
    try { const saved = sessionStorage.getItem(key); if (saved !== null) minimized = saved === '1'; } catch {}
    let active = 'basic', locale, timer, lastValue;
    const visible = new Map();
    const label = name => copy[name][locale === 'ar' ? 1 : 0];
    function visibility() {
        const target = active === 'basic' ? basicTotal : advancedTotal;
        const duplicate = visible.get(target) === true;
        // Retain a compact slot to avoid scroll-induced layout shifts. Never hide
        // a control while the visitor is interacting with it.
        dock.dataset.duplicate = String(duplicate && !dock.contains(document.activeElement));
    }
    function render() {
        locale = document.documentElement.lang.startsWith('ar') ? 'ar' : 'en';
        dock.lang = locale;
        dock.dir = locale === 'ar' ? 'rtl' : 'ltr';
        const estimates = selectEstimates(store.getState());
        const range = estimates.engineering.total;
        const next = active === 'basic'
            ? new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'code', maximumFractionDigits: 0 }).format(estimates.basic.total)
            : range.value ? `${formatEngineeringMoney(range.value.min, locale)} – ${formatEngineeringMoney(range.value.max, locale)}` : label('unavailable');
        dock.querySelector('#estimate-summary-title').textContent = label('title');
        value.textContent = next;
        model.textContent = label(active);
        source.value = active;
        for (const option of source.options) option.textContent = label(option.value);
        dock.querySelector('[data-estimate-label]').textContent = label('model');
        const reason = active === 'engineering' && !range.value ? commercialCopy[range.reason]?.[locale === 'ar' ? 1 : 0] : '';
        dock.querySelector('[data-estimate-note]').textContent = [label(active + 'Note'), reason].filter(Boolean).join(' ');
        link.textContent = label('breakdown');
        link.href = active === 'basic' ? '#price-display' : '#commercial-title';
        toggle.textContent = minimized ? '+' : '−';
        toggle.setAttribute('aria-label', label(minimized ? 'reopen' : 'minimize'));
        toggle.setAttribute('aria-expanded', String(!minimized));
        detail.hidden = minimized;
        dock.dataset.minimized = String(minimized);
        if (lastValue && lastValue !== active + next && !host.hidden) {
            clearTimeout(timer);
            timer = setTimeout(() => { status.textContent = `${label(active)}: ${next}`; }, 600);
        }
        lastValue = active + next;
        visibility();
    }
    function choose(next) { active = next; render(); }
    toggle.addEventListener('click', () => {
        minimized = !minimized;
        try { sessionStorage.setItem(key, minimized ? '1' : '0'); } catch {}
        render();
    }, { signal: events.signal });
    source.addEventListener('change', () => choose(source.value), { signal: events.signal });
    const basicInteraction = event => { if (event.isTrusted) choose('basic'); };
    // Specific calculator inputs, not general Studio changes, select the basic model.
    document.querySelector('#tier').addEventListener('input', basicInteraction, { signal: events.signal });
    document.querySelectorAll('.addon, .baseline-link').forEach(node => node.addEventListener(node.matches('.addon') ? 'change' : 'click', basicInteraction, { signal: events.signal }));
    planner.addEventListener('toggle', () => { if (planner.open) choose('engineering'); }, { signal: events.signal });
    planner.addEventListener('input', () => choose('engineering'), { signal: events.signal });
    host.addEventListener('studio-visibility', render, { signal: events.signal });
    dock.addEventListener('focusout', () => queueMicrotask(visibility), { signal: events.signal });
    link.addEventListener('click', event => {
        event.preventDefault();
        if (active === 'engineering') planner.open = true;
        const target = active === 'basic' ? document.getElementById('price-display') : document.getElementById('commercial-title');
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }, { signal: events.signal });
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) visible.set(entry.target, entry.intersectionRatio >= .99);
        visibility();
    }, { threshold: [0, 1] });
    observer.observe(basicTotal);
    observer.observe(advancedTotal);
    const language = new MutationObserver(render);
    language.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const unsubscribe = store.subscribe(render);
    render();
    return () => { clearTimeout(timer); events.abort(); observer.disconnect(); language.disconnect(); unsubscribe(); dock.remove(); };
}
