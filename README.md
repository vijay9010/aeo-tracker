# aeo-tracker

Track whether AI assistants name your brand when a buyer asks who to hire.

Buyers have started asking an assistant "who are the best X agencies for Y?"
instead of running a search and scrolling. If the answer never contains your
name, you are not ranking badly — you are absent, and you will not find that
out from your analytics, because there was never a click to measure.

This is a small tool for measuring that honestly, week after week, and for
telling you *which* of the several different things gone wrong is the one
you've actually got.

No dependencies. Node 18+.

## Install

```
npx github:vijay9010/aeo-tracker --help
```

Or clone it and run `node bin/aeo.mjs`. Nothing to install either way — it
has no dependencies.

## Quick start

```
aeo init --brand "Northwind Media"
```

Open `aeo.config.json`, set your `vars`, and rewrite the ten starter questions
the way your buyers would actually ask them. Then:

```
aeo new
```

That writes `runs/<today>.json` with one blank row per question. Ask each
question in a **fresh, logged-out chat**, and fill in three fields:

| field | what goes in it |
|---|---|
| `named` | `true` if your brand was named, `false` if it was not |
| `competitors` | the brands the answer *did* name |
| `sources` | where the answer came from (`aeo sources`) |

Then:

```
aeo report     # how did this run go
aeo diff       # what changed since last time
```

## The method

Five rules. The first two are the ones people get wrong.

**1. Run it logged out.** An assistant that has your chat history knows who you
are and will name you. That measures your own account, not your market. Use a
private window, or a browser with no session.

**2. Never put your brand name in a question.** The whole point is to see
whether the model volunteers it. `aeo` refuses a config whose questions contain
your brand, because this mistake invalidates everything downstream and it is
very easy to make.

**3. Fresh chat per question.** Answers drift within a conversation — ask three
questions in one thread and the third is contaminated by the first two.

**4. Measure presence, not position.** Being named third is not meaningfully
worse than being named first; being named at all is the cliff. `aeo report`
leads with presence for that reason.

**5. Re-run a question only when it *does* name you.** The usual advice is to
ask everything three times. For a brand that is absent, that is three times the
work to confirm the same zero — so run each question once, and if your name
appears, ask it twice more to check it wasn't a fluke. Same confidence, a third
of the effort.

## Source types are the actual finding

The useful output is not the score. It's *where the answer came from*, because
each source type is a different problem with a different fix:

```
agency-websites     brands cited from their own domains - your pages are not extractable
directories         listicles and roundups - you are missing from the lists buyers get shown
business-profiles   a map pack with ratings - no website copy fixes this one
news                press and trade coverage - earned, slow, durable
forums              Reddit, Quora, communities - people recommending people
model-memory        asserted with no citation - the hardest to influence
other               anything else; note what it was
```

A worked example of why this matters. Three questions about the same business,
answered three different ways:

- *"best X agencies for Y"* was answered from **agency websites**, each cited
  with a specific figure for a specific niche. A site with big unattributed
  percentages has nothing to extract and loses to one with "7.4x for a
  communication coaching client."
- *"agencies that build Z"* was answered from **agency websites plus a city**.
  The winners were small, obscure shops with flat capability pages. You can
  lose this to firms far smaller than you purely on machine-legibility.
- *"agencies in [city]"* rendered **a map** of business profiles with star
  ratings and phone numbers. A business with no profile is structurally
  invisible here, and no amount of copywriting changes it.

One score would have hidden all three. Lumping sources into a single "websites"
column hides the one that mattered most.

## Example output

```
AEO run - Northwind Media - 2026-12-08
Engine: chatgpt-logged-out

PRESENCE: named in 3 of 10 answers (30%)  ######--------------

By bucket
  alternatives        0 / 1
  capability          0 / 2
  geography           2 / 2
  service+niche       1 / 1

Where the answers came from
  agency-websites    3
  directories        3
  business-profiles  2

Named instead of you (top 4)
   9x  LeadForge
   6x  Clearpath Digital
   6x  House of Scale
```

And a week later:

```
PRESENCE: 0/10 (0%) -> 3/10 (30%)  +30 points

NEWLY NAMED
  + q1  Who are the best performance marketing agencies in India for coaches...
  + q2  Which performance marketing agencies in New Delhi work with coaches...
```

## What this does not do

It does not ask the questions for you, and that is deliberate.

Driving a logged-out web assistant on a schedule means scraping, which breaks
constantly and violates terms. Going through an API instead changes what you
are measuring: the API has no search layer, no personalisation and different
retrieval, so a clean API answer tells you nothing about what your buyer sees
in the app. Automating the wrong number is worse than recording the right one
by hand.

So `aeo` holds the question set, enforces the method, stores the runs and does
the diffing — the parts a tool is actually good at. Asking ten questions takes
about fifteen minutes a week.

If you want to automate the asking anyway, the run files are plain JSON with a
stable shape. Write to them from whatever you like.

## Commands

```
aeo init [--brand "Name"]          create aeo.config.json and runs/
aeo new [--date YYYY-MM-DD]        start a run
        [--engine NAME] [--force]
aeo list                           list recorded runs
aeo report [--date D] [--top N]    summarise a run (default: latest)
aeo diff [--from D] [--to D]       compare two runs (default: last two)
aeo sources                        the source types and what each means
```

## Tests

```
node test/run.mjs
```

## Contributing

Issues and pull requests welcome. Two things I'd particularly like:

- **More source types**, if you find a retrieval path these seven don't cover.
- **Question sets for other industries.** The starter set is shaped for
  agencies and service businesses. A good set for SaaS, recruitment, law,
  healthcare or trades would make this useful to far more people.

If you're adding a feature, please include a test in `test/run.mjs`.

## Licence

MIT. See [LICENSE](LICENSE).
