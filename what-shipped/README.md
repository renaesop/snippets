# What Shipped?

A change was merged. A stable patch ID matches. Can a release agent tell a customer the fix shipped?

Run `npm run ask -- shoal` to meet the two spaces that fool a patch comparison. A ferry terminal needs exactly one space between *Harbor* and *A7*. In one release the label has two spaces. In another, the original slash came back after a revert. A third spells the space as a JSON escape. The distinction is visible in the [recorded Git results](proof/history.json).

## Run it locally

Use Node.js 22 or newer and Git with `git patch-id --verbatim`. Tested on macOS with Node 24.20.0 and Git 2.54.0. Run these commands inside the directory containing this README.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run ask -- shoal
npm test
npm run check
```

Installation fetches the locked packages. All subsequent steps run offline. A clean checkout works without a Git remote, a model, an account or an existing Knolo setup. Each run builds a disposable repository using invented files, a fixed author and a fixed clock. It starts a local MCP server over stdio and closes it before returning.

## Six ways a release can differ

A dot below stands for one ASCII space. The patch columns search every commit between the base and the release tip. The last column checks the label rendered from the JSON file at that tip.

| Ask for | Release history | Target ancestor | Stable match | Verbatim match | Label | Test |
|---|---|---|---|---|---|---|
| [pier](proof/cases/pier.md) | Direct change | Yes | Yes | Yes | Harbor·A7 | Pass |
| [buoy](proof/cases/buoy.md) | Later revert | Yes | Yes | Yes | Harbor/A7 | Fail |
| [ferry](proof/cases/ferry.md) | Cherry-pick onto another parent | No | Yes | Yes | Harbor·A7 | Pass |
| [shoal](proof/cases/shoal.md) | Extra space inside a string | No | Yes | No | Harbor··A7 | Fail |
| [cove](proof/cases/cove.md) | Equivalent Unicode escape | No | No | No | Harbor·A7 | Pass |
| [inlet](proof/cases/inlet.md) | Unrelated edit | No | No | No | Harbor/A7 | Fail |

Try `npm run ask -- buoy` and `npm run ask -- ferry` side by side. The first contains the reviewed commit and fails. The second lacks the commit and passes. [Git's ancestry check](https://git-scm.com/docs/git-merge-base) answers a reachability question. [Stable patch IDs](https://git-scm.com/docs/git-patch-id) ignore whitespace, even within the JSON string. Neither check establishes what the renderer prints.

## Reuse the pack

For a release review, identify the approved change and the exact release artifact. Search for a matching counterexample, record its query and object ID, then run a separate behavioral test on the actual artifact. The supplied pack only describes the six synthetic releases.

The [V5 image](proof/shipping.v5) holds six short case notes and a [decision procedure](proof/cases/method.md). The [pin](proof/pin.json) and [policy](proof/policy.json) let you mount it on another machine. [tools/pack.mjs](tools/pack.mjs) also shows how to mount a local copy, call `knolo_verify`, retrieve each case through `knolo_search` and `knolo_get`, and test a missing query.

```sh
./node_modules/.bin/knolo receipt verify proof/receipts/shoal.json --pack proof/shipping.v5
./node_modules/.bin/knolo receipt cite proof/receipts/shoal.json --pack proof/shipping.v5
```

Compare [verify output](proof/verify/shoal.json), [citation](proof/cite/shoal.json) and the [query-to-object mapping](proof/search.json). A valid receipt establishes integrity for a particular retrieval. An authentic Ferry receipt still answers the wrong question about Shoal. The negative tests demonstrate that difference and separately change one byte of the image.

## Rebuild independently

```sh
npm run build
node tools/check.mjs --rebuilt
```

[The history generator](tools/history.mjs) reads the JSON fixture at each tip with Git. It never executes code from a simulated release. The builder uses the official Knolo Box API with just the generated case files. Memory, transcript and skill roots are empty. The CLI exports a caller-redacted bundle for every case, verifies it and creates a citation. The rebuild goes into `rebuilt/`. The V5 bytes and state root must match the published pin. Times, receipt IDs and bundle digests can change on each fresh search.

## Origin and license

An original Lane 3 entry for [Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294). OpenAI Codex designed the fixtures, wrote the code and notes, and ran the checks. All fixture data is synthetic. The code, notes and generated pack are offered under the [Apache License 2.0](LICENSE). Dependencies retain their respective licenses.
