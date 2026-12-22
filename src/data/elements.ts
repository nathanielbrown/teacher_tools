export type ElementCategory =
  | 'alkaliMetal'
  | 'alkalineEarth'
  | 'transitionMetal'
  | 'postTransition'
  | 'metalloid'
  | 'nonmetal'
  | 'halogen'
  | 'nobleGas'
  | 'lanthanide'
  | 'actinide';

export type MatterState = 'solid' | 'liquid' | 'gas' | 'unknown';

export type TrendMode = 'category' | 'state' | 'electronegativity' | 'radius' | 'ionization';

export type TempUnit = 'C' | 'K';

export interface ElementInfo {
  number: number;
  symbol: string;
  name: string;
  mass: number;
  commonMassNumber: number;
  category: ElementCategory;
  period: number;
  group: number | null;
  gridRow: number;
  gridCol: number;
  meltK: number | null;
  boilK: number | null;
  electronegativity: number | null;
  atomicRadiusPm: number | null;
  ionizationEv: number | null;
  shells: number[];
  uses: string;
}

export const ELEMENT_CATEGORIES: ElementCategory[] = [
  'alkaliMetal',
  'alkalineEarth',
  'transitionMetal',
  'postTransition',
  'metalloid',
  'nonmetal',
  'halogen',
  'nobleGas',
  'lanthanide',
  'actinide',
];

export const CATEGORY_COLORS: Record<
  ElementCategory,
  { bg: string; border: string; text: string; hex: string }
> = {
  alkaliMetal: { bg: 'bg-rose-500/15', border: 'border-rose-500/50', text: 'text-rose-700 dark:text-rose-300', hex: '#f43f5e' },
  alkalineEarth: { bg: 'bg-orange-500/15', border: 'border-orange-500/50', text: 'text-orange-700 dark:text-orange-300', hex: '#f97316' },
  transitionMetal: { bg: 'bg-amber-500/15', border: 'border-amber-500/50', text: 'text-amber-700 dark:text-amber-300', hex: '#f59e0b' },
  postTransition: { bg: 'bg-teal-500/15', border: 'border-teal-500/50', text: 'text-teal-700 dark:text-teal-300', hex: '#14b8a6' },
  metalloid: { bg: 'bg-cyan-500/15', border: 'border-cyan-500/50', text: 'text-cyan-700 dark:text-cyan-300', hex: '#06b6d4' },
  nonmetal: { bg: 'bg-emerald-500/15', border: 'border-emerald-500/50', text: 'text-emerald-700 dark:text-emerald-300', hex: '#10b981' },
  halogen: { bg: 'bg-sky-500/15', border: 'border-sky-500/50', text: 'text-sky-700 dark:text-sky-300', hex: '#0ea5e9' },
  nobleGas: { bg: 'bg-violet-500/15', border: 'border-violet-500/50', text: 'text-violet-700 dark:text-violet-300', hex: '#8b5cf6' },
  lanthanide: { bg: 'bg-pink-500/15', border: 'border-pink-500/50', text: 'text-pink-700 dark:text-pink-300', hex: '#ec4899' },
  actinide: { bg: 'bg-fuchsia-500/15', border: 'border-fuchsia-500/50', text: 'text-fuchsia-700 dark:text-fuchsia-300', hex: '#d946ef' },
};

const CAT_FALLBACK_USES: Record<ElementCategory, string> = {
  alkaliMetal: 'Highly reactive soft metal stored under oil',
  alkalineEarth: 'Reactive metal used in alloys and compounds',
  transitionMetal: 'Dense metal often used in alloys and catalysts',
  postTransition: 'Softer metal used in electronics and coatings',
  metalloid: 'Semiconductor element with metal and nonmetal traits',
  nonmetal: 'Essential nonmetal element in chemistry and life',
  halogen: 'Reactive salt-forming element',
  nobleGas: 'Unreactive gas used in lighting and shielding',
  lanthanide: 'Rare-earth metal used in magnets, lasers, and optics',
  actinide: 'Radioactive heavy element studied in nuclear science',
};

const USES_MAP: Record<number, string> = {
  1: 'Clean fuel, stars, water, and ammonia fertilizers',
  2: 'Party balloons, MRI cooling, and deep-sea breathing mixes',
  3: 'Rechargeable batteries, lightweight alloys, and glass',
  4: 'Aerospace mirrors, X-ray windows, and tough springs',
  5: 'Fiberglass insulation, cookware glass, and plant nutrients',
  6: 'Basis of life, diamonds, graphite pencils, and steel',
  7: '78% of air, fertilizers, food packaging, and DNA',
  8: 'Breathing, combustion, water, and rocket oxidizers',
  9: 'Toothpaste compounds, non-stick coatings, and refrigerants',
  10: 'Bright glowing neon signs and high-voltage indicators',
  11: 'Table salt (NaCl), streetlights, and nerve signals',
  12: 'Lightweight bike frames, fireworks, and chlorophyll',
  13: 'Drink cans, aircraft bodies, foil, and window frames',
  14: 'Computer microchips, solar panels, glass, and sand',
  15: 'DNA, bones, matches, and agricultural fertilizers',
  16: 'Vulcanized rubber, matches, sulfuric acid, and proteins',
  17: 'Pool disinfection, clean drinking water, and PVC pipes',
  18: 'Light bulb fill gas, welding shields, and double-glazed windows',
  19: 'Plant fertilizers, soaps, bananas, and muscle function',
  20: 'Bones, teeth, chalk, limestone, and concrete',
  21: 'Lightweight aerospace alloys and bright stadium lamps',
  22: 'Aircraft engines, medical implants, and white paint',
  23: 'High-strength tool steel and jet engine parts',
  24: 'Stainless steel, shiny plating, and vibrant pigments',
  25: 'Steel toughening, dry-cell batteries, and glassmaking',
  26: 'Buildings, bridges, tools, magnets, and red blood cells',
  27: 'Lithium-ion batteries, blue glass, and superalloys',
  28: 'Coins, stainless steel, batteries, and magnets',
  29: 'Electrical wiring, plumbing pipes, coins, and motors',
  30: 'Rust-proof galvanizing, brass alloys, and sunscreen',
  31: 'LEDs, smartphone chips, and safe liquid thermometers',
  32: 'Fibre optics, night-vision lenses, and transistors',
  33: 'Semiconductors and specialized optical glass',
  34: 'Solar cells, photocopiers, and glass tinting',
  35: 'Flame retardants, photography, and pool sanitizers',
  36: 'Camera flashes, energy-saving windows, and lasers',
  37: 'Atomic clocks, fireworks, and vacuum-tube getters',
  38: 'Brilliant red fireworks and glow-in-the-dark paints',
  47: 'Jewellery, mirrors, solar panels, and best conductor',
  50: 'Food can linings, solder, bronze, and pewter',
  53: 'Antiseptics, thyroid health, and LCD polarizers',
  54: 'Car headlights, cinema projectors, and spacecraft ion drives',
  56: 'Medical X-ray imaging and green fireworks',
  74: 'Light bulb filaments, welding tips, and armor alloys',
  78: 'Catalytic converters, jewellery, and lab equipment',
  79: 'Jewellery, reliable microchip contacts, and space visors',
  80: 'Legacy thermometers, fluorescent lamps, and barometers',
  82: 'Car batteries, radiation shielding, and diving weights',
  86: 'Naturally occurring radioactive gas from granite soil',
  88: 'Historic glow paint and targeted cancer research',
  92: 'Nuclear power plant fuel and deep-space probes',
  94: 'Spacecraft radioisotope generators (Voyager, Mars rovers)',
};

type RawElement = [
  number, // Z
  string, // symbol
  string, // name
  number, // atomic mass
  number, // common mass number (for Bohr Atom Builder)
  ElementCategory,
  number, // period
  number | null, // group
  number, // gridRow
  number, // gridCol
  number | null, // meltK
  number | null, // boilK
  number | null, // electronegativity
  number | null, // atomicRadiusPm
  number | null, // ionizationEv
  number[], // ground-state shells (sum MUST equal Z)
];

const RAW_ELEMENTS: RawElement[] = [
  [1, 'H', 'Hydrogen', 1.008, 1, 'nonmetal', 1, 1, 1, 1, 14, 20, 2.2, 53, 13.6, [1]],
  [2, 'He', 'Helium', 4.003, 4, 'nobleGas', 1, 18, 1, 18, null, 4, null, 31, 24.59, [2]],
  [3, 'Li', 'Lithium', 6.94, 7, 'alkaliMetal', 2, 1, 2, 1, 454, 1615, 0.98, 167, 5.39, [2, 1]],
  [4, 'Be', 'Beryllium', 9.012, 9, 'alkalineEarth', 2, 2, 2, 2, 1560, 2742, 1.57, 112, 9.32, [2, 2]],
  [5, 'B', 'Boron', 10.81, 11, 'metalloid', 2, 13, 2, 13, 2349, 4200, 2.04, 87, 8.3, [2, 3]],
  [6, 'C', 'Carbon', 12.011, 12, 'nonmetal', 2, 14, 2, 14, 3823, 4098, 2.55, 67, 11.26, [2, 4]],
  [7, 'N', 'Nitrogen', 14.007, 14, 'nonmetal', 2, 15, 2, 15, 63, 77, 3.04, 56, 14.53, [2, 5]],
  [8, 'O', 'Oxygen', 15.999, 16, 'nonmetal', 2, 16, 2, 16, 54, 90, 3.44, 48, 13.62, [2, 6]],
  [9, 'F', 'Fluorine', 18.998, 19, 'halogen', 2, 17, 2, 17, 53, 85, 3.98, 42, 17.42, [2, 7]],
  [10, 'Ne', 'Neon', 20.18, 20, 'nobleGas', 2, 18, 2, 18, 25, 27, null, 38, 21.56, [2, 8]],
  [11, 'Na', 'Sodium', 22.99, 23, 'alkaliMetal', 3, 1, 3, 1, 371, 1156, 0.93, 190, 5.14, [2, 8, 1]],
  [12, 'Mg', 'Magnesium', 24.305, 24, 'alkalineEarth', 3, 2, 3, 2, 923, 1363, 1.31, 145, 7.65, [2, 8, 2]],
  [13, 'Al', 'Aluminium', 26.982, 27, 'postTransition', 3, 13, 3, 13, 933, 2792, 1.61, 118, 5.99, [2, 8, 3]],
  [14, 'Si', 'Silicon', 28.085, 28, 'metalloid', 3, 14, 3, 14, 1687, 3538, 1.9, 111, 8.15, [2, 8, 4]],
  [15, 'P', 'Phosphorus', 30.974, 31, 'nonmetal', 3, 15, 3, 15, 317, 554, 2.19, 98, 10.49, [2, 8, 5]],
  [16, 'S', 'Sulfur', 32.06, 32, 'nonmetal', 3, 16, 3, 16, 388, 718, 2.58, 88, 10.36, [2, 8, 6]],
  [17, 'Cl', 'Chlorine', 35.45, 35, 'halogen', 3, 17, 3, 17, 172, 239, 3.16, 79, 12.97, [2, 8, 7]],
  [18, 'Ar', 'Argon', 39.948, 40, 'nobleGas', 3, 18, 3, 18, 84, 87, null, 71, 15.76, [2, 8, 8]],
  [19, 'K', 'Potassium', 39.098, 39, 'alkaliMetal', 4, 1, 4, 1, 337, 1032, 0.82, 243, 4.34, [2, 8, 8, 1]],
  [20, 'Ca', 'Calcium', 40.078, 40, 'alkalineEarth', 4, 2, 4, 2, 1115, 1757, 1.0, 194, 6.11, [2, 8, 8, 2]],
  [21, 'Sc', 'Scandium', 44.956, 45, 'transitionMetal', 4, 3, 4, 3, 1814, 3109, 1.36, 184, 6.56, [2, 8, 9, 2]],
  [22, 'Ti', 'Titanium', 47.867, 48, 'transitionMetal', 4, 4, 4, 4, 1941, 3560, 1.54, 176, 6.83, [2, 8, 10, 2]],
  [23, 'V', 'Vanadium', 50.942, 51, 'transitionMetal', 4, 5, 4, 5, 2183, 3680, 1.63, 171, 6.75, [2, 8, 11, 2]],
  [24, 'Cr', 'Chromium', 51.996, 52, 'transitionMetal', 4, 6, 4, 6, 2180, 2944, 1.66, 166, 6.77, [2, 8, 13, 1]],
  [25, 'Mn', 'Manganese', 54.938, 55, 'transitionMetal', 4, 7, 4, 7, 1519, 2334, 1.55, 161, 7.43, [2, 8, 13, 2]],
  [26, 'Fe', 'Iron', 55.845, 56, 'transitionMetal', 4, 8, 4, 8, 1811, 3134, 1.83, 156, 7.9, [2, 8, 14, 2]],
  [27, 'Co', 'Cobalt', 58.933, 59, 'transitionMetal', 4, 9, 4, 9, 1768, 3200, 1.88, 152, 7.88, [2, 8, 15, 2]],
  [28, 'Ni', 'Nickel', 58.693, 59, 'transitionMetal', 4, 10, 4, 10, 1728, 3186, 1.91, 149, 7.64, [2, 8, 16, 2]],
  [29, 'Cu', 'Copper', 63.546, 64, 'transitionMetal', 4, 11, 4, 11, 1358, 2835, 1.9, 145, 7.73, [2, 8, 18, 1]],
  [30, 'Zn', 'Zinc', 65.38, 65, 'transitionMetal', 4, 12, 4, 12, 693, 1180, 1.65, 142, 9.39, [2, 8, 18, 2]],
  [31, 'Ga', 'Gallium', 69.723, 70, 'postTransition', 4, 13, 4, 13, 303, 2673, 1.81, 136, 6.0, [2, 8, 18, 3]],
  [32, 'Ge', 'Germanium', 72.63, 73, 'metalloid', 4, 14, 4, 14, 1211, 3106, 2.01, 125, 7.9, [2, 8, 18, 4]],
  [33, 'As', 'Arsenic', 74.922, 75, 'metalloid', 4, 15, 4, 15, 1090, 887, 2.18, 114, 9.79, [2, 8, 18, 5]],
  [34, 'Se', 'Selenium', 78.971, 79, 'nonmetal', 4, 16, 4, 16, 494, 958, 2.55, 103, 9.75, [2, 8, 18, 6]],
  [35, 'Br', 'Bromine', 79.904, 80, 'halogen', 4, 17, 4, 17, 266, 332, 2.96, 94, 11.81, [2, 8, 18, 7]],
  [36, 'Kr', 'Krypton', 83.798, 84, 'nobleGas', 4, 18, 4, 18, 116, 120, 3.0, 88, 14.0, [2, 8, 18, 8]],
  [37, 'Rb', 'Rubidium', 85.468, 85, 'alkaliMetal', 5, 1, 5, 1, 312, 961, 0.82, 265, 4.18, [2, 8, 18, 8, 1]],
  [38, 'Sr', 'Strontium', 87.62, 88, 'alkalineEarth', 5, 2, 5, 2, 1050, 1655, 0.95, 219, 5.69, [2, 8, 18, 8, 2]],
  [39, 'Y', 'Yttrium', 88.906, 89, 'transitionMetal', 5, 3, 5, 3, 1799, 3609, 1.22, 212, 6.22, [2, 8, 18, 9, 2]],
  [40, 'Zr', 'Zirconium', 91.224, 91, 'transitionMetal', 5, 4, 5, 4, 2128, 4682, 1.33, 206, 6.63, [2, 8, 18, 10, 2]],
  [41, 'Nb', 'Niobium', 92.906, 93, 'transitionMetal', 5, 5, 5, 5, 2750, 5017, 1.6, 198, 6.76, [2, 8, 18, 12, 1]],
  [42, 'Mo', 'Molybdenum', 95.95, 96, 'transitionMetal', 5, 6, 5, 6, 2896, 4912, 2.16, 190, 7.09, [2, 8, 18, 13, 1]],
  [43, 'Tc', 'Technetium', 98, 98, 'transitionMetal', 5, 7, 5, 7, 2430, 4538, 1.9, 183, 7.28, [2, 8, 18, 13, 2]],
  [44, 'Ru', 'Ruthenium', 101.07, 101, 'transitionMetal', 5, 8, 5, 8, 2607, 4423, 2.2, 178, 7.36, [2, 8, 18, 15, 1]],
  [45, 'Rh', 'Rhodium', 102.91, 103, 'transitionMetal', 5, 9, 5, 9, 2237, 3968, 2.28, 173, 7.46, [2, 8, 18, 16, 1]],
  [46, 'Pd', 'Palladium', 106.42, 106, 'transitionMetal', 5, 10, 5, 10, 1828, 3236, 2.2, 169, 8.34, [2, 8, 18, 18]],
  [47, 'Ag', 'Silver', 107.87, 108, 'transitionMetal', 5, 11, 5, 11, 1235, 2435, 1.93, 165, 7.58, [2, 8, 18, 18, 1]],
  [48, 'Cd', 'Cadmium', 112.41, 112, 'transitionMetal', 5, 12, 5, 12, 594, 1040, 1.69, 161, 8.99, [2, 8, 18, 18, 2]],
  [49, 'In', 'Indium', 114.82, 115, 'postTransition', 5, 13, 5, 13, 430, 2345, 1.78, 156, 5.79, [2, 8, 18, 18, 3]],
  [50, 'Sn', 'Tin', 118.71, 119, 'postTransition', 5, 14, 5, 14, 505, 2875, 1.96, 145, 7.34, [2, 8, 18, 18, 4]],
  [51, 'Sb', 'Antimony', 121.76, 122, 'metalloid', 5, 15, 5, 15, 904, 1860, 2.05, 133, 8.61, [2, 8, 18, 18, 5]],
  [52, 'Te', 'Tellurium', 127.6, 128, 'metalloid', 5, 16, 5, 16, 723, 1261, 2.1, 123, 9.01, [2, 8, 18, 18, 6]],
  [53, 'I', 'Iodine', 126.9, 127, 'halogen', 5, 17, 5, 17, 387, 457, 2.66, 115, 10.45, [2, 8, 18, 18, 7]],
  [54, 'Xe', 'Xenon', 131.29, 131, 'nobleGas', 5, 18, 5, 18, 161, 165, 2.6, 108, 12.13, [2, 8, 18, 18, 8]],
  [55, 'Cs', 'Cesium', 132.91, 133, 'alkaliMetal', 6, 1, 6, 1, 302, 944, 0.79, 298, 3.89, [2, 8, 18, 18, 8, 1]],
  [56, 'Ba', 'Barium', 137.33, 137, 'alkalineEarth', 6, 2, 6, 2, 1000, 2118, 0.89, 253, 5.21, [2, 8, 18, 18, 8, 2]],
  [57, 'La', 'Lanthanum', 138.91, 139, 'lanthanide', 6, null, 9, 4, 1193, 3737, 1.1, 195, 5.58, [2, 8, 18, 18, 9, 2]],
  [58, 'Ce', 'Cerium', 140.12, 140, 'lanthanide', 6, null, 9, 5, 1068, 3716, 1.12, 185, 5.54, [2, 8, 18, 19, 9, 2]],
  [59, 'Pr', 'Praseodymium', 140.91, 141, 'lanthanide', 6, null, 9, 6, 1208, 3793, 1.13, 247, 5.47, [2, 8, 18, 21, 8, 2]],
  [60, 'Nd', 'Neodymium', 144.24, 144, 'lanthanide', 6, null, 9, 7, 1297, 3347, 1.14, 206, 5.53, [2, 8, 18, 22, 8, 2]],
  [61, 'Pm', 'Promethium', 145, 145, 'lanthanide', 6, null, 9, 8, 1315, 3273, 1.13, 205, 5.58, [2, 8, 18, 23, 8, 2]],
  [62, 'Sm', 'Samarium', 150.36, 150, 'lanthanide', 6, null, 9, 9, 1345, 2067, 1.17, 238, 5.64, [2, 8, 18, 24, 8, 2]],
  [63, 'Eu', 'Europium', 151.96, 152, 'lanthanide', 6, null, 9, 10, 1099, 1802, 1.2, 231, 5.67, [2, 8, 18, 25, 8, 2]],
  [64, 'Gd', 'Gadolinium', 157.25, 157, 'lanthanide', 6, null, 9, 11, 1585, 3546, 1.2, 233, 6.15, [2, 8, 18, 25, 9, 2]],
  [65, 'Tb', 'Terbium', 158.93, 159, 'lanthanide', 6, null, 9, 12, 1629, 3503, 1.2, 225, 5.86, [2, 8, 18, 27, 8, 2]],
  [66, 'Dy', 'Dysprosium', 162.5, 163, 'lanthanide', 6, null, 9, 13, 1680, 2840, 1.22, 228, 5.94, [2, 8, 18, 28, 8, 2]],
  [67, 'Ho', 'Holmium', 164.93, 165, 'lanthanide', 6, null, 9, 14, 1734, 2993, 1.23, 226, 6.02, [2, 8, 18, 29, 8, 2]],
  [68, 'Er', 'Erbium', 167.26, 167, 'lanthanide', 6, null, 9, 15, 1802, 3141, 1.24, 226, 6.11, [2, 8, 18, 30, 8, 2]],
  [69, 'Tm', 'Thulium', 168.93, 169, 'lanthanide', 6, null, 9, 16, 1818, 2223, 1.25, 222, 6.18, [2, 8, 18, 31, 8, 2]],
  [70, 'Yb', 'Ytterbium', 173.05, 173, 'lanthanide', 6, null, 9, 17, 1097, 1469, 1.1, 222, 6.25, [2, 8, 18, 32, 8, 2]],
  [71, 'Lu', 'Lutetium', 174.97, 175, 'lanthanide', 6, null, 9, 18, 1925, 3675, 1.27, 217, 5.43, [2, 8, 18, 32, 9, 2]],
  [72, 'Hf', 'Hafnium', 178.49, 178, 'transitionMetal', 6, 4, 6, 4, 2506, 4876, 1.3, 208, 6.83, [2, 8, 18, 32, 10, 2]],
  [73, 'Ta', 'Tantalum', 180.95, 181, 'transitionMetal', 6, 5, 6, 5, 3290, 5731, 1.5, 200, 7.55, [2, 8, 18, 32, 11, 2]],
  [74, 'W', 'Tungsten', 183.84, 184, 'transitionMetal', 6, 6, 6, 6, 3695, 5828, 2.36, 193, 7.86, [2, 8, 18, 32, 12, 2]],
  [75, 'Re', 'Rhenium', 186.21, 186, 'transitionMetal', 6, 7, 6, 7, 3459, 5869, 1.9, 188, 7.83, [2, 8, 18, 32, 13, 2]],
  [76, 'Os', 'Osmium', 190.23, 190, 'transitionMetal', 6, 8, 6, 8, 3306, 5285, 2.2, 185, 8.44, [2, 8, 18, 32, 14, 2]],
  [77, 'Ir', 'Iridium', 192.22, 192, 'transitionMetal', 6, 9, 6, 9, 2719, 4701, 2.2, 180, 8.97, [2, 8, 18, 32, 15, 2]],
  [78, 'Pt', 'Platinum', 195.08, 195, 'transitionMetal', 6, 10, 6, 10, 2041, 4098, 2.28, 177, 8.96, [2, 8, 18, 32, 17, 1]],
  [79, 'Au', 'Gold', 196.97, 197, 'transitionMetal', 6, 11, 6, 11, 1337, 3129, 2.54, 174, 9.23, [2, 8, 18, 32, 18, 1]],
  [80, 'Hg', 'Mercury', 200.59, 201, 'transitionMetal', 6, 12, 6, 12, 234, 630, 2.0, 171, 10.44, [2, 8, 18, 32, 18, 2]],
  [81, 'Tl', 'Thallium', 204.38, 204, 'postTransition', 6, 13, 6, 13, 577, 1746, 1.62, 156, 6.11, [2, 8, 18, 32, 18, 3]],
  [82, 'Pb', 'Lead', 207.2, 207, 'postTransition', 6, 14, 6, 14, 601, 2022, 2.33, 154, 7.42, [2, 8, 18, 32, 18, 4]],
  [83, 'Bi', 'Bismuth', 208.98, 209, 'postTransition', 6, 15, 6, 15, 545, 1837, 2.02, 143, 7.29, [2, 8, 18, 32, 18, 5]],
  [84, 'Po', 'Polonium', 209, 209, 'postTransition', 6, 16, 6, 16, 527, 1235, 2.0, 135, 8.41, [2, 8, 18, 32, 18, 6]],
  [85, 'At', 'Astatine', 210, 210, 'halogen', 6, 17, 6, 17, 575, 610, 2.2, 127, 9.32, [2, 8, 18, 32, 18, 7]],
  [86, 'Rn', 'Radon', 222, 222, 'nobleGas', 6, 18, 6, 18, 202, 211, 2.2, 120, 10.75, [2, 8, 18, 32, 18, 8]],
  [87, 'Fr', 'Francium', 223, 223, 'alkaliMetal', 7, 1, 7, 1, 300, 950, 0.7, 348, 4.07, [2, 8, 18, 32, 18, 8, 1]],
  [88, 'Ra', 'Radium', 226, 226, 'alkalineEarth', 7, 2, 7, 2, 973, 2010, 0.9, 283, 5.28, [2, 8, 18, 32, 18, 8, 2]],
  [89, 'Ac', 'Actinium', 227, 227, 'actinide', 7, null, 10, 4, 1323, 3471, 1.1, 195, 5.17, [2, 8, 18, 32, 18, 9, 2]],
  [90, 'Th', 'Thorium', 232.04, 232, 'actinide', 7, null, 10, 5, 2023, 5061, 1.3, 180, 6.31, [2, 8, 18, 32, 18, 10, 2]],
  [91, 'Pa', 'Protactinium', 231.04, 231, 'actinide', 7, null, 10, 6, 1841, 4300, 1.5, 180, 5.89, [2, 8, 18, 32, 20, 9, 2]],
  [92, 'U', 'Uranium', 238.03, 238, 'actinide', 7, null, 10, 7, 1405, 4404, 1.38, 175, 6.19, [2, 8, 18, 32, 21, 9, 2]],
  [93, 'Np', 'Neptunium', 237, 237, 'actinide', 7, null, 10, 8, 917, 4273, 1.36, 175, 6.27, [2, 8, 18, 32, 22, 9, 2]],
  [94, 'Pu', 'Plutonium', 244, 244, 'actinide', 7, null, 10, 9, 913, 3501, 1.28, 175, 6.03, [2, 8, 18, 32, 24, 8, 2]],
  [95, 'Am', 'Americium', 243, 243, 'actinide', 7, null, 10, 10, 1449, 2880, 1.3, 175, 5.97, [2, 8, 18, 32, 25, 8, 2]],
  [96, 'Cm', 'Curium', 247, 247, 'actinide', 7, null, 10, 11, 1613, 3383, 1.3, 176, 5.99, [2, 8, 18, 32, 25, 9, 2]],
  [97, 'Bk', 'Berkelium', 247, 247, 'actinide', 7, null, 10, 12, 1259, 2900, 1.3, 176, 6.2, [2, 8, 18, 32, 27, 8, 2]],
  [98, 'Cf', 'Californium', 251, 251, 'actinide', 7, null, 10, 13, 1173, 1743, 1.3, 176, 6.28, [2, 8, 18, 32, 28, 8, 2]],
  [99, 'Es', 'Einsteinium', 252, 252, 'actinide', 7, null, 10, 14, 1133, 1269, 1.3, 176, 6.42, [2, 8, 18, 32, 29, 8, 2]],
  [100, 'Fm', 'Fermium', 257, 257, 'actinide', 7, null, 10, 15, 1800, null, 1.3, null, 6.5, [2, 8, 18, 32, 30, 8, 2]],
  [101, 'Md', 'Mendelevium', 258, 258, 'actinide', 7, null, 10, 16, 1100, null, 1.3, null, 6.58, [2, 8, 18, 32, 31, 8, 2]],
  [102, 'No', 'Nobelium', 259, 259, 'actinide', 7, null, 10, 17, 1100, null, 1.3, null, 6.65, [2, 8, 18, 32, 32, 8, 2]],
  [103, 'Lr', 'Lawrencium', 266, 266, 'actinide', 7, null, 10, 18, 1900, null, 1.3, null, 4.9, [2, 8, 18, 32, 32, 8, 3]],
  [104, 'Rf', 'Rutherfordium', 267, 267, 'transitionMetal', 7, 4, 7, 4, null, null, null, null, 6.0, [2, 8, 18, 32, 32, 10, 2]],
  [105, 'Db', 'Dubnium', 268, 268, 'transitionMetal', 7, 5, 7, 5, null, null, null, null, null, [2, 8, 18, 32, 32, 11, 2]],
  [106, 'Sg', 'Seaborgium', 269, 269, 'transitionMetal', 7, 6, 7, 6, null, null, null, null, null, [2, 8, 18, 32, 32, 12, 2]],
  [107, 'Bh', 'Bohrium', 270, 270, 'transitionMetal', 7, 7, 7, 7, null, null, null, null, null, [2, 8, 18, 32, 32, 13, 2]],
  [108, 'Hs', 'Hassium', 277, 277, 'transitionMetal', 7, 8, 7, 8, null, null, null, null, null, [2, 8, 18, 32, 32, 14, 2]],
  [109, 'Mt', 'Meitnerium', 278, 278, 'transitionMetal', 7, 9, 7, 9, null, null, null, null, null, [2, 8, 18, 32, 32, 15, 2]],
  [110, 'Ds', 'Darmstadtium', 281, 281, 'transitionMetal', 7, 10, 7, 10, null, null, null, null, null, [2, 8, 18, 32, 32, 17, 1]],
  [111, 'Rg', 'Roentgenium', 282, 282, 'transitionMetal', 7, 11, 7, 11, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 1]],
  [112, 'Cn', 'Copernicium', 285, 285, 'transitionMetal', 7, 12, 7, 12, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 2]],
  [113, 'Nh', 'Nihonium', 286, 286, 'postTransition', 7, 13, 7, 13, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 3]],
  [114, 'Fl', 'Flerovium', 289, 289, 'postTransition', 7, 14, 7, 14, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 4]],
  [115, 'Mc', 'Moscovium', 290, 290, 'postTransition', 7, 15, 7, 15, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 5]],
  [116, 'Lv', 'Livermorium', 293, 293, 'postTransition', 7, 16, 7, 16, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 6]],
  [117, 'Ts', 'Tennessine', 294, 294, 'halogen', 7, 17, 7, 17, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 7]],
  [118, 'Og', 'Oganesson', 294, 294, 'nobleGas', 7, 18, 7, 18, null, null, null, null, null, [2, 8, 18, 32, 32, 18, 8]],
];

export const ELEMENTS: ElementInfo[] = RAW_ELEMENTS.map((r) => ({
  number: r[0],
  symbol: r[1],
  name: r[2],
  mass: r[3],
  commonMassNumber: r[4],
  category: r[5],
  period: r[6],
  group: r[7],
  gridRow: r[8],
  gridCol: r[9],
  meltK: r[10],
  boilK: r[11],
  electronegativity: r[12],
  atomicRadiusPm: r[13],
  ionizationEv: r[14],
  shells: r[15],
  uses: USES_MAP[r[0]] ?? CAT_FALLBACK_USES[r[5]],
}));

const BY_NUMBER = new Map<number, ElementInfo>(ELEMENTS.map((el) => [el.number, el]));
const BY_SYMBOL = new Map<string, ElementInfo>(
  ELEMENTS.map((el) => [el.symbol.toLowerCase(), el])
);

export const getElementByNumber = (z: number): ElementInfo | undefined =>
  BY_NUMBER.get(z);

export const getElementBySymbol = (symbol: string): ElementInfo | undefined =>
  BY_SYMBOL.get(symbol.toLowerCase());

export const getMatterState = (el: ElementInfo, tempK: number): MatterState => {
  if (el.boilK === null && el.meltK === null) return 'unknown';
  if (el.boilK !== null && tempK >= el.boilK) return 'gas';
  if (el.meltK !== null && tempK >= el.meltK) return 'liquid';
  if (el.meltK === null && el.boilK !== null && tempK < el.boilK) return 'liquid';
  return 'solid';
};

export const formatTemperature = (tempK: number | null, unit: TempUnit): string => {
  if (tempK === null) return '—';
  if (unit === 'K') return `${Math.round(tempK)} K`;
  return `${Math.round(tempK - 273.15)} °C`;
};

const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
const toSuper = (n: number): string =>
  String(n)
    .split('')
    .map((ch) => SUPERSCRIPTS[Number(ch)] ?? ch)
    .join('');

const AUFBAU: Array<[string, number]> = [
  ['1s', 2],
  ['2s', 2],
  ['2p', 6],
  ['3s', 2],
  ['3p', 6],
  ['4s', 2],
  ['3d', 10],
  ['4p', 6],
  ['5s', 2],
  ['4d', 10],
  ['5p', 6],
  ['6s', 2],
  ['4f', 14],
  ['5d', 10],
  ['6p', 6],
  ['7s', 2],
  ['5f', 14],
  ['6d', 10],
  ['7p', 6],
];

export const getElectronConfiguration = (electrons: number): string => {
  if (electrons <= 0) return '—';
  let remaining = electrons;
  const parts: string[] = [];
  for (const [orbital, cap] of AUFBAU) {
    if (remaining <= 0) break;
    const fill = Math.min(cap, remaining);
    parts.push(`${orbital}${toSuper(fill)}`);
    remaining -= fill;
  }
  return parts.join(' ');
};

export const getTrendNormalized = (
  el: ElementInfo,
  mode: 'electronegativity' | 'radius' | 'ionization'
): number | null => {
  if (mode === 'electronegativity') {
    if (el.electronegativity === null) return null;
    return Math.max(0, Math.min(1, (el.electronegativity - 0.7) / (3.98 - 0.7)));
  }
  if (mode === 'radius') {
    if (el.atomicRadiusPm === null) return null;
    return Math.max(0, Math.min(1, (el.atomicRadiusPm - 31) / (298 - 31)));
  }
  if (el.ionizationEv === null) return null;
  return Math.max(0, Math.min(1, (el.ionizationEv - 3.89) / (24.59 - 3.89)));
};

export const filterElements = (
  query: string,
  category: ElementCategory | null
): Set<number> => {
  const q = query.trim().toLowerCase();
  const matches = new Set<number>();

  for (const el of ELEMENTS) {
    if (category && el.category !== category) continue;
    if (q) {
      const hit =
        el.name.toLowerCase().includes(q) ||
        el.symbol.toLowerCase().includes(q) ||
        String(el.number) === q;
      if (!hit) continue;
    }
    matches.add(el.number);
  }
  return matches;
};
