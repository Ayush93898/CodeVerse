---
name: "CodeVerse Spatial Explorer"
description: "A dark-mode spatial engineering design system combining deep obsidian surfaces, electric violet and cyan telemetry accents, and precision typographic hierarchy for 3D codebase exploration."
---

## Overview

CodeVerse is an immersive 3D AI-powered GitHub codebase explorer built for individual developers, engineering teams onboarding new hires, and open-source contributors. The visual identity merges futuristic 3D spatial data visualization with the crisp, high-density precision of modern developer tooling (Linear, Raycast, Vercel).

- **Brand Personality:** Engineered, spatial, luminous, and calm.
- **Design Style:** Spatial dark-mode engineering interface — deep obsidian-navy canvas layers (`#080A12` → `#0D111B` → `#131927`), hairline 1px borders (`#242B3B`), restrained violet (`#8B5CF6`) and cyan (`#4CD7F6`) telemetry accents, and subtle ambient radial depth.
- **Do's and Don'ts:**
  - **Do** reserve Electric Violet and Electric Cyan for interactive highlights, active 3D nodes, dependency edges, and primary CTAs.
  - **Do** use `JetBrains Mono` with `tabular-nums` for all file paths, branch names, line counts, and metrics.
  - **Don't** use excessive neon, rainbow gradients, oversized rounded cards, heavy glassmorphism, or emoji-based UI icons.
  - **Don't** let panels overpower the 3D Code Universe canvas; keep explorer sidebars and inspector drawers compact and collapsible.

## Colors

CodeVerse uses a single dark-mode spatial palette. Deep obsidian-navy surfaces step outward to establish hierarchy without pure `#000000` halation. Electric Violet (`#8B5CF6`) anchors primary actions and module clusters, while Electric Cyan (`#4CD7F6`) illuminates frontend components, active connections, and telemetry highlights.

- **Surfaces:** `surface` (`#080A12`) for the 3D universe void and page ground, `surface-secondary` (`#0D111B`) for sidebars and top bars, and `surface-container` (`#131927`) for elevated cards, tooltips, and inspector panels.
- **Accents:** `primary` (`#8B5CF6`) and `secondary` (`#4CD7F6`) for interactive focus, selected nodes, and execution flow paths.
- **Node Classification:** Dedicated semantic node colors (`node-module`, `node-component`, `node-backend`, `node-database`, `node-route`, `node-utility`) maintain consistent 3D graph legibility across the explorer, tree, and legend.

```yaml
colors:
  surface: "#080A12"
  surface-secondary: "#0D111B"
  surface-container: "#131927"
  surface-container-high: "#191B24"
  outline: "#242B3B"
  outline-variant: "#2E3039"
  on-surface: "#F4F4FC"
  on-surface-secondary: "#9299AC"
  muted-text: "#636B80"
  primary: "#8B5CF6"
  on-primary: "#17003C"
  primary-hover: "#6D3BD7"
  on-primary-hover: "#FFFFFF"
  primary-container: "#23005C"
  on-primary-container: "#E9DDFF"
  secondary: "#4CD7F6"
  on-secondary: "#001F26"
  secondary-container: "#003640"
  on-secondary-container: "#D8F6FF"
  success: "#36D399"
  on-success: "#002114"
  success-container: "#003825"
  on-success-container: "#BEFFDC"
  warning: "#FBBF24"
  on-warning: "#261A00"
  warning-container: "#402D00"
  on-warning-container: "#FFEFD4"
  error: "#EF4444"
  on-error: "#410004"
  error-container: "#68000A"
  on-error-container: "#FFDAD7"
  node-module: "#8B5CF6"
  node-component: "#4CD7F6"
  node-backend: "#3B82F6"
  node-database: "#36D399"
  node-route: "#FBBF24"
  node-utility: "#9299AC"
```

## Typography

A three-font engineering stack balances editorial confidence with technical clarity:
- **Space Grotesk** (`headline`, `display`, `title`) for hero statements, section headers, and prominent UI labels.
- **Inter** (`body`, `label`) for interface copy, descriptions, and navigation controls.
- **JetBrains Mono** (`mono`) for file paths, exported symbols, repository slugs, branch names, and numerical telemetry.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 62px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.75px
  display-md:
    fontFamily: "Space Grotesk"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -1px
  display-md-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Space Grotesk"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Space Grotesk"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Space Grotesk"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 19px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  mono-xs:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

CodeVerse uses a **Fixed-Max-Width Grid** (max `1280px`) for marketing and analysis views, and a **Full-Bleed Spatial Workspace** for the 3D Code Universe Explorer where the central 3D canvas occupies 70–80% of the desktop viewport. On mobile (`390px`), sidebars collapse into draggable bottom sheets and full-height drawers so the 3D scene remains the hero. A strict `4px` base unit (`8px` primary rhythm) governs all component padding and layout gaps.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  gutter-2xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **Tonal Layering** (`#080A12` → `#0D111B` → `#131927`) paired with **1px Hairline Borders** (`#242B3B`). Floating HUD controls, node tooltips, and the compact top navbar use subtle translucent surfaces (`bg-surface-secondary/85` with `backdrop-blur-md`) so the 3D starfield and graph connections remain softly perceptible beneath without washing out text contrast. Ambient radial glows (`#8B5CF6` at 8–12% opacity and `#4CD7F6` at 6–10% opacity) provide spatial depth behind focal elements.

## Shapes

Sharp, technical geometry with restrained corner radii (`6px` to `12px`) avoids the bubbly, oversized-card look of generic SaaS templates. Pills (`9999px`) are reserved for status badges, node-type filter chips, and the floating hero navigation bar.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is deliberate, engineered, and restrained. Interactive controls respond within `120ms`, panel drawers and bottom sheets glide in over `240ms` with smooth deceleration, and 3D universe camera focus or execution flow particle pulses use measured cubic-bezier curves. All animations respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and color.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  panel-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  panel-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  camera-focus:
    duration: 420ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Confident, concise, and engineering-native. Speaks directly to developers without marketing fluff or buzzwords ("Understand Any Codebase. Explore Every Connection." rather than "Revolutionize your workflow").
- **Capitalisation:** Title Case for primary navigation, screen titles, and CTA buttons; Sentence case for descriptions, AI insights, and helper text; UPPERCASE with wide tracking (`0.4px`) only for compact sidebar section labels (`EXPLORER`, `AI INSIGHT`, `FILE INFORMATION`).
- **Terminology:** Consistently use *Code Universe* (the 3D graph workspace), *Node* (a file or module), *Cluster* (a folder or architectural domain), and *Execution Flow* (static inferred call path).
- **Action Labels:** Specific verb-first labels (`Launch Explorer`, `Launch Analysis`, `Enter Code Universe`, `Explain This File`, `View Source Code`).
- **States & Numbers:** All file counts, LOC, import/export totals, and percentages use `tabular-nums` in `JetBrains Mono`. Sample data uses realistic TypeScript/Node.js repository entities (`orbit-labs/commerce-platform`, `auth.service.ts`, `LoginForm.tsx`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
