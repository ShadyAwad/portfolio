import { approvedTransactions } from './engineering-fixtures.js';

const ar = () => document.documentElement.lang === 'ar';
const text = (en, eg) => ar() ? eg : en;
const set = (root, selector, value) => { root.querySelector(selector).textContent = value; };
const observeLocale = draw => new MutationObserver(draw).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});

export function bindTenantLab(root) {
  const form = root.querySelector('form');
  const picker = form.elements.tenant;
  form.querySelector("[data-tenant-run]").disabled = false;
  const graph = document.querySelector('#topology-svg');
  let executed;
  function paint() {
    const t = executed;
    const result = root.querySelector('[data-tenant-result]');
    result.hidden = !t;
    graph.toggleAttribute('data-fixture-run', Boolean(t));
    if (!t) return;
    const r = approvedTransactions(t);
    result.querySelector('tbody').replaceChildren(...r.rows.map(({id, status}) => {
      const tr = document.createElement('tr');
      for (const v of [id, text(status, 'معتمدة')]) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.append(td);
      }
      return tr;
    }));
    set(result,'[data-tenant-count]',text(
      `Tenant ${t}: ${r.rows.length} returned. ${r.excludedTenant} hidden by tenant scope; ${r.excludedStatus} excluded by status.`,
      `المؤسسة ${t}: عدد النتائج ${r.rows.length}. مستبعدة بنطاق المؤسسة: ${r.excludedTenant}، وحسب الحالة: ${r.excludedStatus}.`));
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    executed = picker.value;
    document.getElementById('tab-btn-rls').click();
    paint();
  });
  picker.addEventListener('change', () => { executed = undefined; paint(); });
  root.addEventListener('toggle', () => graph.toggleAttribute('data-fixture-run', root.open && Boolean(executed)));
  observeLocale(paint);
}
