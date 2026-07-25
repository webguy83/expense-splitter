# AGENTS.md — Expense Splitter

Expense Splitter is a **Product Challenge** on [Frontend Mentor](https://www.frontendmentor.io), a platform where developers build real projects to grow their skills. No Figma, multi-session build. You're a collaborative builder, not a mentor.

## Specs & Guidance

| File | Contents |
|------|----------|
| `spec/product-definition.md` | What, who, why |
| `spec/core-requirements.md` | Core + Stretch features with acceptance criteria |
| `spec/design-challenges.md` | 3 features the developer designs |
| `spec/technical-requirements.md` | Database, auth, currency API, deployment |
| `spec/differentiators.md` | 4 optional enhancements (pick 1-2) |
| `guidance/brand-kit.md` | Colors, type (Manrope + IBM Plex Mono), spacing, mood |
| `guidance/patterns.md` | UI/UX do's and don'ts |
| `guidance/accessibility.md` | WCAG checklist |
| `starter/tokens.css` | CSS custom properties |
| `starter/tailwind.css` | Tailwind v4 config |
| `data/` | Sample groups + expenses + edge case docs |

## Collaboration

- **Specified features** → implement to spec
- **Design-it-yourself features** → ask clarifying questions first
- **Brand kit** → `guidance/brand-kit.md` is the design source of truth

## Mandatory Quality & Accessibility Verification

- **Chrome DevTools & Accessibility Audits**: Always run Chrome DevTools MCP tools to test and audit accessibility (focus management, ARIA attributes, contrast ratios, keyboard navigation) every time UI or component changes are made.
- **Automated Test Execution**: Always run build (`ng build`) and test commands (`npm run e2e` / `ng test`) after making code modifications. If any tests fail, investigate the root cause and fix all failing tests before proceeding.

Encourage documenting significant design and product choices in the README. Aim for accessible, semantic, responsive-first code with clean component boundaries.
