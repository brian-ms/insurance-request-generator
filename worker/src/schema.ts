export interface DealSchema {
  deal_name: string;
  deal: {
    purchase_price: number | null;
    purchase_price_text: string | null;
    dd_text: string | null;
    closing_text: string | null;
    deposits: string[];
  };
  properties: Array<{
    address: string;
    asset_type: string | null;
    sf: number | null;
    year_built: number | null;
    acres: number | null;
    parking_spaces: number | null;
    door_size: string | null;
    suite_sizes: string | null;
    construction_notes: string[];
    tenancy: Array<{
      tenant: string;
      sf: number | null;
      lease_expiration: string | null;
    }>;
  }>;
  portfolio_summary: {
    total_sf: number | null;
    total_sf_text: string | null;
    acres: number | null;
    parking_spaces: number | null;
    office_sf: number | null;
    office_pct: number | null;
    clear_height: string | null;
    num_buildings: number | null;
    occupancy_pct: number | null;
    proforma_noi: number | null;
  };
  building_notes: string[];
  insurance: {
    loss_runs: string;
    sprinkler: string | null;
    flood_zone_mode: 'SEE_BELOW' | 'TBD';
    flood_notes: string[];
  };
}
