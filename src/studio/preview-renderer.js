import { APPLICATION_TYPES, PREVIEW_FEATURE_KEYS } from './configuration.js';
import { mountAuthPreview } from './auth-preview.js';
import { featurePrices, scopePrices } from './pricing.js';
import { derivePreview } from './preview-model.js';
import { featureModules, templates, translations } from './preview-templates.js';
import { mountArchitectureExplorer } from './architecture/explorer.js';
import { bindPreviewInteractions } from './preview-interactions.js';
import { createInlineFlow } from './preview-inline-flow.js';
import './preview-inline-flow.css';
import { modelAssets, modelModes } from '../components/model-assets.js';
import { mediaCopy, mountPreviewMedia } from './preview-media.js';
import { mountPreviewAppearance } from './preview-appearance.js';
import './preview-media.css';

const quoteCopy = {"roles":["Role-based access and audit logging","صلاحيات حسب الدور وسجل التدقيق"],"animated":["Animated background","خلفية متحركة"],"quoteTitle":["Included in the project quote","خيارات تحتسب في تقدير سعر المشروع"],"quoteNote":["Paid selections below are rough scope estimates. Saved mock settings are not charged until selected here. Orders and conversion are priced only in their matching templates.","الخيارات المدفوعة أدناه تقديرات تقريبية. لا تحتسب إعدادات المعاينة المحفوظة حتى تختارها هنا. تحتسب الطلبات ونموذج التحويل في قالبيهما فقط."],"quotePwa":["PWA installation","تثبيت التطبيق كتطبيق ويب تقدمي"],"quoteL10n":["Multilingual support","دعم عدة لغات"],"quoteRbac":["Role-based access and audit logging","صلاحيات حسب الدور وسجل التدقيق"],"quoteAi":["AI assistant","مساعد الذكاء الاصطناعي"]};
const displayFeatures = [...PREVIEW_FEATURE_KEYS, 'roles'];
const viewports = ['desktop', 'tablet', 'mobile'];

export function mountDesignStudio(store, reset) {
    const host = document.querySelector('[data-studio-host]');
    const studio = document.createElement('section');
    studio.id = 'application-design-studio';
    studio.className = 'design-studio';
    studio.setAttribute('aria-labelledby', 'design-studio-title');
    const localized = (key, tag = 'span') => `<${tag} data-studio-copy="${key}"></${tag}>`;
    const options = choices => choices.map(key => `<option value="${key}" data-studio-copy="${key}"></option>`).join('');
    const dollar = String.fromCharCode(36);
    const featureInput = key => {
        const note = ['orders','conversion'].includes(key) ? key + 'Note' : null;
        const amount = key === 'roles' ? featurePrices.rbac : scopePrices[key === 'enabled' ? 'model3d' : key];
        return `<label class="studio-toggle"><input type="checkbox" name="${key}"${note ? ` aria-describedby="studio-${note}"` : ''}>
            <span>${localized(key)}${note ? `<small id="studio-${note}" data-studio-copy="${note}"></small>` : ''}</span>${amount ? '<small dir="ltr">+' + dollar + amount + '</small>' : ''}</label>`;
    };

    // All markup originates from the module's static labels and fictional sample templates.
    studio.innerHTML = `<header class="studio-heading">
        <div><h3 id="design-studio-title" tabindex="-1" data-studio-copy="title"></h3>
        ${localized('intro', 'p')}</div>
    </header>
    <div class="studio-layout" id="studio-workspace">
        <form class="studio-settings" aria-label="Preview settings">
            <label>${localized('template')}<select name="applicationType">${options(APPLICATION_TYPES)}</select></label>
            <details class="studio-feature-settings">
                <summary data-studio-copy="featureSettings"></summary>
                <fieldset class="studio-priced-options"><legend data-studio-copy="quoteTitle"></legend>
              ${Object.entries(featurePrices).filter(([key]) => key !== 'rbac').map(([key, amount]) => `<label class="studio-toggle"><input type="checkbox" name="quote-${key}"><span data-studio-copy="quote${key[0].toUpperCase()+key.slice(1)}"></span><small dir="ltr">+$${amount}</small></label>`).join('')}
            </fieldset><p class="studio-quote-note" data-studio-copy="quoteNote"></p>
            <fieldset><legend data-studio-copy="features"></legend>${displayFeatures.map(featureInput).join('')}</fieldset>
                <div class="studio-media-settings">
                    ${featureInput('animated')}
                    ${featureInput('enabled')}
                    <div class="studio-media-options" hidden>
                        <label>${localized('asset')}<select name="asset">${options(Object.keys(modelAssets))}</select></label>
                        <label>${localized('mode')}<select name="mode">${options(modelModes)}</select></label>
                    </div>
                </div>
            </details>
            <button type="button" class="studio-plan-link" data-studio-plan data-studio-copy="plan"></button>
            <button type="button" data-studio-reset data-studio-copy="reset"></button>
            <p class="studio-announcement" role="status"></p>
        </form>
        <div class="studio-canvas" tabindex="-1" aria-labelledby="workbench-preview-label">
            <div class="studio-canvas-bar"><span id="workbench-preview-label" data-studio-copy="preview"></span><strong data-studio-current></strong></div>
            <div data-studio-preview-panel>
            <div class="studio-preview-tools">
                <div class="studio-viewport-controls" dir="auto" role="group">${viewports.map((mode, index) =>
                    `<button type="button" data-preview-viewport="${mode}" data-studio-copy="${mode}" aria-pressed="${index === 0}"></button>`).join('')}</div>
                <button class="studio-preview-theme" type="button"><span aria-hidden="true"></span></button>
            </div>
            <div class="studio-preview-frame" data-viewport="desktop">
            <div class="studio-frame-chrome"><span aria-hidden="true"></span><strong dir="auto"></strong></div>
            <div class="studio-preview">
                <div class="studio-workspaces" data-studio-module="tenancy" hidden><div></div></div>
                <div class="studio-template"></div>
                <div class="studio-modules"></div>
            </div>
            </div>
            <aside class="studio-blueprint" aria-labelledby="studio-blueprint-title">
                <strong id="studio-blueprint-title" data-studio-copy="blueprintTitle"></strong>
                ${localized('blueprintBody', 'p')}
                ${localized('blueprintScope', 'p')}
            </aside>
            <p class="studio-recommendation" data-studio-copy="signFirst" hidden></p>
            </div>
        </div>
    </div>`;
    host.prepend(studio);

    const form = studio.querySelector('form');
    const status = studio.querySelector('[role="status"]');
    const preview = studio.querySelector('.studio-preview');
    const previewPanel = studio.querySelector('[data-studio-preview-panel]');
    const frame = studio.querySelector('.studio-preview-frame');
    const viewportControls = studio.querySelector('.studio-viewport-controls');
    const themeButton = studio.querySelector('.studio-preview-theme');
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    const screen = studio.querySelector('.studio-template');
    const modules = studio.querySelector('.studio-modules');
    const workspaces = studio.querySelector('.studio-workspaces');
    const current = studio.querySelector('[data-studio-current]');
    const hint = studio.querySelector('.studio-recommendation');
    const mediaOptions = studio.querySelector('.studio-media-options');
    const events = new AbortController();
    const listen = (element, type, handler) => element.addEventListener(type, handler, { signal: events.signal });
    const authPreview = mountAuthPreview(studio.querySelector('.studio-preview-tools'), preview, screen, events.signal);
    const visibility = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.toggleAttribute('data-motion-in-view',entry.isIntersecting);
    });
    function observeMotion(enabled) {
        visibility.disconnect();
        for (const el of preview.querySelectorAll('.mock-page-content,.mock-store-hero,.mock-landing-hero,.mock-ops,.mock-auth-panel')) {
            el.removeAttribute('data-motion-in-view');
            if (enabled) visibility.observe(el);
        }
    }
    const appearance = mountPreviewAppearance(studio.querySelector('.studio-preview-tools'), preview, store, events.signal);
    const planner = document.getElementById('architecture-planner');
    const plan = form.querySelector('[data-studio-plan]');
    const returnLink = document.createElement('a');
    returnLink.className = 'studio-return-link';
    returnLink.href = '#application-design-studio';
    planner?.querySelector(':scope > summary')?.after(returnLink);
    plan.hidden = !planner;
    let language;
    let previous;
    let moduleElements;
    let media;

    const label = pair => pair[language === 'ar' ? 1 : 0];
    const copy = key => label(quoteCopy[key] ?? translations[key] ?? mediaCopy[key] ?? modelAssets[key]?.name ?? [key,key]);
    const flow = createInlineFlow(previewPanel, host, store.getState, label, events.signal);
    const architecture = mountArchitectureExplorer(studio.querySelector('.studio-canvas'), previewPanel, store, flow.suspend);

    function renderTheme() {
        const state = store.getState();
        const { applicationType, layouts, visual } = state;
        preview.dataset.app = applicationType;
        if (preview.hasAttribute('data-animated-background') !== state.scope.animated) {
            preview.toggleAttribute('data-animated-background', state.scope.animated);
            observeMotion(state.scope.animated);
        }
        preview.toggleAttribute("data-default-identity", visual.style === "minimal" && visual.typography === "modern" && visual.density === "comfortable");
        const selectedLayout = layouts[applicationType];
        const hiddenProductDetail = preview.dataset.layout === 'catalog' && selectedLayout === 'product' &&
            preview.contains(document.activeElement) && document.activeElement.closest('.mock-product-details');
        if (preview.dataset.layout !== selectedLayout) {
            flow.suspend();
            preview.dataset.layout = selectedLayout;
        }
        const { theme } = visual;
        const dark = theme === 'system' ? systemTheme.matches : theme === 'dark';
        const action = copy(dark ? 'useLight' : 'useDark');
        const activeTheme = dark ? 'dark' : 'light';
        if (preview.dataset.previewTheme !== activeTheme) preview.dataset.previewTheme = activeTheme;
        if (themeButton.getAttribute('aria-label') !== action) {
            themeButton.setAttribute('aria-label', action);
            themeButton.title = action;
            themeButton.firstElementChild.textContent = dark ? '☀' : '☾';
        }
        appearance.render(state, dark);
        if (hiddenProductDetail) hiddenProductDetail.closest('.mock-product').querySelector('[data-cart-add]').focus({ preventScroll: true });
    }
    function render() {
        if (host.hidden) return;
        const nextLanguage = document.documentElement.lang.startsWith('ar') ? 'ar' : 'en';
        const localeChanged = language !== nextLanguage;
        language = nextLanguage;
        if (localeChanged) {
            studio.lang = language;
            studio.dir = language === 'ar' ? 'rtl' : 'ltr';
            appearance.localize(label);
            authPreview.localize(label);
            form.setAttribute('aria-label', copy('controls'));
            viewportControls.setAttribute('aria-label', copy('viewport'));
            returnLink.textContent = copy('backToStudio');
            studio.querySelectorAll('[data-studio-copy]').forEach(node => {
                node.textContent = copy(node.dataset.studioCopy);
            });
            workspaces.firstElementChild.innerHTML = `<label>${label(['Workspace','مساحة العمل'])}
                <select data-preview-workspace-select><option>Northstar Studio</option><option>Harbor Design</option></select></label>`;
        }

        const state = store.getState();
        const model = derivePreview(state);
        const templateChanged = localeChanged || model.template !== previous?.template;
        if (templateChanged) {
            flow.clear();
            media?.destroy();
            current.textContent = copy(model.template);
            frame.querySelector('.studio-frame-chrome strong').textContent = {
                saas: 'app.pulse.example', ecommerce: 'formandfield.example',
                landing: 'linearise.example', 'internal-tool': 'ops.relay.example'
            }[model.template];
            screen.innerHTML = templates[model.template](label);
            media = mountPreviewMedia(screen.querySelector('[data-preview-media]'), label);
            screen.querySelector('[data-preview-workspace]').append(workspaces);
            const footer = screen.querySelector('[data-preview-footer]');
            if (footer) footer.before(modules);
            else (screen.querySelector('[data-preview-modules]') ?? screen.firstElementChild).append(modules);
            const workspaceName = screen.querySelector('[data-workspace-name]');
            if (workspaceName) workspaceName.textContent = workspaces.querySelector('select').value;
        }

        if (localeChanged) {
            moduleElements = { tenancy: workspaces };
            modules.replaceChildren(...Object.entries(featureModules(label)).map(([key, markup]) => {
                const section = document.createElement('section');
                section.dataset.studioModule = key;
                section.className = 'studio-module';
                section.innerHTML = `<div class="studio-module-clip"><div class="mock-card">${markup}</div></div>`;
                moduleElements[key] = section;
                return section;
            }));
        }
        renderTheme();
        if (templateChanged && state.scope.animated) observeMotion(true);
        if (templateChanged) form.elements.applicationType.value = model.template;
        for (const key of Object.keys(featurePrices)) {
            const field = form.elements['quote-' + key];
            if (field) field.checked = state.features[key];
        }
        form.elements.animated.checked = state.scope.animated;
        for (const key of displayFeatures) {
            const active = key === 'roles' ? model.roles : model.capabilities[key];
            const wasActive = key === 'roles' ? previous?.roles : previous?.capabilities[key];
            if (localeChanged || active !== wasActive) {
                if (key === 'tenancy') workspaces.hidden = !active;
                moduleElements[key].classList.toggle('is-active', active);
                moduleElements[key].inert = !active;
                moduleElements[key].setAttribute('aria-hidden', String(!active));
            }
            const checked = key === 'roles' ? state.features.rbac : state.previewFeatures[key];
            if (form.elements[key].checked !== checked) form.elements[key].checked = checked;
        }
        hint.hidden = !(model.recommendations.accountForRoles || model.recommendations.accountForOrganizations);
        const { enabled, asset, mode } = model.interactiveMedia;
        mediaOptions.hidden = !enabled;
        form.elements.enabled.checked = enabled;
        form.elements.asset.value = asset;
        form.elements.mode.value = mode;
        media.render(model.interactiveMedia);
        previous = model;
    }

    listen(form, 'submit', event => event.preventDefault());
    bindPreviewInteractions(preview, events.signal, {
        template: () => store.getState().applicationType,
        run: flow.run,
        clear: flow.clear
    });
    listen(systemTheme, 'change', () => {
        if (!host.hidden && store.getState().visual.theme === 'system') renderTheme();
    });
    listen(themeButton, 'click', () => store.update({ visual: { theme: preview.dataset.previewTheme === 'dark' ? 'light' : 'dark' } }));
    listen(viewportControls, 'click', event => {
        const mode = event.target.closest('[data-preview-viewport]')?.dataset.previewViewport;
        if (!viewports.includes(mode) || mode === frame.dataset.viewport) return;
        flow.suspend();
        frame.dataset.viewport = mode;
        for (const button of viewportControls.children) {
            button.setAttribute('aria-pressed', String(button.dataset.previewViewport === mode));
        }
    });
    listen(host, 'studio-visibility', render);
    listen(form, 'change', ({ target }) => {
        status.textContent = '';
        const { name, value, checked } = target;
        if (name === 'applicationType') store.update({ applicationType: value });
        else if (name.startsWith('quote-') && Object.hasOwn(featurePrices, name.slice(6))) store.update({ features: { [name.slice(6)]: checked } });
        else if (name === 'roles') store.update({ features: { rbac: checked } });
        else if (PREVIEW_FEATURE_KEYS.includes(name)) store.update({ previewFeatures: { [name]: checked }, scope:{[name]:checked} });
        else if (name === 'animated') store.update({scope:{animated:checked}});
        else if (name === 'enabled') store.update({ interactiveMedia: { enabled: checked }, scope:{model3d:checked} });
        else if (name === 'asset' || name === 'mode') store.update({ interactiveMedia: { [name]: value } });
    });
    listen(form.querySelector('[data-studio-reset]'), 'click', () => {
        flow.clear();
        reset();
        status.textContent = copy('resetDone');
    });
    listen(plan, 'click', () => {
        const toggle = document.querySelector('.configurator-toggle');
        if (!planner || !toggle) return;
        if (toggle.getAttribute('aria-expanded') === 'false') toggle.click();
        planner.open = true;
        const summary = planner.querySelector(':scope > summary');
        summary?.focus();
        summary?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
    listen(returnLink, 'click', event => {
        event.preventDefault();
        studio.querySelector('#design-studio-title').focus();
    });

    const observer = new MutationObserver(render);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    const unsubscribe = store.subscribe((next, last) => {
        const featuresChanged = PREVIEW_FEATURE_KEYS.some(key => next.previewFeatures[key] !== last.previewFeatures[key]);
        const accessChanged = ['webauthn', 'rls'].some(key => next.engineering[key] !== last.engineering[key]);
        const queueChanged = next.engineering.schedules !== last.engineering.schedules ||
            ['jobs', 'notifications'].some(key => next.usage[key] !== last.usage[key]);
        if (featuresChanged || accessChanged || queueChanged) flow.clear();
        if (next.applicationType !== last.applicationType || next.engineering.rbac !== last.engineering.rbac ||
            Object.keys(next.interactiveMedia).some(key => next.interactiveMedia[key] !== last.interactiveMedia[key]) ||
            featuresChanged || next.scope.animated !== last.scope.animated || Object.keys(featurePrices).some(key => next.features[key] !== last.features[key])) render();
        else if (!host.hidden && (next.layouts[next.applicationType] !== last.layouts[next.applicationType] ||
            Object.keys(next.visual).some(key => next.visual[key] !== last.visual[key]))) renderTheme();
    });
    render();
    return () => {
        architecture.destroy();
        visibility.disconnect();
        media?.destroy();
        flow.clear();
        returnLink.remove();
        events.abort();
        observer.disconnect();
        unsubscribe();
        studio.remove();
    };
}
