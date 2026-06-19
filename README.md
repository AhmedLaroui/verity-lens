# Verity Lens

A privacy-first, browser-based language signal analyzer. It identifies patterns associated with uncertainty, distancing, over-persuasion, negation, and cognitive load, then offers neutral follow-up questions.

## Run

Open `index.html` in a browser, or start any local static server in this directory.

For example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Important limitation

Language analysis cannot determine whether a person is lying. The score is a transparent heuristic for surfacing phrases worth examining in context. It should never be used as the sole basis for consequential decisions.
