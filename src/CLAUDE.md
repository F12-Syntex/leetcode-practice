# Interface rules

The look is clean, modern and calm, in the spirit of Apple's own apps.

- Look for a 21st.dev component before writing one by hand, then restyle it with this project's tokens. Take its structure and behaviour, not its colours or fonts.
- Colours, type sizes, spacing and radii come from the tokens in `src/app/globals.css`. If a value is missing, add a token instead of hardcoding it.
- All modals use one shared component with fixed sizes. A modal never changes size when its content, tab or loading state changes: the body scrolls inside it.
- One component per job. Extend the existing button, input or card instead of making a second one.
- Every screen needs its loading, empty and error states.
- Everything works by keyboard with a visible focus ring, text meets WCAG AA contrast, and motion respects `prefers-reduced-motion`.
