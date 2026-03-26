import type { DealSchema } from './schema';

function fmt(n: number | null): string {
  if (n == null) return 'TBD';
  return '$' + n.toLocaleString('en-US');
}

function fmtSf(n: number | null): string {
  if (!n) return 'TBD';
  return n.toLocaleString('en-US') + ' SF';
}

export function renderSubject(schema: DealSchema): string {
  const price = schema.deal.purchase_price_text || fmt(schema.deal.purchase_price);
  return `Insurance Quote Request – ${schema.deal_name} (${price})`;
}

export function renderBody(schema: DealSchema): string {
  const lines: string[] = [];
  const ps = schema.portfolio_summary;

  lines.push('Kit & Moe,');
  lines.push('');
  lines.push('I hope you are both doing well!');
  lines.push('');
  const portfolioSuffix = schema.properties.length > 1 ? ` (${schema.properties.length}-property portfolio)` : '';
  lines.push(
    `We have an LOI executed for ${schema.deal_name}${portfolioSuffix}, and we'd like to start the insurance quoting process. Please see attached for the executed LOI.`
  );
  lines.push('');
  lines.push('See below for high level details:');
  lines.push('');

  // 1. Deal / Timing
  lines.push('Deal/Timing');
  lines.push(`        - LOI price guidance: ${schema.deal.purchase_price_text || fmt(schema.deal.purchase_price)}`);
  if (schema.deal.dd_text) lines.push(`        - Due Diligence: ${schema.deal.dd_text}`);
  if (schema.deal.closing_text) lines.push(`        - Closing: ${schema.deal.closing_text}`);
  for (const d of schema.deal.deposits) lines.push(`        - ${d}`);
  lines.push('');

  // 2. Property Summary
  lines.push('Property Summary');
  if (schema.properties.length === 1) {
    const p = schema.properties[0];
    lines.push(`        - Address: ${p.address || 'TBD'}`);
    if (p.asset_type) lines.push(`        - Asset type: ${p.asset_type}`);
    if (p.sf) lines.push(`        - Total Rentable SF: ${fmtSf(p.sf)}`);
    if (p.year_built) lines.push(`        - Year Built: ${p.year_built}`);
    if (p.acres) lines.push(`        - Acres: ${p.acres} Ac`);
    if (p.parking_spaces) lines.push(`        - Parking: ${p.parking_spaces} spaces`);
    if (p.door_size) lines.push(`        - Doors: ${p.door_size}`);
    if (p.suite_sizes) lines.push(`        - Suite sizes: ${p.suite_sizes}`);
    for (const note of p.construction_notes) lines.push(`        - ${note}`);
  } else {
    lines.push(`        - Portfolio: ${schema.properties.length} buildings`);
    if (ps.total_sf) lines.push(`        - Total SF: ${fmtSf(ps.total_sf)}`);
    if (ps.acres) lines.push(`        - Acres: ${ps.acres} Ac`);
    if (ps.parking_spaces) lines.push(`        - Parking: ${ps.parking_spaces} spaces`);
    if (ps.clear_height) lines.push(`        - Clear Height: ${ps.clear_height}`);
    if (ps.office_pct != null) {
      lines.push(`        - Office: ${ps.office_sf ? fmtSf(ps.office_sf) + ' / ' : ''}${Math.round(ps.office_pct * 100)}%`);
    }
    lines.push('');
    lines.push('        Addresses:');
    for (const p of schema.properties) {
      lines.push(`        - ${p.address || 'TBD'}${p.sf ? ' — ' + fmtSf(p.sf) : ''}${p.year_built ? ', Built ' + p.year_built : ''}`);
    }
  }
  lines.push('');

  // 3. Tenancy
  const allTenants = schema.properties.flatMap(p => p.tenancy);
  if (allTenants.length > 0 || ps.occupancy_pct != null) {
    lines.push('Tenancy');
    if (ps.occupancy_pct != null) lines.push(`        - Occupancy: ${Math.round(ps.occupancy_pct * 100)}%`);
    for (const t of allTenants) {
      const parts = [t.tenant];
      if (t.sf) parts.push(fmtSf(t.sf));
      if (t.lease_expiration) parts.push(`exp. ${t.lease_expiration}`);
      lines.push(`        - ${parts.join(' — ')}`);
    }
    lines.push('');
  }

  // 4. Underwriting Snapshot
  if (ps.proforma_noi != null) {
    lines.push('Underwriting snapshot (Year 1)');
    lines.push(`        - Proforma NOI: ~${fmt(ps.proforma_noi)}`);
    lines.push('');
  }

  // 5. Building / Construction Notes (for portfolio view)
  if (schema.properties.length > 1 && schema.building_notes.length > 0) {
    lines.push('Building / Construction Notes');
    for (const note of schema.building_notes) lines.push(`        - ${note}`);
    lines.push('');
  }

  // 6. Insurance Items
  lines.push('Insurance Items / Underwriting Questions');
  lines.push(`        - Sprinkler / fire protection: ${schema.insurance.sprinkler || 'TBD (we will confirm during DD)'}`);
  lines.push(`        - Loss runs: ${schema.insurance.loss_runs}`);
  lines.push(
    schema.insurance.flood_zone_mode === 'SEE_BELOW'
      ? '        - Flood zone: Not in a flood zone (map below):'
      : '        - Flood zone: TBD — please confirm as part of quoting'
  );
  lines.push('');

  // 7. Flood Zone Maps
  if (schema.insurance.flood_zone_mode === 'SEE_BELOW') {
    if (schema.insurance.flood_notes.length > 0) {
      for (const note of schema.insurance.flood_notes) lines.push(`        ${note}`);
    } else {
      for (const p of schema.properties) {
        lines.push(`        [FEMA FIRMette — ${p.address || schema.deal_name}]`);
      }
    }
    lines.push('');
    lines.push('[Please see attached FEMA FIRMette(s) for flood zone details]');
    lines.push('');
  }

  lines.push('Please let us know of any questions.');
  lines.push('');
  lines.push('Thanks!');
  return lines.join('\n');
}
