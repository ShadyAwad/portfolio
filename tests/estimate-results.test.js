import test from 'node:test';
import assert from 'node:assert/strict';
import { createConfigurationStore } from '../src/studio/configuration.js';
import { selectEstimates, formatEngineeringMoney } from '../src/studio/estimate-results.js';
import { priceProject } from '../src/studio/pricing.js';
import { estimateEngineeringEffort, defaultEffortAssumptions } from '../src/studio/capacity/effort.js';
import { estimateCommercialPrice } from '../src/studio/commercial/model.js';

test('summary and panels share exact, separate pricing results across configuration changes', () => {
    const store = createConfigurationStore();
    for (const patch of [{}, { pricingTier: 5, features: { pwa: true, ai: true } },
        { applicationType: 'ecommerce', previewFeatures: { orders: true }, commercial: { rateCents: 1234, assetsCents: 1999 } },
        { commercial: { rateCents: null } }]) {
        store.update(patch);
        const state = store.getState();
        const result = selectEstimates(state);
        assert.equal(result, selectEstimates(state));
        assert.deepEqual(result.basic, priceProject(state));
        assert.deepEqual(result.engineering, estimateCommercialPrice(estimateEngineeringEffort(state, defaultEffortAssumptions), state.commercial));
    }
    assert.equal(selectEstimates(store.getState()).engineering.total.value, null);
    assert.equal(selectEstimates(store.getState()).basic.total, 1625);
});

test('commercial currency formatting preserves cents beyond floating-point precision', () => {
    assert.match(formatEngineeringMoney(123450000n, 'en'), /USD\s*123\.45/);
    assert.match(formatEngineeringMoney(90071992547409910000n, 'en'), /90,071,992,547,409\.91/);
});
