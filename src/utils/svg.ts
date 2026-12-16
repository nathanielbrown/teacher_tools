/**
 * Converts client pointer coordinates into an SVG element's local coordinate system.
 */
export const getSvgPoint = (
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { x: number; y: number } | null => {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const transformed = pt.matrixTransform(ctm.inverse());
  return { x: transformed.x, y: transformed.y };
};
