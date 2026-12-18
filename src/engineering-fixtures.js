export const fixture = Object.freeze([
  { id: 'T-101', tenant: 'A', user: 'U-11', status: 'approved' },
  { id: 'T-102', tenant: 'A', user: 'U-12', status: 'pending' },
  { id: 'T-103', tenant: 'B', user: 'U-21', status: 'approved' },
  { id: 'T-104', tenant: 'B', user: 'U-22', status: 'approved' }
].map(Object.freeze));
export function approvedTransactions(tenant) {
  if (!['A','B'].includes(tenant)) throw new RangeError('Unknown fixture tenant');
  const visible = fixture.filter(row => row.tenant === tenant);
  return {
    rows: visible.filter(row => row.status === 'approved'),
    excludedTenant: fixture.length - visible.length,
    excludedStatus: visible.filter(row => row.status !== 'approved').length
  };
}
