import React, { useRef, useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface ToolPanelProps {
  children: React.ReactNode;
  /** Layout positioning classes for the outer flex slot only (e.g. min-h-[360px] lg:min-h-0, order-1 lg:order-2). Do NOT put bg/border/rounded/padding here. */
  wrapperClassName?: string;
  /** Styles for the inner content wrapper (div.z-10). */
  contentClassName?: string;
  /** Optional reference width for scaling calculation. Defaults to 1200. */
  baseWidth?: number;
  /** Optional reference height for scaling calculation. Defaults to 800. */
  baseHeight?: number;
  /** Whether to align content to the top instead of centering. */
  alignTop?: boolean;
  /** Whether to let the tool change shape (height) to fill the screen perfectly. */
  fluid?: boolean;
  /** Whether to apply responsive transform scaling to children. Set false for full-bleed canvas/sim tools. */
  scalable?: boolean;
  /** Optional padding around the scaling content. Defaults to 20. */
  padding?: number;
}

/**
 * ToolPanel provides the single canonical, theme-driven rounded container for all tools.
 * Its outer surface, radius, and border width are locked so every tool stays consistent across themes.
 */
export const ToolPanel: React.FC<ToolPanelProps> = ({
  children,
  wrapperClassName = "",
  contentClassName = "",
  baseWidth = 1200,
  baseHeight = 800,
  alignTop = false,
  fluid = true,
  scalable = true,
  padding = 20
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [effectiveWidth, setEffectiveWidth] = useState(baseWidth);
  const [dynamicHeight, setDynamicHeight] = useState(baseHeight);

  useEffect(() => {
    if (!scalable) return;

    const updateScale = () => {
      if (!containerRef.current) return;

      const container = containerRef.current;
      const { width, height } = container.getBoundingClientRect();

      // Calculate scale to fit within the container with minimal padding
      const availableWidth = Math.max(100, width - padding);
      const availableHeight = Math.max(100, height - padding);

      if (fluid) {
        if (window.innerWidth < 1024) {
          // On phones/tablets (< 1024px), avoid upscaling narrow mobile baseWidths
          // past 1:1 so Tailwind sm:/md: layouts get crisp native tablet width.
          if (availableWidth > baseWidth) {
            setEffectiveWidth(availableWidth);
            setScale(1);
            setDynamicHeight(availableHeight);
          } else {
            const newScale = Math.max(0.1, Math.min(availableWidth / baseWidth, 2));
            setEffectiveWidth(baseWidth);
            setScale(newScale);
            setDynamicHeight(availableHeight / newScale);
          }
        } else {
          // On desktop (>= 1024px), fit within both baseWidth and baseHeight so fluid tools
          // fill the entire card edge-to-edge without compressing below baseHeight.
          const scaleX = availableWidth / baseWidth;
          const scaleY = availableHeight / baseHeight;
          const newScale = Math.max(0.1, Math.min(scaleX, scaleY, 2));
          setEffectiveWidth(availableWidth / newScale);
          setScale(newScale);
          setDynamicHeight(availableHeight / newScale);
        }
      } else {
        const scaleX = availableWidth / baseWidth;
        const scaleY = availableHeight / baseHeight;
        const newScale = Math.min(scaleX, scaleY);
        setEffectiveWidth(baseWidth);
        setScale(Math.max(0.1, Math.min(newScale, 2)));
        setDynamicHeight(baseHeight);
      }
    };

    const resizeObserver = new ResizeObserver(updateScale);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    window.addEventListener('resize', updateScale);
    updateScale();

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, [baseWidth, baseHeight, fluid, padding, scalable]);

  return (
    <div
      className={`flex-1 flex flex-col justify-center items-center h-full min-w-0 min-h-0 relative overflow-hidden ${wrapperClassName}`}
    >
      <motion.div
        ref={containerRef}
        data-tool-panel=""
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ layout: { duration: 0.5, type: "spring", bounce: 0.2 } }}
        className={`glass-card rounded-main border-card border-white text-text relative w-full h-full flex flex-col items-center ${alignTop ? 'justify-start' : 'justify-center'} overflow-hidden`}
      >
        {scalable ? (
          <div
            style={{
              width: effectiveWidth,
              height: dynamicHeight,
              transform: `scale(${scale})`,
              transformOrigin: alignTop ? 'top center' : 'center center',
              position: 'absolute',
              left: '50%',
              marginLeft: -(effectiveWidth / 2),
              top: alignTop ? (padding / 2) : '50%',
              marginTop: alignTop ? '0' : -(dynamicHeight / 2)
            }}
            className={`z-10 flex flex-col ${alignTop ? 'items-stretch justify-start' : 'items-center justify-center'} ${contentClassName}`}
          >
            {children}
          </div>
        ) : (
          <div className={`z-10 flex-1 w-full h-full min-h-0 flex flex-col ${contentClassName}`}>
            {children}
          </div>
        )}
      </motion.div>
    </div>
  );
};

