# Orbhoarder icon set: original art

Every SVG in this folder is original art made for Orbhoarder. None of it is
traced from, copied from or based on Grinding Gear Games' art or screenshots.
Licence: MIT, like the rest of the repository.

- Made by `tools/gen-icons.mjs` (edit a glyph there, run `node tools/gen-icons.mjs`).
  Don't edit the SVGs by hand.
- One shared style: charcoal badge, thin gold rim, gold engraved strokes, one
  ember accent, soft glow. 32×32 view box.
- Use them through the registry `renderer/src/web/ui/icons.ts`
  (`iconUrl('delirium')`, or `$icon('delirium')` in a template). Unknown names
  fall back to the plain `glyph` icon.
- GGG's own item and currency icons are never bundled: they load at run time
  from web.poecdn.com (`currencyIcon()` in the registry). If they can't load,
  the app shows our stand-in from this folder.

Rule for the repo: no GGG art is committed or bundled. Anything that needs art
gets an icon here instead.
