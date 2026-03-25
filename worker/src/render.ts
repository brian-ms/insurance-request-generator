import type { DealSchema } from './schema';

function fmt(n: number | null, prefix = '$'): string {
  if (n == null) return 'TBD';
  return prefix + n.toLocaleString('en-US');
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

  // Greeting
  lines.push('Kit & Moe, I hope you are both doing well!');
  lines.push('');
  lines.push(
    `We are under LOI for ${schema.deal_name}${schema.properties.length > 1 ? ` (${schema.properties.length}-property portfolio)` : ''}. ` +
    `Please find the OM attached and kindly start quoting at your earliest convenience.`
  );
  lines.push('');

  // 1. DEAL / TIMING
  lines.push('DEAL / TIMING:');
  lines.push(`• Purchase Price: ${schema.deal.purchase_price_text || fmt(schema.deal.purchase_price)}`);
  if (schema.deal.dd_text) lines.push(`• Due Diligence Period: ${schema.deal.dd_text}`);
  if (schema.deal.closing_text) lines.push(`• Closing: ${schema.deal.closing_text}`);
  if (schema.deal.deposits.length > 0) {
    for (const d of schema.deal.deposits) lines.push(`• ${d}`);
  }
  lines.push('');

  // 2. PROPERTY SUMMARY
  lines.push('PROPERTY SUMMARY:');
  if (schema.properties.length === 1) {
    const p = schema.properties[0];
    lines.push(`• Address: ${p.address || 'TBD'}`);
    if (p.sf) lines.push(`• Total SF: ${fmtSf(p.sf)}`);
    if (p.year_built) lines.push(`• Year Built: ${p.year_built}`);
    if (p.acres) lines.push(`• Acres: ${p.acres}`);
    if (p.parking_spaces) lines.push(`• Parking: ${p.parking_spaces} spaces`);
  } else {
    const ps = schema.portfolio_summary;
    lines.push(`• Portfolio: ${schema.properties.length} buildings`);
    if (ps.total_sf) lines.push(`• Total SF: ${fmtSf(ps.total_sf)}`);
    if (ps.acres) lines.push(`• Acres: ${ps.acres}`);
    if (ps.parking_spaces) lines.push(`• Parking: ${ps.parking_spaces} spaces`);
    if (ps.office_pct != null) {
      const pct = Math.round(ps.office_pct * 100);
      lines.push(`• Office: ${ps.office_sf ? fmtSf(ps.office_sf) + ' / ' : ''}${pct}%`);
    }
    if (ps.clear_height) lines.push(`• Clear Height: ${ps.clear_height}`);
    lines.push('');
    lines.push('Addresses:');
    for (const p of schema.properties) {
      lines.push(`• ${p.address || 'TBD'}${p.sf ? ' — ' + fmtSf(p.sf) : ''}${p.year_built ? ', Built ' + p.year_built : ''}`);
    }
  }
  lines.push('');

  // 3. BUILDING / CONSTRUCTION NOTES
  if (schema.building_notes.length > 0) {
    lines.push('BUILDING / CONSTRUCTION NOTES:');
    for (const note of schema.building_notes) lines.push(`• ${note}`);
    lines.push('');
  }

  // 4. TENANCY (aggregate across properties)
  const allTenants = schema.properties.flatMap(p => p.tenancy);
  const hasMultiTenant = allTenants.length > 0;
  const ps = schema.portfolio_summary;
  if (hasMultiTenant || ps.occupancy_pct != null) {
    lines.push('TENANCY:');
    if (ps.occupancy_pct != null) lines.push(`• Occupancy: ${Math.round(ps.occupancy_pct * 100)}%`);
    for (const t of allTenants) {
      const parts = [t.tenant];
      if (t.sf) parts.push(fmtSf(t.sf));
      if (t.lease_expiration) parts.push(`exp. ${t.lease_expiration}`);
      lines.push(`• ${parts.join(' — ')}`);
    }
    lines.push('');
  }

  // 5. INSURANCE ITEMS
  lines.push('INSURANCE ITEMS / UNDERWRITING QUESTIONS:');
  lines.push(`• Loss Runs: ${schema.insurance.loss_runs}`);
  if (schema.insurance.flood_zone_mode === 'SEE_BELOW') {
    lines.push('• Flood Zone: See below');
  } else {
    lines.push('• Flood Zone: TBD — please confirm as part of quoting');
  }
  lines.push('');

  // 6. FLOOD ZONE MAPS (conditional)
  if (schema.insurance.flood_zone_mode === 'SEE_BELOW') {
    lines.push('FLOOD ZONE MAPS:');
    if (schema.insurance.flood_notes.length > 0) {
      for (const note of schema.insurance.flood_notes) lines.push(`• ${note}`);
    } else {
      for (const p of schema.properties) {
        lines.push(`• ${p.address || schema.deal_name}: [FEMA FIRMette attached]`);
      }
    }
    lines.push('');
    lines.push('[Please see attached FEMA FIRMette(s) for flood zone details]');
    lines.push('');
  }

  lines.push('Thank you,');

  return lines.join('\n');
}
