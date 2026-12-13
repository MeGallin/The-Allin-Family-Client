# Allin Family frontend design contract

Recorded 13 December 2026 for the frontend quality pass. This records the existing approved Nimbus adaptation and the observable constraints for repairs.

## Authority and scope

The current brief is to audit and improve the client using the global development process. The user has repeatedly approved Nimbus, mobile-first behaviour, personal accents, the Home dashboard composition, calligraphic family identity, cockatiel mascot and compact widget artwork. The project memory and client feature documents are the requirements baseline. There is no single current application-wide PRD. Feature plans remain authoritative only for the functionality actually approved and implemented. API changes and release operations are outside this pass.

The lead owns scope and acceptance. Designer owns this contract and theme evidence. UX owns task usability, Cody owns application implementation, Reviewee independently reviews source and QA independently verifies rendered behaviour. A source or metadata check supplies no rendered approval.

## Selected references and provenance

The selected personal-catalogue reference is `nimbus`, Nimbus — The Wallet Built for Everyone. The current hub is `C:/Users/garya/OneDrive/Documents/ChatGPT/design-systems`. On 13 December 2026 its 37-entry index matched the pinned personal index byte-for-byte, SHA-256 `c815312fe1ce2ddf9632252ba3b76aca7eea9b1f568452d8485bd7a6f7a9972c`. The hub review dated 10 November 2026 describes the archived HTML and source-quality limits. The current Nimbus source document and preview match the pinned files.

The portable reference root is `C:/Users/garya/OneDrive/Documents/ChatGPT/AI-Coding/outputs/codex-development-workflow/design`. Personal snapshot `cbdf3b42d2312e1546254a91bdc01c01bb360dd922a72ec0d4fe4b39d70a6183` and Open Design snapshot `5568a91185520b24446dc32ed9e53b596264708127268d76e9dfb88eb7430ae7` were verified. Open Design is pinned at commit `10f3f96e7d3cadcadd25b2b2f3a188c96877be0e`. Both indexes were considered.

- Nimbus is retained because it is the explicitly approved identity and its dark source preview supports cyan emphasis, quiet borders and clear foreground hierarchy.
- Open Design `dashboard` was considered for operational density. Its source prose describes dark panels while its tokens define light surfaces. Adopting it would require a separate interpretation and replace established choices. Its references supply comparison evidence only.
- Other catalogue families have weaker fit to this established household dashboard. No new reference or theme is adopted during repairs.

Documented evidence comes from `library/sources/nimbus-the-wallet-built-for-everyone-DESIGN.md`, `library/templates/nimbus/DESIGN.md`, the archived source HTML and `library/templates/nimbus/tokens.css`. The source preview `library/assets/previews/nimbus-the-wallet-built-for-everyone.jpg` was visually inspected. It shows a nearly black canvas, cyan primary emphasis, subdued dividers and secondary text, with clear size/weight contrast. The generic document's light frontmatter disagrees with that actual preview and archived dark HTML. The approved dark Allin implementation is an intentional product adaptation. Catalogue brand names, financial copy, remote effects and source dependencies are reference material.

## Existing system and ownership

`src/styles/index.css` composes the system. `tokens.css` owns semantic surfaces, type scale, spacing, geometry and motion. `accent-tokens.css` owns preset and derived accent roles. Chart, note and travel tokens retain the approved domain distinctions. `patterns.css`, `content-patterns.css`, `data-patterns.css` and `preference-patterns.css` own repeated native CSS patterns. Component-specific CSS stays beside its component.

Use the existing navy surfaces, muted text, visible borders and selected accent roles. The font is self-hosted Inter Variable with system fallbacks. Reuse the type and spacing tokens, control/card/panel radii, focus treatment and minimum control height. Preserve the approved icon artwork and semantic warning/error colours. Custom accents must keep readable foreground roles.

`components/layout/FamilyLayout` owns app navigation, shared header and responsive shell. `components/brand/FamilyFooter` owns the centered sign-off and client-build version. Shared `Panel`, `ContentSurface`, `PageHeader`, `Modal`, `Accordion`, `HorizontalScroll`, `EmptyState`, `LoadingState`, form controls and collection controls are the first reuse choices. Feature components own domain data and pass presentation inputs through clear props. Existing React, TypeScript, Redux Toolkit Query and Router remain the host stack.

Static presentation belongs to CSS classes and explicit variants. First-party element style attributes, style mutations and injected style tags are prohibited. Computed runtime rules use the existing reviewed `runtime-styles.ts` boundary with validation and cleanup. Third-party generated markup is disclosed separately.

## Tasks, layouts and states

| Task | Existing owners and hierarchy | Acceptance example |
| --- | --- | --- |
| Scan Home | WeekPlanner and existing summary/register components give dates, relevant calendar content and widget summaries | The first useful calendar content and summaries remain visible and legible on desktop and narrow screens |
| Navigate and return | FamilyLayout shared navigation and account controls | Keyboard/touch users can identify the active destination, open/close menus and return focus after dismissal |
| Read contextual detail | Shared Modal and Accordion | Content, close action and focus remain reachable on narrow/short screens, including long text |
| Enter or edit information | Existing feature forms and shared controls | Labels, required fields and errors are explicit; a recoverable failure retains the draft and offers a working next action |
| Scan widget information | Existing artwork, feature summaries and shared collection controls | Private widgets expose only their authorised client response; loading, empty and failed states remain distinguishable |
| Personalise appearance | Existing Inline Studio and accent roles | Presets/custom accent remain readable and cancellation restores the previous setting |

Begin with narrow populated layouts and expand when content supports it. Preserve page padding, the approved available desktop width, collapsed navigation behaviour, calendar horizontal region and existing footer/header placement. Intentional horizontal content stays in its named scrollable region. Avoid page-level overflow and visual jumps between control states. Long labels and validation text may wrap without obscuring adjacent actions. Preserve nearby controls when repairing one state.

Focus, selection, disabled, loading, empty, invalid, stale-data and retry states must use existing semantic patterns. Hover is supplemental. Use actual buttons/links, visible focus and accessible names. Keep reduced motion effective. Browser Back/Forward must recover the intended surface and usable scrolling. Test narrow and short screens, 200% text and relevant keyboard paths for affected shared surfaces.

## Verification and limits

Theme source integrity is verified independently from design quality. `verify-sources` and `validate-project --require-ui --require-sources` are the metadata gates. Every code repair also requires the engineering contract, independent source review and relevant local rendered acceptance on the final candidate.

The Designer inspected the pinned Nimbus source thumbnail and source/token documents. This contract adds no screenshot of private family records. Product desktop/mobile observations are supplied by the lead and QA in the task handoff. A final visual verdict remains pending until the actual repaired populated UI is inspected against the baseline. No visual approval is inferred from this document or preflight success.
