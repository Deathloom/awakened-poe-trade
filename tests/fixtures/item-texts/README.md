# Item texts for the parser canary (22 Dec ideas, #45)

Real item texts as the game copies them (Ctrl+C on an item), one per `.txt` file, in
`poe2/`. `tests/parser-canary.test.mjs` parses every file plus the PoE2 parser
fixtures and fails when a mod line is no longer recognised, so a data update that
breaks mod matching shows up in Tests before it ships.

Add a text when a patch changes wording or a misread was reported. Take out your
character name if the item shows one (most don't). English only for now: the
other languages need their data loaded the same way first.
