export const modelAssets = Object.freeze({
    ...Object.fromEntries([
        ['saas-analytics', 'Luminous Orb Array', 'مجموعة الكرات المضيئة', 'saas'],
        ['ecommerce-headphones', 'Wireless headphones', 'سماعات لاسلكية', 'ecommerce'],
        ['landing-brand-sculpture', 'Cobalt loop', 'حلقة زرقاء', 'landing'],
        ['internal-inventory-parcel', 'Inventory parcel', 'طرد مخزون', 'internal-tool']
    ].map(([id, en, ar, category]) => [id, Object.freeze({
        id, name: [en, ar], category, path: `assets/${id}.glb`,
        defaults: { exposure: '1.1', 'camera-orbit': '15deg 75deg 105%', 'rotation-per-second': '5deg' }
    })])),
    planet: Object.freeze({
        id: 'planet',
        name: Object.freeze(['Planet', 'كوكب']),
        path: 'assets/Planet.glb',
        category: 'astronomy',
        defaults: Object.freeze({ exposure: '1.2', 'camera-orbit': '0deg 75deg 108%', 'rotation-per-second': '5deg' })
    })
});

export const modelModes = Object.freeze(['static', 'drag', 'orbit']);
export const findModelAsset = id => typeof id === 'string' && Object.hasOwn(modelAssets, id) ? modelAssets[id] : undefined;

export function viewerInteraction(mode, { ready, visible, documentHidden, reduced }) {
    const active = ready && visible && !documentHidden;
    return {
        controls: active && (mode === 'drag' || mode === 'orbit'),
        rotate: active && mode === 'orbit' && !reduced
    };
}
