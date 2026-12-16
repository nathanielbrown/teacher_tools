---
name: physics-canvas-tool
description: >-
  Conventions and reusable helpers for interactive 2D canvas, Matter.js physics, SVG drag,
  and Web Audio / microphone tools in ClassRex (teacher_tools).
---

# Canvas, Physics & Audio Tool Patterns

## 1. Animation & Canvas Sizing
Always import from `@hooks`:
- **`useAnimationFrame(callback, isActive)`**: Runs `requestAnimationFrame` with a stable callback ref so React re-renders never tear down the loop. Keep fast-changing physics values (positions, velocities, particles) in `useRef` and sync to React state only when UI readouts change.
- **`useCanvasResize(canvasRef, containerRef, onResize?)`**: Keeps backing canvas dimensions synced with its container via `ResizeObserver`.
- **`getCanvasPoint(e.clientX, e.clientY, canvas, logicalW?, logicalH?)`**: Converts client coordinates accurately into logical canvas space even under CSS scaling (`ToolPanel`).

## 2. Touch & Desktop Input (Pointer Events)
- Use Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`) instead of separate `mouse*` + `touch*` handlers so iPads and phones work identically to desktops.
- Add Tailwind `touch-none` to interactive `<canvas>` and draggable `<svg>` elements to prevent accidental page scrolling while dragging.
- For SVG coordinate transforms, use `getSvgPoint(svg, e.clientX, e.clientY)` from `@utils`.

## 3. Functional Data Structures & Pure Logic Separation
- Model particles, blocks, or agents as plain TypeScript interfaces plus pure update/draw functions (`createParticle`, `updateParticle`, `drawParticle`) rather than ES6 classes (ESLint enforces `no-restricted-syntax` on `ClassDeclaration`).
- When a canvas/physics tool grows past ~450 lines, extract pure simulation/physics helpers into a sibling `<ToolName>/physics.ts` or `<ToolName>/simulation.ts` (see `PoolGame/physics.ts` and `EcosystemSimulation/simulation.ts`).

## 4. No Shadows on Canvas
Never set `ctx.shadowBlur` or `ctx.shadowColor`, and avoid CSS `drop-shadow-*` or `shadow-*` classes.

## 5. Audio, Media & Blob Cleanup
- Prefer `audioEngine` from `@utils` for sound effects (implemented in `src/utils/audio/`).
- If a tool opens a `MediaStream` (`getUserMedia`) or custom `AudioContext`, always release tracks and close the context in an unmount `useEffect` cleanup (and guard async setup with an `isMounted` flag).
- Never persist ephemeral `blob:` URLs in `useLocalStorage`; revoke created object URLs with `URL.revokeObjectURL` on removal and unmount.
- Use `<PlayPauseHeaderButton>` and `<RangeSlider>` from `@shared` for consistent simulation controls.
- Note that `src/tests/setup.ts` mocks `ResizeObserver`, `AudioContext`, `Matter`, `canvas-confetti`, and `matchMedia` so canvas/physics tools run cleanly in `ToolsSmokeTest.test.tsx`.
