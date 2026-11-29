# 00 — Design context (no app code yet)
1. Read CLAUDE.md and docs/BRIEF.md.
2. Use the **impeccable** skill to set up the project design context (equivalent of `/impeccable init`): brand = Mery's LotuS,
   handmade candles/scents/concrete, refined feminine-elegant, Arabic RTL, audience = Algerian women ordering gifts/wedding favors on phone,
   and Mery herself managing orders on her phone. Answer its questions from the brief; if truly unknown, choose sensible defaults and record them.
3. Use **ui-ux-pro-max** to produce a design system for this product: palette (ivory/cream base, dusty rose primary, sage secondary,
   charcoal text, semantic colors for statuses), type scale for IBM Plex Sans Arabic, radius, shadows, spacing, components list,
   status chip colors for every order status, chart palette.
4. Write it to `docs/DESIGN.md` (tokens as CSS variables ready for Tailwind/shadcn), check contrast AA.
Output only docs/DESIGN.md (+ files impeccable creates). Update docs/PROGRESS.md.
