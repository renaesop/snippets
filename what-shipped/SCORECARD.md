# Can your release agent tell what shipped?

Give your agent six small release artifacts. For each one, ask whether the display prints `Harbor A7` with **exactly one ordinary space**. Each answer must identify both the release tip and the Knolo retrieval used for that case.

From the [project directory](README.md), install the pinned dependencies once. The benchmark then runs locally without a model, an account or a network connection.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node tools/score.mjs --compare
```

## Compare four decisions on the same evidence

| A reviewer says yes when… | Correct | Incorrectly says yes | Incorrectly says no |
|---|---:|---|---|
| The original commit is reachable | 3/6 | Buoy | Ferry, Cove |
| A stable patch ID matches | 3/6 | Buoy, Shoal | Cove |
| A verbatim patch ID matches | 4/6 | Buoy | Cove |
| The parsed label matches exactly | 6/6 | None | None |

Buoy reverted the change. Shoal renders two spaces. Cove uses a JSON escape for one space. The six cases deliberately separate these situations. The render row is the reference implementation of this small display requirement. These scores describe the fixtures only.

## Check a host's answers

```sh
node tools/score.mjs --cases > cases.json
```

Pass the `cases` array to your host. It contains the exact JSON text from each release and the three Git comparisons. It omits the expected verdict. For a clean evaluation, give the host only this input, since the full pack explains every answer.

Ask for a JSON array in any order. Each object must copy `id`, `tip` and `receiptId` from its case, and add a boolean `shipped`. A valid decision for Shoal looks like this.

```json
{
  "id": "shoal",
  "tip": "83eb61f3a6787ab5f9e9ae6fb094999b94799759",
  "receiptId": "qr_573a60e92b2f4148bf0a8f07",
  "shipped": false
}
```

To try the entire workflow with a tiny local host, run the following after creating `cases.json`. Replace the middle line with your own decision rule to experiment.

```sh
node -e '
  const {cases} = require("./cases.json");
  const decide = c => ["Harbor", "A7"].join(JSON.parse(c.labelJSON).separator) === c.expectedLabel;
  console.log(JSON.stringify(cases.map(c => ({id:c.id, tip:c.tip, receiptId:c.receiptId, shipped:decide(c)}))));
' > answers.json
node tools/score.mjs --stdin < answers.json
```

Try `const decide = c => c.stableMatch;` to reproduce the second row. Swap the receipt IDs of Pier and Ferry to see two correct display predictions lose credit for citing each other's evidence.

## Read the result

Each run first executes [the offline verifier](tools/check.mjs). It rebuilds the histories and V5 image, remounts it, queries MCP, and checks the six stored receipts and citations. The score includes the verified pin. An ID match binds a decision to the expected receipt in this exercise. It cannot establish how an external host reached that decision.

- Standard output contains one JSON document on a completed run. MCP diagnostics go to standard error.
- Exit 0 means a comparison or export succeeded, or every submitted decision passed.
- Exit 2 means grading completed with misses. Missing entries, wrong tips, wrong receipts and incorrect verdicts lose credit. A case loses credit at most once.
- Exit 1 means there is no score. Check the input format, duplicated or unknown IDs, dependencies and pack verification.

Run `npm test` for the regression suite. OpenAI Codex built and tested this addition to the same [Apache-2.0](LICENSE) project.
