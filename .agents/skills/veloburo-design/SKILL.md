---
name: veloburo-design
description: Design and review static Veloburo editorial pages, tools, catalogs, maps and bilingual navigation. Use for any UI/UX work.
---

# Design workflow

Read DESIGN.md, README.md and the relevant source template before changing UI. Preserve the existing brand and authentic photographs. For each task:

1. Diagnose the visitor goal, primary action, hierarchy and current failure. Distinguish editorial pages from functional tools.
2. Choose a visual concept: documentary cycling imagery, measured editorial typography, navy and paper surfaces, restrained green and terracotta accents. Reuse existing CSS variables instead of adding a competing theme.
3. Distill redundant copy, borders, badges, cards and navigation. Make secondary controls progressively discoverable, but never hide safety notices or required fields.
4. Compose for 320, 390, 768 and 1440 px, keyboard and touch; retain clear focus, text contrast and 44px main touch targets. Verify both Russian and English.
5. Animate only where it communicates a state or meaningful narrative. Honor prefers-reduced-motion; no opacity gates on essential content, scroll hijacking, autoplay audio or heavy dependencies. The hero is independently maintained; coordinate changes before touching it.
6. Prefer native HTML controls and CSS, then small progressive-enhancement JavaScript. Adapt design patterns rather than installing React components. No new framework solely for visual effects.
7. Test links, empty/error/loading states, generated pages, keyboard and reduced motion. Check actual browser output when available; distinguish verified checks from pending tests.
8. Document the result and limitations; no fictional editorial facts, fabricated GPX, or unlicensed imagery.

# Review lenses

- Hallmark / frontend design: distinctive concept, typographic hierarchy, authentic imagery, coherent composition.
- Impeccable: audit, distill, clarify, polish; remove superficial decoration and check responsive states.
- UI UX Pro Max: interaction patterns, contrast, typography, spacing and accessibility.
- Refero Styles: design references, not brand cloning.
- Skiper and Watermelon: evaluate individual motion and control patterns; implement only compatible native equivalents.
- AI SDK Agents: future opt-in backend feature; no client secrets or fake AI functionality on static Pages.

These are locally authored project rules, not a verbatim installation of upstream packages. See docs/design-toolkit.md for source links.
