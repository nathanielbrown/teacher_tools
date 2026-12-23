---
name: add-new-tool
description: >-
  Step-by-step runbook and template for adding a new interactive classroom tool to ClassRex (teacher_tools),
  covering folder placement, shared hooks/components, tool registry entry, i18n keys, and smoke test compliance.
---

# Adding a New Tool to ClassRex

## 1. Pick the Right Category Folder
Place the component in `src/components/tools/<category>/<ToolName>.tsx`:
- `timers/` — Clocks, timers, schedules, calendars
- `classroom/` — Roster, groups, rewards, behaviour, sound level, tournaments
- `math/` — Arithmetic, fractions, number lines, place value, equations
- `literacy/` — Word lists, spelling, phonics, crosswords, tracing, story starters
- `games/` — Dice, coins, spinners, memory, guessing, reaction, arcade
- `science/` — Physics & chemistry simulations
- `creative/` — Colours, music, QR codes, timelines

If the tool grows past ~450 lines or has pure physics/data/subcomponents, create a sibling folder `<category>/<ToolName>/` for `types.ts`, helpers, and subcomponents while keeping `<category>/<ToolName>.tsx` as the main export.

## 2. Minimal Tool Template
Always import shared modules via path aliases (`@shared`, `@hooks`, `@utils`, `@contexts/*`, `@data/*`) and use semantic theme tokens (`bg-surface`, `bg-surface-muted`, `bg-background`, `text-text`, `border-border`) so dark mode works automatically.

```tsx
import React, { useCallback, useMemo } from 'react';
import { FormattedMessage } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';

const HELP_CONTENT = (
  <HelpSteps
    titleId="mytool.help.title"
    titleDefault="How to Use"
    steps={[
      { id: 'mytool.help.step1', defaultMessage: 'Click <b>Start</b> to begin.' },
      { id: 'mytool.help.step2', defaultMessage: 'Open <b>Settings</b> to change options.' },
    ]}
  />
);

export const MyTool: React.FC = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const [value, setValue] = useLocalStorage('my_tool_value', 1);

  const handleReset = useCallback(() => {
    setValue(1);
    audioEngine.playTick(settings.soundTheme);
  }, [setValue, settings.soundTheme]);

  const headerActions = useMemo(() => null, []);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        {/* Settings controls */}
      </SettingsPanel>
      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-3 p-3 sm:p-4">
          <FormattedMessage id="mytool.heading" defaultMessage="Ready!" />
          <span className="font-bold">{value}</span>
        </div>
      </ToolPanel>
    </div>
  );
};
```

## 3. Register the Tool
Add the tool entry to the matching file in `src/data/tools/`:
- `teacherTools.tsx` (`mainSection: 'Teacher Tools'`)
- `classroomGames.tsx` (`mainSection: 'Classroom Games'`)
- `studentTools.tsx` (`mainSection: 'Student Tools'`)

Include `id`, `name`, `icon`, `emoji`, `mainSection`, `section`, `color`, `yearRange`, `description`, and `component`. Do NOT duplicate `infoContent` JSX in the registry — educational info is loaded from `tool.<id>.info` in `src/i18n/*.json`.

## 4. Add Translation Keys (All 6 Locales)
Use `npm run i18n -- set-all` (see `.agents/skills/i18n-updates/SKILL.md`) to add translations across all 6 locales (`en`, `fr`, `ja`, `th`, `vi`, `zh`) for:
- `tool.<id>.name`
- `tool.<id>.description`
- `tool.<id>.info` (educational use of the tool — required by `ToolsSmokeTest.test.tsx`)
- Any `<id>.help.*` or UI keys used in the component.

## 5. Checklist Before Finishing
- Uses `@shared`, `@hooks`, `@utils`, `@contexts/*`, `@data/*` path aliases.
- Uses `useLocalStorage` (ESLint bans raw `localStorage`), `useToolHeader`, and `HelpSteps`.
- Uses semantic theme tokens (`bg-surface`, `bg-surface-muted`, `bg-background`, `text-text`, `border-border`).
- No `shadow-*`, `drop-shadow-*`, `boxShadow`, or external URLs.
- No ES6 `class` declarations, no explicit `any`, and no unused imports (all enforced by ESLint).
- `SettingsPanel` is rendered directly as a flex sibling to `ToolPanel` (never wrapped in an extra `AnimatePresence`/`motion.div`).
- Pass `alignTop fluid baseWidth={isMobile ? 540 : 1200} padding={16}` to `<ToolPanel>` (or `scalable={false}` for full-bleed canvas/simulation tools) and wrap children in a single `flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto` div. `<ToolPanel>`'s outer shell (`glass-card rounded-main border-card border-white text-text`) is locked — do NOT pass visual overrides or `className` (use `wrapperClassName` only for outer flex positioning like `min-h-[360px] lg:min-h-0`, `contentClassName` for inner layout classes, and `<ToolCard>` / `rounded-card` / `border-card` for inner cards).
- Run `npm run check` (`ToolsSmokeTest.test.tsx` automatically renders, checks `tool.<id>.info` + help, asserts `[data-tool-panel]`, and triggers reset on every non-hidden tool) and `npm run i18n -- missing` (must report 0 missing across all locales).
