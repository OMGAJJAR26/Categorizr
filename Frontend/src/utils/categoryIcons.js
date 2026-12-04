// Picks an icon (and a soft colour) for ANY expense category name, so a category the user
// makes up ("Dog walker", "Fishing gear") still gets a sensible picture.
//
// How it decides, in order:
//   1. The first group below whose keywords appear in the name ("Business travel" -> travel).
//      More specific groups come first ("Pet food" is pets, not dining).
//   2. Otherwise a neutral icon chosen from the name itself, so the same name always gets the
//      same icon and different unknown names usually look different.
//
// This file returns plain keys; components/home/CategoryChip.jsx turns a key into the drawing.
// The keys are the lucide-react icon names in kebab-case ("shopping-basket").

// [icon key, keywords]. Keywords match from the start of a word ("rent" matches "rental"
// but not "current").
const GROUPS = [
  ["paw-print", "pet|vet|veterinar|dog|cat\\b|kennel|groomer"],
  ["fuel", "fuel|gas\\b|gasoline|petrol|diesel|gas station|ev charging|charging"],
  ["parking-circle", "parking|toll"],
  ["car", "car\\b|cars\\b|auto|vehicle|mileage|automotive|tires?|oil change|car wash|garage"],
  ["bus", "transport|taxi|uber|lyft|bus\\b|train|transit|rideshare|commut|subway|metro|ferry"],
  ["plane", "travel|flight|airfare|airline|airport|trip|vacation|holiday|cruise|luggage"],
  ["hotel", "hotel|lodging|accommodation|airbnb|motel|resort|hostel"],
  ["shopping-basket", "grocer|supermarket|produce|food shop|market\\b"],
  ["coffee", "coffee|cafe|café|espresso|tea\\b|bakery|starbucks"],
  ["wine", "alcohol|wine|beer|liquor|bar\\b|bars\\b|pub\\b|cocktail|brewery|spirits"],
  ["pizza", "fast food|pizza|burger|takeaway|takeout|take-out|delivery food|snack"],
  ["utensils", "dining|restaurant|meal|lunch|dinner|breakfast|food|eatery|catering|cafeteria|entertaining"],
  ["pill", "pharmac|prescription|medicine|drug|supplement|vitamin"],
  ["heart-pulse", "health|medical|doctor|dental|dentist|hospital|clinic|therapy|wellness|vision|optic|physician|surgery|lab test"],
  ["dumbbell", "gym|fitness|sport|workout|yoga|pilates|athletic|exercise|golf"],
  ["zap", "utilit|electric|power\\b|energy|hydro"],
  ["droplets", "water|sewer|plumb"],
  ["wifi", "internet|wifi|broadband|cable|isp\\b"],
  ["smartphone", "phone|mobile|cell|telecom|wireless|data plan"],
  ["sofa", "furniture|decor|appliance|furnish|mattress"],
  ["home", "rent|mortgage|housing|home|house|property|lease|hoa\\b|apartment|condo"],
  ["wrench", "repair|maintenance|hardware|tools?|renovat|improvement|contractor work|handyman|construction"],
  ["flower-2", "garden|lawn|landscap|plant|nursery|yard"],
  ["brush", "clean|laundry|janitor|housekeep|dry clean|maid"],
  ["shield", "insurance|warranty|protection"],
  ["calculator", "tax|accounting|bookkeep|audit|cpa\\b|payroll tax"],
  ["gavel", "legal|lawyer|attorney|law\\b|court|notary|licen[sc]e|permit"],
  ["landmark", "bank|fee|interest|loan|finance|financial|atm|charges|penalt|fine\\b|fines\\b"],
  ["users", "payroll|salary|salaries|wage|staff|employee|team|labor|labour|contractor|freelanc|meeting"],
  ["megaphone", "marketing|advert|promo|ads\\b|branding|sponsor|seo\\b|campaign"],
  ["cloud", "software|saas|cloud|hosting|domain|server|subscription|app\\b|apps\\b|licenses"],
  ["laptop", "computer|laptop|electronic|gadget|tech|it\\b|equipment|device|printer|monitor"],
  ["truck", "shipping|freight|courier|postage|delivery|moving|logistics|cargo"],
  ["paperclip", "office|suppl|stationery|printing|paper|mail|supplies"],
  ["graduation-cap", "education|school|tuition|course|training|college|university|learning|class|seminar|workshop|certif"],
  ["book-open", "book|magazine|newspaper|library|reading|publication"],
  ["ticket", "entertain|movie|cinema|theater|theatre|concert|event|ticket|show|festival|museum|amusement|park\\b"],
  ["film", "film|video|streaming|netflix|hulu|disney|youtube"],
  ["music", "music|spotify|audio|band|instrument|podcast"],
  ["gamepad-2", "game|gaming|playstation|xbox|nintendo|hobby|hobbies"],
  ["shirt", "cloth|apparel|fashion|shoe|wear\\b|garment|uniform|accessor|jewel"],
  ["shopping-bag", "shopping|retail|store|merchandise|amazon|purchase"],
  ["scissors", "beauty|salon|hair|barber|nail|cosmetic|spa\\b|massage|grooming|personal care"],
  ["baby", "kid|child|baby|daycare|toy|nursery|school supplies|diaper|babysit"],
  ["heart", "donat|charit|church|tithe|nonprofit|non-profit|fundrais|offering"],
  ["gift", "gift|present|holiday gift|souvenir|flowers|celebrat|birthday|wedding"],
  ["briefcase", "professional|consult|business|service|services|agency|work\\b"],
  ["wallet", "cash|withdraw|allowance|savings|personal"],
  ["shapes", "misc|other|general|uncategor|various|everything|random|sundry"],
];

const COMPILED = GROUPS.map(([key, words]) => [key, new RegExp(`\\b(?:${words})`, "i")]);

// Neutral icons for names nothing above recognises.
export const FALLBACK_ICONS = ["tag", "bookmark", "layers", "folder", "boxes", "star", "sparkles", "receipt"];

// Colour pairs for the icon tile (background / icon). Chosen by name, so a category keeps its colour.
export const CHIP_COLORS = [
  { bg: "#e0f2fe", fg: "#075985" },
  { bg: "#dcfce7", fg: "#166534" },
  { bg: "#fef3c7", fg: "#92400e" },
  { bg: "#fce7f3", fg: "#9d174d" },
  { bg: "#ede9fe", fg: "#5b21b6" },
  { bg: "#ffedd5", fg: "#9a3412" },
  { bg: "#ccfbf1", fg: "#115e59" },
  { bg: "#fee2e2", fg: "#991b1b" },
];

const normalize = (name) => String(name ?? "").trim().toLowerCase().replace(/\s+/g, " ");

// Small stable hash (djb2) so the same name always maps to the same slot.
const hash = (text) => {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h;
};

export function categoryIconKey(name) {
  const n = normalize(name);
  if (!n) return FALLBACK_ICONS[0];
  const hit = COMPILED.find(([, re]) => re.test(n));
  if (hit) return hit[0];
  return FALLBACK_ICONS[hash(n) % FALLBACK_ICONS.length];
}

export function categoryChipColor(name) {
  return CHIP_COLORS[hash(normalize(name)) % CHIP_COLORS.length];
}
