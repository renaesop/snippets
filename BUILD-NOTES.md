# AWS Agent Toolkit evidence

This project used the AWS Agent Toolkit's `aws-amplify` skill, version 3. The skill was installed project-locally in the competition workspace at `.agents/skills/aws-amplify/` before the app was implemented. The public app directory sits inside that workspace. AWS's original packaged skill and references can be inspected at the pinned links below.

- [Installed skill source](https://github.com/aws/agent-toolkit-for-aws/blob/767bf4610fef16eb2b34a1a42023aab304266916/skills/core-skills/aws-amplify/SKILL.md)
- [Getting started and static build output](https://github.com/aws/agent-toolkit-for-aws/blob/767bf4610fef16eb2b34a1a42023aab304266916/skills/core-skills/aws-amplify/references/getting-started.md)
- [Amplify app configuration](https://github.com/aws/agent-toolkit-for-aws/blob/767bf4610fef16eb2b34a1a42023aab304266916/skills/core-skills/aws-amplify/references/core-app.md)
- Verified SHA-256 of the installed `SKILL.md` file: `38837c007b7da897c8f87b6e5fddc9a0ae2149aeace2c375c3843be6e60ed1cd`

The skill distinguished the Gen 3 static-output path from server adapters. We used a dependency-free client-side build, selected `dist` as the published output, and set the Gen 3 build settings in `amplify.jsonc`. We kept the repair tickets in the browser. Neither a service credential nor a backend database belongs in the application. The scheduler, public UI and diagnostic sample were newly written for this entry.

To repeat the local checks run `npm ci`, `npm test` and `npm run build`. Tests cover window boundaries, unavailable skills, a reassignment that a greedy plan misses, and 80 small inputs matched to an independent exhaustive oracle. These checks do not measure a real café's operating results.
