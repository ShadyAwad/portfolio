import { priceProject } from './pricing.js';
import { defaultEffortAssumptions, estimateEngineeringEffort } from './capacity/effort.js';
import { estimateCommercialPrice, roundCurrencyCents } from './commercial/model.js';

// Configuration snapshots are immutable. Both full panels and the summary consume
// these same results; the presentation layer owns no pricing formulas.
const results = new WeakMap();
export function selectEstimates(state) {
    if (!results.has(state)) results.set(state, {
        basic: priceProject(state),
        engineering: estimateCommercialPrice(estimateEngineeringEffort(state, defaultEffortAssumptions), state.commercial)
    });
    return results.get(state);
}

export function formatEngineeringMoney(units, locale) {
    const cents = roundCurrencyCents(units);
    const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', currencyDisplay: 'code' });
    const decimals = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
    return currency.formatToParts(cents / 100n)
        .map(part => part.type === 'fraction' ? decimals.format(cents % 100n) : part.value).join('');
}
