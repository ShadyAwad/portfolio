import { defaultEffortAssumptions } from './capacity/effort.js';
import { commercialDefaults } from './commercial/inputs.js';

const basePrices = [75, 200, 450, 850, 1400];
export const featurePrices = Object.freeze({ pwa: 75, l10n: 50, rbac: 100, ai: 150 });

const increments = defaultEffortAssumptions.increments;
// 3D and motion ranges are provisional local-review assumptions, not published rates.
const scopeHours = { auth:increments.signIn, analytics:increments.analytics, tenancy:increments.tenancy,
    storage:increments.storage, jobs:increments.jobs, orders:increments.orders, conversion:increments.conversion,
    model3d:[4,8], animated:[3,6] };
export const scopePrices = Object.freeze(Object.fromEntries(Object.entries(scopeHours).map(([key,[lo,hi]]) =>
    [key, Math.round((lo+hi)/2 * (commercialDefaults.rateCents/100) * (1+commercialDefaults.contingencyBps/10000))])));
export function quoteScopeItems({scope,applicationType}) {
    return Object.entries(scopePrices).filter(([key]) => scope?.[key] &&
        (key !== 'orders' || applicationType === 'ecommerce') && (key !== 'conversion' || applicationType === 'landing'));
}

export function priceProject(state) {
    const { pricingTier, features } = state;
    const base = basePrices[pricingTier - 1];
    const addOns = Object.entries(featurePrices).reduce((sum, [feature, price]) =>
        sum + (features[feature] ? price : 0), 0) + quoteScopeItems(state).reduce((sum, [,price]) => sum + price, 0);
    return { base, addOns, total: base + addOns };
}
