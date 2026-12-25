// Pure K344 compensation engine; no DOM, network or storage dependencies.
export const RESOURCE_TYPES = ["wood", "stone", "iron", "food", "silver"] as const;
export type Resource = (typeof RESOURCE_TYPES)[number];
export type FortMode = "silver" | "resources";
export type CharacterKind = "hero" | "captain";
export type TroopKind = "guards" | "specialists" | "monsters";
export type UnitKind = "siegeEngines" | "mercenaries" | "portals" | "gold" |
  "tar" | "clanCapital" | "otherClanBuildings";
export type LossInput =
  | { kind: CharacterKind; level: number; quantity: number }
  | { kind: TroopKind; level: number; quantity: number }
  | { kind: UnitKind; quantity: number }
  | { kind: "resources"; resource: Resource; quantity: number }
  | { kind: "clanForts"; mode: FortMode; quantity: number };

export interface Ruleset {
  schemaVersion: number;
  kingdom: number;
  source: { compensationChat: string; roeChat: string;
    compensationSection: string; courtFeeSection: string };
  settings: {
    reportLanguage: string;
    reportMaxCharacters: number;
    quantityMultipliers: Record<string, number>;
    courtFee: { enabledByDefault: boolean; percent: number;
      base: string; rounding: string };
  };
  rates: Record<CharacterKind, { silverPerLevel: number }> &
    Record<TroopKind, { silverPerUnitByLevel: Record<string, number> }> &
    Record<UnitKind, { silverPerUnit: number }> & {
      resources: { returnInFull: boolean; types: string[] };
      clanForts: { publishedOptions: {
        silver: { amountPerUnit: number };
        resources: { amountPerUnit: number; types: string[];
          allocation: string };
      }};
    };
}

export interface CalculatedLine {
  loss: LossInput;
  unitAmount: number;
  amount: number;
  destination: "silverCompensation" | "resourceReturn" | "fortResources";
}

export interface Calculation {
  lines: CalculatedLine[];
  silverCompensation: number;
  courtFeeEnabled: boolean;
  courtFee: number;
  silverWithCourtFee: number;
  resourcesToReturn: Record<Resource, number>;
  fortResources: { amount: number; types: string[]; allocation: string };
}

export interface ReportOptions {
  affectedPlayer?: string;
  responsiblePlayer?: string;
}

export interface Report {
  text: string;
  characterCount: number;
  limit: number;
  messages: string[];
}

const MAX = BigInt(Number.MAX_SAFE_INTEGER);
const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const LABELS: Record<LossInput["kind"], string> = {
  hero: "Hero",
  captain: "Captain",
  guards: "Guards",
  specialists: "Specialists",
  monsters: "Monsters",
  siegeEngines: "Siege engines",
  mercenaries: "Mercenaries",
  portals: "Portals",
  gold: "Gold",
  tar: "Tar",
  resources: "Resources",
  clanForts: "Clan forts",
  clanCapital: "Clan capital",
  otherClanBuildings: "Other clan buildings"
};

function fail(message: string): never {
  throw new RangeError(message);
}

function integer(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    fail(label + " must be a non-negative safe integer.");
  }
  return value;
}

function safeBig(value: bigint, label: string): number {
  if (value < 0n || value > MAX) fail(label + " exceeds the safe integer range.");
  return Number(value);
}

function sum(a: number, b: number): number {
  return safeBig(BigInt(a) + BigInt(b), "Total");
}

function multiply(a: number, b: number): number {
  return safeBig(BigInt(a) * BigInt(b), "Subtotal");
}

function level(value: number): number {
  if (integer(value, "Level") === 0) fail("Level must be positive.");
  return value;
}

// Unsuffixed values accept plain or consistently grouped thousands.
// Suffixed values accept a decimal dot or comma, e.g. 1.5M or 1,5M.
// No fractions of a game unit, exponent notation, or silent rounding.
export function parseQuantity(
  input: string | number,
  multipliers: Record<string, number> = { K: 1000, M: 1000000, B: 1000000000 }
): number {
  if (typeof input === "number") return integer(input, "Quantity");
  const value = input.trim();
  if (value === "") return 0;
  if (value.length > 128) fail("Quantity is too long.");
  const suffix = /^(\d+)(?:[.,](\d+))?\s*([KMB])$/i.exec(value);
  if (suffix) {
    const fraction = suffix[2] ?? "";
    const multiplier = integer(multipliers[suffix[3].toUpperCase()], "Multiplier");
    const divisor = 10n ** BigInt(fraction.length);
    const scaled = BigInt(suffix[1] + fraction) * BigInt(multiplier);
    if (scaled % divisor !== 0n) fail("Quantity must be a whole unit.");
    return safeBig(scaled / divisor, "Quantity");
  }
  if (/^\d+$/.test(value)) return safeBig(BigInt(value), "Quantity");
  if (/^\d{1,3}(?:,\d{3})+$/.test(value) ||
      /^\d{1,3}(?:\.\d{3})+$/.test(value) ||
      /^\d{1,3}(?:[ \u00a0\u202f]\d{3})+$/.test(value)) {
    return safeBig(BigInt(value.replace(/[^\d]/g, "")), "Quantity");
  }
  fail("Invalid quantity.");
}

function normalize(loss: LossInput): LossInput {
  const quantity = integer(loss.quantity, "Quantity");
  if ("level" in loss) return { kind: loss.kind, level: level(loss.level), quantity };
  if (loss.kind === "resources") {
    if (!RESOURCE_TYPES.includes(loss.resource)) fail("Unknown resource.");
    return { kind: loss.kind, resource: loss.resource, quantity };
  }
  if (loss.kind === "clanForts") {
    if (loss.mode !== "silver" && loss.mode !== "resources") fail("Unknown fort mode.");
    return { kind: loss.kind, mode: loss.mode, quantity };
  }
  return { kind: loss.kind, quantity };
}

function key(loss: LossInput): string {
  if ("level" in loss) return loss.kind + ":" + loss.level;
  if (loss.kind === "resources") return loss.kind + ":" + loss.resource;
  if (loss.kind === "clanForts") return loss.kind + ":" + loss.mode;
  return loss.kind;
}

export function mergeLosses(losses: readonly LossInput[]): LossInput[] {
  const map = new Map<string, LossInput>();
  for (const raw of losses) {
    const loss = normalize(raw);
    if (loss.quantity === 0) continue;
    const id = key(loss);
    const old = map.get(id);
    map.set(id, { ...loss, quantity: sum(old?.quantity ?? 0, loss.quantity) });
  }
  return [...map.values()];
}

export function calculateLine(loss: LossInput, rules: Ruleset): CalculatedLine {
  const normalized = normalize(loss);
  let unitAmount: number;
  let destination: CalculatedLine["destination"] = "silverCompensation";
  switch (normalized.kind) {
    case "hero":
    case "captain":
      unitAmount = multiply(
        integer(rules.rates[normalized.kind].silverPerLevel, "Rate"),
        normalized.level
      );
      break;
    case "guards":
    case "specialists":
    case "monsters":
      unitAmount = integer(
        rules.rates[normalized.kind].silverPerUnitByLevel[String(normalized.level)],
        "Rate for this troop level"
      );
      break;
    case "resources":
      if (!rules.rates.resources.returnInFull ||
          !rules.rates.resources.types.includes(normalized.resource)) {
        fail("Resource not supported by this ruleset.");
      }
      unitAmount = 1;
      destination = "resourceReturn";
      break;
    case "clanForts":
      unitAmount = integer(
        rules.rates.clanForts.publishedOptions[normalized.mode].amountPerUnit,
        "Fort rate"
      );
      if (normalized.mode === "resources") destination = "fortResources";
      break;
    case "siegeEngines":
    case "mercenaries":
    case "portals":
    case "gold":
    case "tar":
    case "clanCapital":
    case "otherClanBuildings":
      unitAmount = integer(rules.rates[normalized.kind].silverPerUnit, "Rate");
      break;
    default:
      return fail("Unknown loss type.");
  }
  return { loss: normalized, unitAmount,
    amount: multiply(unitAmount, normalized.quantity), destination };
}

export function calculateCompensation(
  losses: readonly LossInput[],
  rules: Ruleset,
  includeCourtFee = rules.settings.courtFee.enabledByDefault
): Calculation {
  const lines = mergeLosses(losses).map(loss => calculateLine(loss, rules));
  const resourcesToReturn: Record<Resource, number> = {
    wood: 0, stone: 0, iron: 0, food: 0, silver: 0
  };
  const fort = rules.rates.clanForts.publishedOptions.resources;
  const fortResources = { amount: 0, types: [...fort.types],
    allocation: fort.allocation };
  let silverCompensation = 0;
  for (const line of lines) {
    if (line.destination === "fortResources") {
      fortResources.amount = sum(fortResources.amount, line.amount);
    } else if (line.destination === "resourceReturn" &&
               line.loss.kind === "resources") {
      const resource = line.loss.resource;
      resourcesToReturn[resource] = sum(resourcesToReturn[resource], line.amount);
    } else {
      silverCompensation = sum(silverCompensation, line.amount);
    }
  }
  const feeRule = rules.settings.courtFee;
  if (feeRule.base !== "silverCompensation" || feeRule.rounding !== "nearestInteger") {
    fail("Unsupported court fee calculation.");
  }
  const percent = integer(feeRule.percent, "Court fee percentage");
  const courtFee = includeCourtFee
    ? safeBig((BigInt(silverCompensation) * BigInt(percent) + 50n) / 100n, "Court fee")
    : 0;
  return { lines, silverCompensation, courtFeeEnabled: includeCourtFee, courtFee,
    silverWithCourtFee: sum(silverCompensation, courtFee),
    resourcesToReturn, fortResources };
}

// Count UTF-16 code units conservatively, including all spaces and newlines.
export function splitReport(text: string, limit: number): string[] {
  if (integer(limit, "Message limit") < 32) fail("Message limit is too small.");
  if (text.length <= limit) return [text];
  const lines = text.split("\n");
  // Reserving room for the maximum possible number of parts prevents headers
  // from pushing a completed message over the limit.
  const digits = String(lines.length).length;
  const reserved = ("Part " + "9".repeat(digits) + "/" +
    "9".repeat(digits) + "\n").length;
  const capacity = limit - reserved;
  const parts: string[] = [];
  let buffer: string[] = [];
  let length = 0;
  for (const line of lines) {
    if (line.length > capacity) fail("A report line exceeds the message limit.");
    const extra = line.length + (buffer.length ? 1 : 0);
    if (buffer.length && length + extra > capacity) {
      parts.push(buffer.join("\n"));
      buffer = [];
      length = 0;
    }
    length += line.length + (buffer.length ? 1 : 0);
    buffer.push(line);
  }
  if (buffer.length) parts.push(buffer.join("\n"));
  return parts.map((part, i) => "Part " + (i + 1) + "/" + parts.length + "\n" + part);
}

function cleanName(value: string | undefined): string {
  const name = (value ?? "").replace(/\s+/gu, " ").trim();
  if (name.length > 100) fail("Player name must be at most 100 characters.");
  return name;
}

function describe(line: CalculatedLine): string {
  const loss = line.loss;
  const label = LABELS[loss.kind];
  const descriptor = "level" in loss ? label + " L" + loss.level : label;
  const amount = FORMAT.format(line.amount);
  const quantity = FORMAT.format(loss.quantity);
  if (line.destination === "resourceReturn" && loss.kind === "resources") {
    return loss.resource + ": " + amount + " (return)";
  }
  if (line.destination === "fortResources") {
    return quantity + " Clan fort(s): " + amount + " resources (allocation unspecified)";
  }
  return quantity + " " + descriptor + ": " + amount + " silver";
}

export function generateReport(
  calculation: Calculation,
  rules: Ruleset,
  options: ReportOptions = {}
): Report {
  if (rules.settings.reportLanguage !== "en") fail("Unsupported report language.");
  const affected = cleanName(options.affectedPlayer);
  const responsible = cleanName(options.responsiblePlayer);
  const lines = ["K" + rules.kingdom + " ROE COMPENSATION"];
  if (affected) lines.push("Affected player: " + affected);
  if (responsible) lines.push("Responsible player: " + responsible);
  lines.push("", "LOSSES");
  for (const line of calculation.lines) lines.push(describe(line));
  lines.push("", "Silver compensation: " + FORMAT.format(calculation.silverCompensation));
  if (calculation.courtFeeEnabled) {
    lines.push("Court fee (" + rules.settings.courtFee.percent + "%): " +
      FORMAT.format(calculation.courtFee));
  }
  lines.push("TOTAL SILVER (compensation + fees): " +
    FORMAT.format(calculation.silverWithCourtFee));
  const returned = RESOURCE_TYPES.filter(r => calculation.resourcesToReturn[r] > 0);
  if (returned.length > 0 || calculation.fortResources.amount > 0) {
    lines.push("", "RESOURCES TO RETURN");
    for (const resource of returned) {
      lines.push(resource + ": " + FORMAT.format(calculation.resourcesToReturn[resource]));
    }
    if (calculation.fortResources.amount > 0) {
      lines.push("Clan forts: " + FORMAT.format(calculation.fortResources.amount) +
        " resources; allocation unspecified");
    }
  }
  lines.push("", "Guidelines: " + rules.source.compensationChat,
    "Estimate only; not a ruling.", "Calculated with C2i Clan Infoteca.");
  const text = lines.join("\n");
  const limit = rules.settings.reportMaxCharacters;
  return { text, characterCount: text.length, limit,
    messages: splitReport(text, limit) };
}
