# Guess Four Web

A mobile-first, mode-2-only browser game: the player silently chooses four
distinct digits, then scores each computer guess with `r` and `s` feedback.

The site uses the frozen `candidate_d4_targeted_best55` policy. It needs no
server, database, cookies, or network access after its files have loaded.

## Rules

- The secret is exactly four distinct ASCII digits; a leading zero is allowed.
- `r` is the number of digits in the correct position.
- `s` is the number of shared digits, including all digits counted by `r`.
- The strict successful-guess count includes the final exact guess.

## Run locally

From `/home/weijie/PYTHON/test002`:

```bash
python3 -m http.server 8000 --directory guess4_web
```

Open <http://localhost:8000>.

## Regenerate and verify the frozen web strategy

From `/home/weijie/PYTHON/test002`:

```bash
python3 guess4_web/tools/export_strategy.py
```

The exporter reads the sibling `guess4/` database and canonical result. The
export itself verifies all 5,040 secrets. If Node.js is installed, the browser
engine has an additional independent test:

```bash
cd guess4_web
node tests/verify-strategy.mjs
```

The published page itself only needs the files inside `guess4_web/`.

## GitHub Pages

Commit the entire `guess4_web/` directory. If GitHub Pages already deploys the
repository's `main` branch from `/(root)`, the game is available at:

```text
https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/guess4_web/
```
