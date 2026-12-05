// US regions as buyers and newsletters say them ("Midwest", "Southeast"), mapped to states.
// Pure data, safe on server and client.

export interface Region {
  key: string;
  label: string;
  states: string[];
  /** How listings write it. */
  pattern: RegExp;
}

export const REGIONS: Region[] = [
  { key: "southeast", label: "Southeast", states: ["FL", "GA", "AL", "SC", "NC", "TN", "MS", "KY", "VA"], pattern: /\bsouth ?east(ern)?\b/i },
  { key: "texas_south", label: "Texas & South Central", states: ["TX", "OK", "LA", "AR"], pattern: /\bsouth ?central\b|\bgulf coast\b/i },
  { key: "midwest", label: "Midwest", states: ["OH", "MI", "IN", "IL", "WI", "MN", "IA", "MO", "KS", "NE", "SD", "ND"], pattern: /\bmid ?west(ern)?\b/i },
  { key: "northeast", label: "Northeast", states: ["NY", "NJ", "PA", "MA", "CT", "RI", "NH", "VT", "ME", "MD", "DE", "DC"], pattern: /\bnorth ?east(ern)?\b|\bnew england\b|\bmid-?atlantic\b|\btri-?state\b/i },
  { key: "southwest", label: "Southwest", states: ["AZ", "NM", "NV", "UT", "CO"], pattern: /\bsouth ?west(ern)?\b|\bmountain west\b/i },
  { key: "west", label: "West Coast & Northwest", states: ["CA", "OR", "WA", "ID", "MT", "WY", "AK", "HI"], pattern: /\bwest coast\b|\bpacific north ?west\b|\bnorth ?west\b/i },
];

/** States implied by a region named in free text, e.g. "Location: Midwest". Empty if none. */
export function regionStates(text: string): string[] {
  return [...new Set(REGIONS.filter((r) => r.pattern.test(text)).flatMap((r) => r.states))];
}

/** The listing says it can move or be run from anywhere. */
export const RELOCATABLE = /\brelocatable\b|can be relocated|run (it )?from anywhere|fully remote|can be run remotely/i;
