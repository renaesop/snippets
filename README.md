# Bench Relay

A shift board for a repair café intake desk. Match visitors to 20-minute diagnostic appointments using the skill they need, when they arrive, when they must leave, and the volunteer benches that are actually on shift. A bench represents one volunteer with a dedicated workstation. This version plans a single 10:00–12:00 shift; it does not estimate how long a full repair will take.

## Run

Use Node.js 22+ and a modern browser.

1. Run `npm ci`, `npm test`, then `npm run build`.
2. Serve the result locally with `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist`.
3. Open `http://127.0.0.1:4173/`. The sample shift starts with nine visitors and three benches.

## Try the scheduling decision

Eight sample visitors fit. The denim cuff arrives at 11:00, exactly when Nia’s textile shift ends. Click Nia, change **Shift ends** to **11:20**, and save. All nine visitors now have diagnostic slots. Switch Ada to **Away** to simulate an absence. Three electrical tickets move to the waitlist with the reason shown. Restore Ada before printing the handoff.

Use **Add ticket** to record the item and time window. Click a ticket’s **Edit** link to update or remove it. Add volunteers and select more than one skill for a shared bench. Edits save in this browser’s local storage. Print handoff uses the browser print dialog. Restore example shift replaces the local board after confirmation. The planner stores labels and shift information on the device; there is no account, analytics, network API or central ticket database. Use item labels or check-in numbers rather than visitor names.

## How assignments work

A candidate appointment exists only if the bench is active, has the required skill, and the entire slot fits inside both windows. Each visitor and bench-slot can be matched once. A minimum-cost maximum-flow solver first fits the largest feasible number of visitors and then minimizes their combined time from arrival to the start of diagnosis. Total wait is compared only among plans that serve the same maximum number of visitors. Ties are deterministic for the same input. No-shows and late departures may still require human judgement. The app supports up to 20 benches and 80 tickets in a shift.

The unit suite includes a counterexample for first-come-first-served allocation and 80 reproducible small scenarios checked against independent exhaustive enumeration. The sample data are fictional.

## AWS Amplify

The project uses the AWS Agent Toolkit’s `aws-amplify` skill and its Gen 3 static-site path. The source is bundled by a dependency-free Node build into `dist`. `amplify.jsonc` declares the build and output directory. Hosting is designed for the Amplify Basic/free plan and needs no database, AWS API credentials in the browser, or backend service.

## License

Bench Relay is available under the [MIT License](LICENSE).
