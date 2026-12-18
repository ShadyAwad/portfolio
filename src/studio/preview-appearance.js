import { accentPresets, appearanceDefaults, appearanceOptions, appearancePalette, normalizeAccent } from './appearance.js';
import { layoutDefaults, previewLayouts } from './preview-layouts.js';
import './preview-appearance.css';
import './preview-layouts.css';

const looks = {
    editorial: { label: ['Warm Editorial', 'تحريري دافئ'], swatch: '#b59a58', visual:{accent:'gold',style:'minimal',typography:'editorial',density:'comfortable'} },
    quiet: { label: ['Quiet Minimal', 'بسيط وهادئ'], swatch: '#687f95', visual:{accent:'steel',style:'soft',typography:'modern',density:'comfortable'} },
    gallery: { label: ['Evening Gallery', 'معرض مسائي'], swatch: '#8055dc', visual:{accent:'violet',style:'bold',typography:'technical',density:'compact'} }
};
const copy = {
    title: ['Appearance', 'المظهر'], accent: ['Accent', 'لون التمييز'],
    template: ['Template default', 'لون القالب'], cyan: ['Cyan', 'سماوي'], violet: ['Violet', 'بنفسجي'],
    emerald: ['Emerald', 'زمردي'], coral: ['Coral', 'مرجاني'], amber: ['Amber', 'كهرماني'],
    cobalt: ['Cobalt', 'كوبالت'], fuchsia: ['Fuchsia', 'فوشي'], steel: ['Steel', 'فولاذي'],
    arctic: ['Arctic blue', 'أزرق جليدي'], gold: ['Soft gold', 'ذهبي هادئ'],
    custom: ['Custom', 'مخصص'], picker: ['Pick a custom accent', 'اختر لون تمييز مخصصًا'],
    hex: ['Custom HEX', 'رمز اللون المخصص'], invalid: ['Enter a color like #0899BD.', 'أدخل رمز لون مثل #0899BD.'],
    style: ['Style', 'النمط'], minimal: ['Minimal', 'بسيط'], soft: ['Soft', 'ناعم'], bold: ['Bold', 'جريء'],
    typography: ['Typography', 'الخط'], modern: ['Modern', 'حديث'], editorial: ['Editorial', 'تحريري'],
    layout: ['Layout', 'التخطيط'],
    technical: ['Technical', 'تقني'], density: ['Density', 'الكثافة'],
    comfortable: ['Comfortable', 'مريحة'], compact: ['Compact', 'مضغوطة'],
    reset: ['Reset appearance', 'إعادة ضبط المظهر']
};

export function mountPreviewAppearance(toolbar, preview, store, signal) {
    const details = document.createElement('details');
    details.className = 'studio-appearance';
    const selects = Object.entries(appearanceOptions).map(([key, choices]) =>
        `<label><span data-appearance-copy="${key}"></span><select name="${key}">${choices.map(choice =>
            `<option value="${choice}" data-appearance-copy="${choice}"></option>`).join('')}</select></label>`).join('');
    details.innerHTML = '<summary><span data-appearance-copy="title"></span><i aria-hidden="true"></i></summary>' +
        '<div class="studio-appearance-controls"><fieldset class="studio-layout-picker"><legend data-appearance-copy="layout"></legend><div></div></fieldset>' + selects +
        '<div class="studio-accent-swatches" role="group"></div>' +
        '<div class="studio-appearance-custom"><input type="color" data-appearance-picker>' +
        '<label><span data-appearance-copy="hex"></span><input type="text" data-appearance-hex autocapitalize="off"' +
        ' spellcheck="false" placeholder="#RRGGBB" aria-describedby="studio-appearance-error" dir="ltr"></label>' +
        '<small id="studio-appearance-error" role="status"></small></div>' +
        '<button type="button" data-appearance-reset data-appearance-copy="reset"></button></div>';
    const quick = document.createElement('fieldset');
    quick.className = 'mock-look-picker';
    const title = document.createElement('legend');
    quick.append(title);
    for (const [key, look] of Object.entries(looks)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.look = key;
        button.style.setProperty('--preset-swatch',look.swatch);
        button.innerHTML = '<i aria-hidden="true"></i><span></span>';
        quick.append(button);
    }
    quick.addEventListener('click', event => {
        const selected = event.target.closest('button[data-look]');
        if (selected) store.update({visual:looks[selected.dataset.look].visual});
    }, {signal});
    toolbar.after(quick, details);
    const swatches = details.querySelector('.studio-accent-swatches');
    swatches.innerHTML = Object.entries(accentPresets).map(([name, color]) =>
        `<button type="button" data-accent-preset="${name}" style="--swatch:${color}" aria-pressed="false"><i aria-hidden="true"></i><span></span></button>`).join('');
    swatches.addEventListener('click', event => {
        const button = event.target.closest('[data-accent-preset]');
        if (!button) return;
        setError(false);
        store.update({ visual: { accent: button.dataset.accentPreset } });
    }, { signal });
    const fields = [...details.querySelectorAll('select')];
    const layoutChoices = details.querySelector('.studio-layout-picker div');
    const picker = details.querySelector('[data-appearance-picker]');
    const input = details.querySelector('[data-appearance-hex]');
    const error = details.querySelector('[role="status"]');
    const swatch = details.querySelector('summary i');
    let invalidMessage = '';
    let lastPalette;
    let layoutTemplate, translate;

    function setError(invalid) {
        if (invalid) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
        error.textContent = invalid ? invalidMessage : '';
    }

    details.addEventListener('change', event => {
        const { target } = event;
        if (target.name === 'preview-layout') {
            const template = store.getState().applicationType;
            store.update({ layouts: { [template]: target.value } });
        }
        if (fields.includes(target)) {
            if (target.name === 'accent') {
                input.value = store.getState().visual.customAccent;
                setError(false);
            }
            store.update({ visual: { [target.name]: target.value } });
        }
        if (target === input && normalizeAccent(input.value)) input.value = store.getState().visual.customAccent;
    }, { signal });
    details.addEventListener('input', ({ target }) => {
        if (target !== picker && target !== input) return;
        const customAccent = normalizeAccent(target.value);
        setError(!customAccent);
        if (!customAccent) return;
        if (target === picker) input.value = customAccent;
        store.update({ visual: { accent: 'custom', customAccent } });
    }, { signal });
    details.querySelector('[data-appearance-reset]').addEventListener('click', () => {
        input.value = appearanceDefaults.customAccent;
        setError(false);
        const template = store.getState().applicationType;
        store.update({ visual: appearanceDefaults, layouts: { [template]: layoutDefaults[template] } });
    }, { signal });

    return {
        localize(label) {
            translate = label;
            title.textContent = label(['Try a look', 'جرب مظهرا']);
            for (const button of quick.querySelectorAll('button')) button.lastElementChild.textContent = label(looks[button.dataset.look].label);
            layoutTemplate = undefined;
            details.querySelectorAll('[data-appearance-copy]').forEach(node => { node.textContent = label(copy[node.dataset.appearanceCopy]); });
            swatches.setAttribute('aria-label', label(copy.accent));
            swatches.querySelectorAll('button').forEach(button => {
                button.querySelector('span').textContent = label(copy[button.dataset.accentPreset]);
            });
            picker.setAttribute('aria-label', label(copy.picker));
            invalidMessage = label(copy.invalid);
            if (input.hasAttribute('aria-invalid')) setError(true);
        },
        render({ applicationType, layouts, visual }, dark) {
            if (layoutTemplate !== applicationType) {
                layoutTemplate = applicationType;
                layoutChoices.innerHTML = previewLayouts[applicationType].map(({ id, label }) =>
                    `<label><input type="radio" name="preview-layout" value="${id}">
                        <span><i class="studio-layout-icon" data-layout-icon="${id}" aria-hidden="true"><i></i><i></i><i></i></i>${translate(label)}</span>
                    </label>`).join('');
            }
            for (const control of layoutChoices.querySelectorAll('input')) {
                const checked = control.value === layouts[applicationType];
                if (control.checked !== checked) control.checked = checked;
            }
            for (const button of swatches.querySelectorAll('button')) {
                const pressed = String(button.dataset.accentPreset === visual.accent);
                if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
            }
            for (const field of fields) {
                if (field.value !== visual[field.name]) field.value = visual[field.name];
            }
            if (picker.value !== visual.customAccent) picker.value = visual.customAccent;
            if (document.activeElement !== input && input.value !== visual.customAccent && !input.hasAttribute('aria-invalid')) {
                input.value = visual.customAccent;
            }
            for (const key of ['style', 'typography', 'density']) {
                if (preview.dataset[key] !== visual[key]) preview.dataset[key] = visual[key];
            }
            const current = Object.keys(looks).find(id => Object.entries(looks[id].visual).every(([k,v]) => visual[k] === v));
            if (current) preview.dataset.look = current;
            else delete preview.dataset.look;
            for (const button of quick.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.look === current));
            const key = [visual.accent, visual.customAccent, dark].join();
            if (key === lastPalette) return;
            lastPalette = key;
            const palette = appearancePalette(visual, dark);
            for (const name of ['source', 'ink', 'fill', 'tint', 'onAccent', 'heroFill', 'onHero']) {
                const property = '--appearance-' + name;
                if (palette) preview.style.setProperty(property, palette[name]);
                else preview.style.removeProperty(property);
            }
            swatch.style.background = palette?.source ?? '';
            swatch.hidden = visual.accent === 'template';
        }
    };
}
