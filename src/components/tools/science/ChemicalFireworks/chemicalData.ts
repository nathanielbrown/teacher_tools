export interface ChemicalSpec {
  id: string;
  element: string;
  name: string;
  formula: string;
  flameLabel: string;
  color: string;
  secondary: string;
  wavelengths: number[];
  description: string;
}

export const CHEMICALS: readonly ChemicalSpec[] = [
  {
    id: 'NaNO3',
    element: 'Na',
    name: 'Sodium Nitrate',
    formula: 'NaNO₃',
    flameLabel: 'Bright Yellow',
    color: '#FACC15',
    secondary: '#FEF08A',
    wavelengths: [589, 590],
    description: 'Produces an intense yellow flame.',
  },
  {
    id: 'NaCl',
    element: 'Na',
    name: 'Sodium Chloride',
    formula: 'NaCl',
    flameLabel: 'Golden Yellow',
    color: '#FDE047',
    secondary: '#FEF9C3',
    wavelengths: [589],
    description: 'The classic bright yellow flame test.',
  },
  {
    id: 'LiNO3',
    element: 'Li',
    name: 'Lithium Nitrate',
    formula: 'LiNO₃',
    flameLabel: 'Crimson Red',
    color: '#FB2C36',
    secondary: '#FDA4AF',
    wavelengths: [671, 610],
    description: 'Produces a vibrant carmine red flame.',
  },
  {
    id: 'SrNO32',
    element: 'Sr',
    name: 'Strontium Nitrate',
    formula: 'Sr(NO₃)₂',
    flameLabel: 'Deep Red',
    color: '#EF4444',
    secondary: '#FCA5A5',
    wavelengths: [650, 461, 407],
    description: 'Creates a brilliant crimson red light.',
  },
  {
    id: 'SrCl2',
    element: 'Sr',
    name: 'Strontium Chloride',
    formula: 'SrCl₂',
    flameLabel: 'Firework Red',
    color: '#DC2626',
    secondary: '#F87171',
    wavelengths: [650, 606, 461],
    description: 'Famous for deep red pyrotechnics.',
  },
  {
    id: 'KNO3',
    element: 'K',
    name: 'Potassium Nitrate',
    formula: 'KNO₃',
    flameLabel: 'Lilac Violet',
    color: '#C084FC',
    secondary: '#F3E8FF',
    wavelengths: [404, 766],
    description: 'Produces a delicate lilac-violet flame.',
  },
  {
    id: 'CaNO32',
    element: 'Ca',
    name: 'Calcium Nitrate',
    formula: 'Ca(NO₃)₂',
    flameLabel: 'Brick Orange',
    color: '#FB923C',
    secondary: '#FED7AA',
    wavelengths: [622, 553, 423],
    description: 'Creates a distinct orange-red glow.',
  },
  {
    id: 'CuCl2',
    element: 'Cu',
    name: 'Copper Chloride',
    formula: 'CuCl₂',
    flameLabel: 'Blue-Green',
    color: '#38BDF8',
    secondary: '#BAE6FD',
    wavelengths: [510, 521, 470],
    description: 'Produces bright blue-green sparks.',
  },
  {
    id: 'CuSO4',
    element: 'Cu',
    name: 'Copper Sulfate',
    formula: 'CuSO₄',
    flameLabel: 'Emerald Teal',
    color: '#2DD4BF',
    secondary: '#99F6E4',
    wavelengths: [510, 522, 578],
    description: 'Creates a vivid green-blue flame.',
  },
  {
    id: 'BaNO32',
    element: 'Ba',
    name: 'Barium Nitrate',
    formula: 'Ba(NO₃)₂',
    flameLabel: 'Apple Green',
    color: '#4ADE80',
    secondary: '#BBF7D0',
    wavelengths: [553, 524, 493, 455],
    description: 'Produces a vibrant apple-green color.',
  },
];

/** Maps a visible wavelength in nanometers (380–780 nm) to a CSS RGB color string. */
export const wavelengthToRgb = (wavelengthNm: number): string => {
  const wl = Math.max(380, Math.min(780, wavelengthNm));
  let r = 0;
  let g = 0;
  let b = 0;

  if (wl < 440) {
    r = -(wl - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (wl < 490) {
    r = 0;
    g = (wl - 440) / (490 - 440);
    b = 1;
  } else if (wl < 510) {
    r = 0;
    g = 1;
    b = -(wl - 510) / (510 - 490);
  } else if (wl < 580) {
    r = (wl - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (wl < 645) {
    r = 1;
    g = -(wl - 645) / (645 - 580);
    b = 0;
  } else {
    r = 1;
    g = 0;
    b = 0;
  }

  let factor = 1;
  if (wl < 420) {
    factor = 0.35 + (0.65 * (wl - 380)) / (420 - 380);
  } else if (wl > 700) {
    factor = 0.35 + (0.65 * (780 - wl)) / (780 - 700);
  }

  const gamma = 0.8;
  const toByte = (c: number) =>
    c <= 0 ? 0 : Math.round(255 * Math.pow(c * factor, gamma));

  return `rgb(${toByte(r)}, ${toByte(g)}, ${toByte(b)})`;
};
