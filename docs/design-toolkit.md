# Design toolkit

Project-local adaptation of design workflows; no upstream tool is installed automatically. Keep the static HTML/CSS/JavaScript site deployable without React, Node bundling or API credentials.

| Reference | Role | Integration decision |
| --- | --- | --- |
| [Hallmark](https://github.com/Nutlope/hallmark) | Editorial composition | Existing DESIGN.md and Hallmark CSS; use as primary brand-aware reference |
| [Impeccable](https://github.com/pbakaus/impeccable) | Interface critique and polish | Local review checklist; inspect upstream instructions before optional installation |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Typography, color and UX | Local review checklist; do not override existing brand |
| [Frontend Design](https://github.com/anthropics/skills) | Distinctive interface direction | Local concept and critique process |
| [Refero Styles](https://styles.refero.design/) | Visual references | Use for research, not copying a whole brand |
| [Skiper UI](https://skiper-ui.com/) | Motion patterns | Native CSS/JS equivalents after review |
| [Watermelon UI](https://ui.watermelon.sh/) | Component patterns | Native controls and progressively enhanced filters |
| [AI SDK Agents](https://aisdkagents.com/) | Agent interface patterns | Deferred: a real AI feature needs a secure backend and privacy review |

The project skill is in the repository under .agents/skills/veloburo-design. Agent runtimes may require separate discovery or installation; AGENTS.md provides a fallback instruction. Check the upstream version and license before copying any code. No externally fetched installer should be run without review.

## Acceptance checks

- One primary visitor action per section; clear menu and breadcrumbs or return links.
- Mobile 320 and 390 px, tablet 768 px, desktop 1440 px; no horizontal overflow.
- Keyboard, focus, contrast, reduced motion and empty/loading/error states.
- RU/EN parity, public URLs and real source attribution preserved.
- Run the commands in README.md; record any skipped checks.
- Coordinate with the independent hero-animation work before changing homepage markup or affected global styles.
