# Learner memory

What the tutor remembers about one learner, made to be moved to other sites and other people.

- `core.ts`: the data and all the rules, as pure functions without imports. Tested by `tests/learner.test.mjs`.
- `store.ts`: saves one profile per user id in the `learners` table (the only part that knows this site).

## The profile

| Part | Filled by | Used for |
| --- | --- | --- |
| `about`, `prefs` | the learner | the level and style of every reply |
| `evidence` | marked solutions and recorded results | topic states: secure, learning, shaky |
| `gaps` | the tutor, when a message shows a misunderstanding | what to watch for; closed when a later message shows it is fixed |
| `approaches` | the tutor names how it explained something | counts of what worked, judged from the next message or by the learner's own vote, which wins |

`brief(profile, { course, topic })` picks what matters for one question, in at most `BRIEF_MAX` characters. It is the only part
sent to the model, so the profile can grow for years without longer prompts.

## Giving it to someone else

Export a teaching playbook on `/learner` and import it on theirs. It holds no name, results or gaps. Imported approaches are
only suggestions: they always count for less than one experience of the new learner's own. Read the wording before sharing, since
the tutor wrote it. Then set `about` for that person ("Year 7 pupil, likes football"), which sets the level of every reply.

## Moving it to tutor-site

1. Copy `core.ts` and its test unchanged, and `store.ts` with that site's user lookup.
2. Add the `learners` table from `schema.ts`.
3. Copy `../tutor.ts`. `TURN_SCHEMA`, `systemPrompt`, `turnPrompt` and `cleanTurn` do not know how the model is called: send them
   through the API there instead of `askClaude`, with the schema as structured output.
4. After each reply, save `applyTurn(...)`; after each result, save `recordResult(...)`. `../chats.ts` shows both.
