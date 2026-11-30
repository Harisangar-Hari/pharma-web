/**
 * A small, curated interaction screen. It is a safety prompt, not a clinical
 * decision system: it flags common pairs and tells staff to confirm with the
 * prescriber. Matching is by keyword in the product name.
 */
type Interaction = {
  a: string;
  b: string;
  severity: "HIGH" | "MODERATE";
  advice: string;
};

const INTERACTIONS: Interaction[] = [
  {
    a: "warfarin",
    b: "aspirin",
    severity: "HIGH",
    advice: "Increased bleeding risk. Confirm with the prescriber.",
  },
  {
    a: "warfarin",
    b: "ibuprofen",
    severity: "HIGH",
    advice: "NSAIDs raise bleeding risk with warfarin.",
  },
  {
    a: "warfarin",
    b: "amoxicillin",
    severity: "MODERATE",
    advice: "Antibiotics can change INR. Monitor and confirm.",
  },
  {
    a: "metformin",
    b: "alcohol",
    severity: "MODERATE",
    advice: "Alcohol increases the risk of lactic acidosis.",
  },
  {
    a: "metformin",
    b: "contrast",
    severity: "HIGH",
    advice: "Hold metformin around contrast imaging; confirm with prescriber.",
  },
  {
    a: "simvastatin",
    b: "clarithromycin",
    severity: "HIGH",
    advice: "High risk of myopathy. Avoid or confirm alternative.",
  },
  {
    a: "simvastatin",
    b: "grapefruit",
    severity: "MODERATE",
    advice: "Grapefruit raises statin levels.",
  },
  {
    a: "ciprofloxacin",
    b: "antacid",
    severity: "MODERATE",
    advice: "Antacids reduce absorption; separate doses by 2 hours.",
  },
  {
    a: "tetracycline",
    b: "antacid",
    severity: "MODERATE",
    advice: "Antacids and dairy reduce absorption.",
  },
  {
    a: "levothyroxine",
    b: "calcium",
    severity: "MODERATE",
    advice: "Calcium reduces absorption; separate by 4 hours.",
  },
  {
    a: "levothyroxine",
    b: "iron",
    severity: "MODERATE",
    advice: "Iron reduces absorption; separate by 4 hours.",
  },
  {
    a: "ssri",
    b: "tramadol",
    severity: "HIGH",
    advice: "Serotonin syndrome risk. Confirm with the prescriber.",
  },
  {
    a: "sertraline",
    b: "tramadol",
    severity: "HIGH",
    advice: "Serotonin syndrome risk. Confirm with the prescriber.",
  },
  {
    a: "fluoxetine",
    b: "tramadol",
    severity: "HIGH",
    advice: "Serotonin syndrome risk. Confirm with the prescriber.",
  },
  {
    a: "methotrexate",
    b: "ibuprofen",
    severity: "HIGH",
    advice: "NSAIDs reduce methotrexate clearance.",
  },
  {
    a: "ramipril",
    b: "potassium",
    severity: "MODERATE",
    advice: "ACE inhibitors can raise potassium; avoid supplements unless advised.",
  },
  {
    a: "losartan",
    b: "potassium",
    severity: "MODERATE",
    advice: "ARBs can raise potassium; avoid supplements unless advised.",
  },
  {
    a: "diclofenac",
    b: "warfarin",
    severity: "HIGH",
    advice: "Increased bleeding risk. Confirm with the prescriber.",
  },
  {
    a: "prednisolone",
    b: "ibuprofen",
    severity: "MODERATE",
    advice: "Combined ulcer risk; consider gastroprotection.",
  },
  {
    a: "paracetamol",
    b: "paracetamol",
    severity: "MODERATE",
    advice: "Multiple paracetamol products can exceed the daily maximum.",
  },
];

export type InteractionWarning = {
  products: [string, string];
  severity: "HIGH" | "MODERATE";
  advice: string;
};

export function findInteractions(names: string[]): InteractionWarning[] {
  const lowered = names.map((name) => name.toLowerCase());
  const warnings: InteractionWarning[] = [];
  const seen = new Set<string>();

  for (const rule of INTERACTIONS) {
    const matches = lowered
      .map((name, index) => ({ name, index }))
      .filter((entry) => entry.name.includes(rule.a) || entry.name.includes(rule.b));

    for (let i = 0; i < matches.length; i++) {
      for (let j = i + 1; j < matches.length; j++) {
        const first = matches[i];
        const second = matches[j];
        const firstHit = first.name.includes(rule.a) || first.name.includes(rule.b);
        const secondHit = second.name.includes(rule.a) || second.name.includes(rule.b);
        if (!firstHit || !secondHit) continue;
        // Require the pair to cover both sides of the rule.
        const coversA = first.name.includes(rule.a) || second.name.includes(rule.a);
        const coversB = first.name.includes(rule.b) || second.name.includes(rule.b);
        if (!coversA || !coversB) continue;
        if (first.index === second.index) continue;

        const key = `${first.name}|${second.name}|${rule.a}|${rule.b}`;
        if (seen.has(key)) continue;
        seen.add(key);
        warnings.push({
          products: [names[first.index], names[second.index]],
          severity: rule.severity,
          advice: rule.advice,
        });
      }
    }
  }

  return warnings;
}
