/** Structured output from the LLM extraction step */
export interface DealSchema {
  deal_name: string;

  deal: {
    purchase_price: number | null;        // raw number, e.g. 8550000
    purchase_price_text: string | null;   // formatted, e.g. "$8,550,000"
    dd_text: string | null;               // due diligence period description
    closing_text: string | null;          // closing timing description
    deposits: string[];                   // deposit notes (optional)
  };

  properties: Array<{
    address: string;
    sf: number | null;
    year_built: number | null;
    acres: number | null;
    parking_spaces: number | null;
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
  };

  building_notes: string[];     // construction type, roof, doors, sprinklers, electrical

  insurance: {
    loss_runs: string;           // always "TBD (we will request as available)"
    flood_zone_mode: 'SEE_BELOW' | 'TBD';
    flood_notes: string[];       // per-property flood zone notes if FEMA attached
  };
}

export interface GenerateOutput {
  subject: string;
  body: string;
  schema: DealSchema;
  docxKey: string;     // R2 key
  docxUrl: string;     // signed URL
}
