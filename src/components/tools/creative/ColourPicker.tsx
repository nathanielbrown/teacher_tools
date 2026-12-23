import { useState, useEffect, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile } from '@hooks';
import { audioEngine, shuffle } from '@utils';
import { FormattedMessage } from 'react-intl';
import { ToolPanel, HelpSteps } from '@shared';

// 1. Constants
const HTML_COLORS = [
  { name: "AliceBlue", hex: "#F0F8FF" }, { name: "AntiqueWhite", hex: "#FAEBD7" }, { name: "Aqua", hex: "#00FFFF" },
  { name: "Aquamarine", hex: "#7FFFD4" }, { name: "Azure", hex: "#F0FFFF" }, { name: "Beige", hex: "#F5F5DC" },
  { name: "Bisque", hex: "#FFE4C4" }, { name: "Black", hex: "#000000" }, { name: "BlanchedAlmond", hex: "#FFEBCD" },
  { name: "Blue", hex: "#0000FF" }, { name: "BlueViolet", hex: "#8A2BE2" }, { name: "Brown", hex: "#A52A2A" },
  { name: "BurlyWood", hex: "#DEB887" }, { name: "CadetBlue", hex: "#5F9EA0" }, { name: "Chartreuse", hex: "#7FFF00" },
  { name: "Chocolate", hex: "#D2691E" }, { name: "Coral", hex: "#FF7F50" }, { name: "CornflowerBlue", hex: "#6495ED" },
  { name: "Cornsilk", hex: "#FFF8DC" }, { name: "Crimson", hex: "#DC143C" }, { name: "Cyan", hex: "#00FFFF" },
  { name: "DarkBlue", hex: "#00008B" }, { name: "DarkCyan", hex: "#008B8B" }, { name: "DarkGoldenRod", hex: "#B8860B" },
  { name: "DarkGray", hex: "#A9A9A9" }, { name: "DarkGreen", hex: "#006400" }, { name: "DarkKhaki", hex: "#BDB76B" },
  { name: "DarkMagenta", hex: "#8B008B" }, { name: "DarkOliveGreen", hex: "#556B2F" }, { name: "DarkOrange", hex: "#FF8C00" },
  { name: "DarkOrchid", hex: "#9932CC" }, { name: "DarkRed", hex: "#8B0000" }, { name: "DarkSalmon", hex: "#E9967A" },
  { name: "DarkSeaGreen", hex: "#8FBC8F" }, { name: "DarkSlateBlue", hex: "#483D8B" }, { name: "DarkSlateGray", hex: "#2F4F4F" },
  { name: "DarkTurquoise", hex: "#00CED1" }, { name: "DarkViolet", hex: "#9400D3" }, { name: "DeepPink", hex: "#FF1493" },
  { name: "DeepSkyBlue", hex: "#00BFFF" }, { name: "DimGray", hex: "#696969" }, { name: "DodgerBlue", hex: "#1E90FF" },
  { name: "FireBrick", hex: "#B22222" }, { name: "FloralWhite", hex: "#FFFAF0" }, { name: "ForestGreen", hex: "#228B22" },
  { name: "Fuchsia", hex: "#FF00FF" }, { name: "Gainsboro", hex: "#DCDCDC" }, { name: "GhostWhite", hex: "#F8F8FF" },
  { name: "Gold", hex: "#FFD700" }, { name: "GoldenRod", hex: "#DAA520" }, { name: "Gray", hex: "#808080" },
  { name: "Green", hex: "#008000" }, { name: "GreenYellow", hex: "#ADFF2F" }, { name: "HoneyDew", hex: "#F0FFF0" },
  { name: "HotPink", hex: "#FF69B4" }, { name: "IndianRed", hex: "#CD5C5C" }, { name: "Indigo", hex: "#4B0082" },
  { name: "Ivory", hex: "#FFFFF0" }, { name: "Khaki", hex: "#F0E68C" }, { name: "Lavender", hex: "#E6E6FA" },
  { name: "LavenderBlush", hex: "#FFF0F5" }, { name: "LawnGreen", hex: "#7CFC00" }, { name: "LemonChiffon", hex: "#FFFACD" },
  { name: "LightBlue", hex: "#ADD8E6" }, { name: "LightCoral", hex: "#F08080" }, { name: "LightCyan", hex: "#E0FFFF" },
  { name: "LightGoldenRodYellow", hex: "#FAFAD2" }, { name: "LightGray", hex: "#D3D3D3" }, { name: "LightGreen", hex: "#90EE90" },
  { name: "LightPink", hex: "#FFB6C1" }, { name: "LightSalmon", hex: "#FFA07A" }, { name: "LightSeaGreen", hex: "#20B2AA" },
  { name: "LightSkyBlue", hex: "#87CEFA" }, { name: "LightSlateGray", hex: "#778899" }, { name: "LightSteelBlue", hex: "#B0C4DE" },
  { name: "LightYellow", hex: "#FFFFE0" }, { name: "Lime", hex: "#00FF00" }, { name: "LimeGreen", hex: "#32CD32" },
  { name: "Linen", hex: "#FAF0E6" }, { name: "Magenta", hex: "#FF00FF" }, { name: "Maroon", hex: "#800000" },
  { name: "MediumAquaMarine", hex: "#66CDAA" }, { name: "MediumBlue", hex: "#0000CD" }, { name: "MediumOrchid", hex: "#BA55D3" },
  { name: "MediumPurple", hex: "#9370DB" }, { name: "MediumSeaGreen", hex: "#3CB371" }, { name: "MediumSlateBlue", hex: "#7B68EE" },
  { name: "MediumSpringGreen", hex: "#00FA9A" }, { name: "MediumTurquoise", hex: "#48D1CC" }, { name: "MediumVioletRed", hex: "#C71585" },
  { name: "MidnightBlue", hex: "#191970" }, { name: "MintCream", hex: "#F5FFFA" }, { name: "MistyRose", hex: "#FFE4E1" },
  { name: "Moccasin", hex: "#FFE4B5" }, { name: "NavajoWhite", hex: "#FFDEAD" }, { name: "Navy", hex: "#000080" },
  { name: "OldLace", hex: "#FDF5E6" }, { name: "Olive", hex: "#808000" }, { name: "OliveDrab", hex: "#6B8E23" },
  { name: "Orange", hex: "#FFA500" }, { name: "OrangeRed", hex: "#FF4500" }, { name: "Orchid", hex: "#DA70D6" },
  { name: "PaleGoldenRod", hex: "#EEE8AA" }, { name: "PaleGreen", hex: "#98FB98" }, { name: "PaleTurquoise", hex: "#AFEEEE" },
  { name: "PaleVioletRed", hex: "#DB7093" }, { name: "PapayaWhip", hex: "#FFEFD5" }, { name: "PeachPuff", hex: "#FFDAB9" },
  { name: "Peru", hex: "#CD853F" }, { name: "Pink", hex: "#FFC0CB" }, { name: "Plum", hex: "#DDA0DD" },
  { name: "PowderBlue", hex: "#B0E0E6" }, { name: "Purple", hex: "#800080" }, { name: "RebeccaPurple", hex: "#663399" },
  { name: "Red", hex: "#FF0000" }, { name: "RosyBrown", hex: "#BC8F8F" }, { name: "RoyalBlue", hex: "#4169E1" },
  { name: "SaddleBrown", hex: "#8B4513" }, { name: "Salmon", hex: "#FA8072" }, { name: "SandyBrown", hex: "#F4A460" },
  { name: "SeaGreen", hex: "#2E8B57" }, { name: "SeaShell", hex: "#FFF5EE" }, { name: "Sienna", hex: "#A0522D" },
  { name: "Silver", hex: "#C0C0C0" }, { name: "SkyBlue", hex: "#87CEEB" }, { name: "SlateBlue", hex: "#6A5ACD" },
  { name: "SlateGray", hex: "#708090" }, { name: "Snow", hex: "#FFFAFA" }, { name: "SpringGreen", hex: "#00FF7F" },
  { name: "SteelBlue", hex: "#4682B4" }, { name: "Tan", hex: "#D2B48C" }, { name: "Teal", hex: "#008080" },
  { name: "Thistle", hex: "#D8BFD8" }, { name: "Tomato", hex: "#FF6347" }, { name: "Turquoise", hex: "#40E0D0" },
  { name: "Violet", hex: "#EE82EE" }, { name: "Wheat", hex: "#F5DEB3" }, { name: "White", hex: "#FFFFFF" },
  { name: "WhiteSmoke", hex: "#F5F5F5" }, { name: "Yellow", hex: "#FFFF00" }, { name: "YellowGreen", hex: "#9ACD32" }
];

const getRandomPalette = (count: number) => shuffle(HTML_COLORS).slice(0, count);

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
};

const getContrastColor = (hex: string) => {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#1e293b';
  const brightness = (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
  return brightness > 128 ? '#1e293b' : '#ffffff';
};

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps
    titleId="colourpicker.help.title"
    steps={[1, 2, 3, 4].map((step) => ({
      id: `colourpicker.help.step${step}`,
      badgeClassName: 'bg-indigo-50 text-indigo-600',
    }))}
  />
);

export const ColourPicker = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [colors, setColors] = useState(() => getRandomPalette(50));
  const [selectedColor, setSelectedColor] = useState(colors[0]);
  const [isPicking, setIsPicking] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [copiedType, setCopiedType] = useState<'hex' | 'rgb' | 'name' | null>(null);
  const animationRef = useRef<number | null>(null);

  useToolHeader({ help: HELP_INFO });

  useEffect(() => {
    return () => {
      if (animationRef.current) window.clearTimeout(animationRef.current);
    };
  }, []);

  const selectColor = useCallback((color: typeof HTML_COLORS[0]) => {
    setSelectedColor(color);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const startPicking = useCallback(() => {
    if (isPicking) return;
    setIsPicking(true);

    // Regenerate palette first
    const newPalette = getRandomPalette(50);
    setColors(newPalette);

    let iterations = 0;
    const maxIterations = 20 + Math.floor(Math.random() * 10);
    const interval = 100;

    const animate = () => {
      const nextIdx = Math.floor(Math.random() * newPalette.length);
      setHighlightedIndex(nextIdx);
      audioEngine.playTick(settings.soundTheme);

      iterations++;

      if (iterations < maxIterations) {
        animationRef.current = window.setTimeout(animate, interval);
      } else {
        const finalIdx = Math.floor(Math.random() * newPalette.length);
        setHighlightedIndex(finalIdx);
        setSelectedColor(newPalette[finalIdx]);
        setIsPicking(false);
        setHighlightedIndex(null);
        audioEngine.playSuccess(settings.soundTheme);
      }
    };

    animate();
  }, [isPicking, settings.soundTheme]);

  const copyToClipboard = async (text: string, type: 'hex' | 'rgb' | 'name') => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard may be unavailable on insecure origins or restricted browsers
    }
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
    audioEngine.playTick(settings.soundTheme);
  };

  const rgb = hexToRgb(selectedColor.hex);
  const contrastColor = getContrastColor(selectedColor.hex);

  const colorCards: Array<{
    type: 'name' | 'hex' | 'rgb';
    label: string;
    displayValue: string;
    copyValue: string;
    valueClassName: string;
  }> = [
    {
      type: 'name',
      label: 'NAME',
      displayValue: selectedColor.name,
      copyValue: selectedColor.name,
      valueClassName: 'truncate',
    },
    {
      type: 'hex',
      label: 'HEX',
      displayValue: selectedColor.hex,
      copyValue: selectedColor.hex,
      valueClassName: 'tabular-nums',
    },
    {
      type: 'rgb',
      label: 'RGB',
      displayValue: rgb ? `${rgb.r}, ${rgb.g}, ${rgb.b}` : '---',
      copyValue: rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : '',
      valueClassName: 'tabular-nums',
    },
  ];

  return (
    <ToolPanel scalable={false} contentClassName="italic">
      <div
        data-testid="colourpicker-stage"
        className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-center relative overflow-hidden lg:overflow-y-auto p-2 sm:p-5 lg:p-10"
      >
        <div className="tool-grid-bg opacity-30 pointer-events-none" />

        <div className="w-full max-w-5xl flex flex-col items-center justify-between lg:justify-center gap-2.5 sm:gap-5 lg:gap-8 relative z-10 h-full lg:h-auto lg:my-auto">
          {/* Top: Grid of Colors */}
          <div className="w-full bg-surface/70 backdrop-blur-md p-2 sm:p-4 lg:p-8 rounded-2xl lg:rounded-card border-2 md:border-4 border-border">
            <div
              data-testid="colourpicker-grid"
              className="grid grid-cols-10 gap-1 sm:gap-2 lg:gap-3 w-full"
            >
              {colors.map((color, index) => (
                <motion.button
                  key={`${color.name}-${index}`}
                  type="button"
                  whileHover={isMobile ? undefined : { scale: 1.2, zIndex: 10 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => selectColor(color)}
                  aria-label={`${color.name} (${color.hex})`}
                  className={`aspect-square w-full rounded-md sm:rounded-lg lg:rounded-xl border sm:border-2 lg:border-4 transition-all touch-manipulation ${
                    selectedColor.hex === color.hex
                      ? 'border-primary scale-105 sm:scale-110 z-20'
                      : highlightedIndex === index
                        ? 'border-primary/60 scale-105 sm:scale-110 z-20 animate-pulse'
                        : 'border-white'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
          </div>

          {/* Bottom: Controls and Values */}
          <div
            data-testid="colourpicker-controls"
            className="w-full grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-6 items-stretch shrink-0"
          >
            {/* Pick Random Button */}
            <button
              type="button"
              onClick={startPicking}
              disabled={isPicking}
              className="col-span-2 lg:col-span-1 group relative flex flex-row lg:flex-col items-center justify-center gap-2.5 lg:gap-2 min-h-[44px] py-2.5 sm:py-3.5 lg:py-8 bg-primary text-white rounded-2xl lg:rounded-card font-black hover:opacity-95 transition-all active:scale-95 disabled:opacity-50 border-2 sm:border-4 lg:border-8 border-white italic overflow-hidden touch-manipulation"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent pointer-events-none" />
              <RefreshCw
                size={isMobile ? 18 : 32}
                className={isPicking ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}
              />
              <span className="text-sm sm:text-base lg:text-xl uppercase tracking-widest">
                <FormattedMessage id={isPicking ? "colourpicker.generating" : "colourpicker.generate"} />
              </span>
            </button>

            {colorCards.map((card) => (
              <button
                type="button"
                key={card.type}
                data-testid={`colourpicker-card-${card.type}`}
                onClick={() => copyToClipboard(card.copyValue, card.type)}
                aria-label={`Copy ${card.label}: ${card.displayValue}`}
                className={`${
                  card.type === 'name' ? 'col-span-2 lg:col-span-1' : 'col-span-1'
                } text-left rounded-2xl lg:rounded-card px-3 py-2.5 sm:p-4 lg:p-8 border-2 sm:border-4 lg:border-8 border-white flex flex-col items-stretch justify-center gap-1 lg:gap-2 transition-colors duration-500 relative overflow-hidden active:scale-[0.98] touch-manipulation`}
                style={{ backgroundColor: selectedColor.hex }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent pointer-events-none" />
                <div className="flex items-center justify-between w-full relative z-10">
                  <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.25em] sm:tracking-[0.3em]" style={{ color: contrastColor, opacity: 0.75 }}>
                    {card.label}
                  </span>
                  <span
                    className="p-1 lg:p-1.5 bg-white/20 rounded-lg inline-flex shrink-0"
                    style={{ color: contrastColor }}
                  >
                    {copiedType === card.type ? (
                      <Check size={isMobile ? 12 : 14} className="text-emerald-400" />
                    ) : (
                      <Copy size={isMobile ? 12 : 14} />
                    )}
                  </span>
                </div>
                <span
                  className={`relative z-10 font-black ${card.valueClassName} w-full lg:text-center ${
                    card.type === 'name'
                      ? 'text-base sm:text-xl lg:text-2xl'
                      : 'text-sm sm:text-lg lg:text-2xl truncate'
                  }`}
                  style={{ color: contrastColor }}
                >
                  {card.displayValue}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ToolPanel>
  );
};

