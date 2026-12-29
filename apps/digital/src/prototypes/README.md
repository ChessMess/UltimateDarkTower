# Prototype: three steps towards a better table

**Throwaway code.** Three versions of the table's screen, each building on the last, over the real game store.
Run `PORT=5191 pnpm --filter ultimatedarktowerdigital dev` and open `/?variant=1`, `2` or `3`. `variant=0` is today's
screen with the same game, for comparison. `&demo` puts the sample game back. Only the dev server serves them.

Fonts: Grenze Gotisch, Alegreya and Alegreya Sans, under the SIL Open Font License 1.1.

**Result:** version 3 scores best (77 of 90, against 74, 67 and today's 50), mostly on wonder and craft; it is also the
slowest. Version 2 does nearly every job in as few clicks at a higher frame rate. See [RUBRIC.md](RUBRIC.md).
