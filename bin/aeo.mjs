#!/usr/bin/env node
import process from 'node:process'
import {
  initProject, loadConfig, newRun, saveRun, loadRun, listRuns, runPath, SOURCE_TYPES,
} from '../lib/store.mjs'
import { renderReport, renderDiff } from '../lib/report.mjs'

const USAGE = `aeo - track whether AI assistants name your brand

  aeo init [--brand "Name"]     create aeo.config.json and runs/
  aeo new [--date YYYY-MM-DD]   start a run: one blank row per question
          [--engine NAME] [--force]
  aeo list                      list recorded runs
  aeo report [--date D] [--top N]   summarise a run (default: the latest)
  aeo diff [--from D] [--to D]  compare two runs (default: the last two)
  aeo sources                   the source types, and what each one means

Run the questions LOGGED OUT, in a fresh chat each time. An assistant that
knows you will name you, which measures nothing.

Full method: https://github.com/vijay9010/aeo-tracker#readme`

function parseArgs(argv) {
  const flags = {}
  const positional = []
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg.startsWith('--')) {
      const key = arg.slice(2)
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) flags[key] = true
      else { flags[key] = next; i++ }
    } else positional.push(arg)
  }
  return { flags, positional }
}

const today = () => new Date().toISOString().slice(0, 10)

function requireRuns(cwd, n = 1) {
  const runs = listRuns(cwd)
  if (runs.length < n) {
    throw new Error(
      n === 1
        ? 'No runs yet. Start one with: aeo new'
        : `Need ${n} runs to compare; found ${runs.length}.`
    )
  }
  return runs
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2)
  const { flags } = parseArgs(rest)
  const cwd = process.cwd()

  switch (cmd) {
    case 'init': {
      const path = initProject(cwd, typeof flags.brand === 'string' ? flags.brand : undefined)
      console.log(`Created ${path}`)
      console.log('')
      console.log('Next: open it and set "brand" and "vars", then rewrite the questions as')
      console.log('your buyers would actually ask them. Never put your brand name in a')
      console.log('question - the whole point is to see whether it comes up unprompted.')
      console.log('')
      console.log('Then: aeo new')
      break
    }

    case 'new': {
      const config = loadConfig(cwd)
      const date = typeof flags.date === 'string' ? flags.date : today()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`--date must be YYYY-MM-DD, got "${date}"`)
      const engine = typeof flags.engine === 'string' ? flags.engine : undefined
      const run = newRun(config, date, engine)
      const path = saveRun(cwd, run, { force: Boolean(flags.force) })
      console.log(`Created ${path} with ${run.results.length} questions.`)
      console.log('')
      console.log('For each one, in a fresh logged-out chat, ask the question and record:')
      console.log('  named        true if your brand was named, false if it was not')
      console.log('  competitors  the brands the answer did name')
      console.log('  sources      where the answer came from (aeo sources)')
      console.log('')
      console.log('Only re-run a question when it DOES name you - twice more, to check it')
      console.log('was not a fluke. Running everything three times is wasted effort.')
      break
    }

    case 'list': {
      const runs = listRuns(cwd)
      if (!runs.length) { console.log('No runs yet. Start one with: aeo new'); break }
      for (const date of runs) {
        const run = loadRun(cwd, date)
        const recorded = run.results.filter((r) => r.named !== null)
        const named = recorded.filter((r) => r.named === true)
        const state = recorded.length === 0 ? 'blank' : `${named.length}/${recorded.length} named`
        console.log(`${date}  ${String(run.engine).padEnd(22)} ${state}`)
      }
      break
    }

    case 'report': {
      const runs = requireRuns(cwd)
      const date = typeof flags.date === 'string' ? flags.date : runs[runs.length - 1]
      const top = flags.top ? Number(flags.top) : 10
      if (Number.isNaN(top) || top < 1) throw new Error('--top must be a positive number')
      console.log(renderReport(loadRun(cwd, date), { top }))
      break
    }

    case 'diff': {
      const runs = requireRuns(cwd, 2)
      const to = typeof flags.to === 'string' ? flags.to : runs[runs.length - 1]
      const from = typeof flags.from === 'string' ? flags.from : runs[runs.indexOf(to) - 1] ?? runs[runs.length - 2]
      if (from === to) throw new Error('--from and --to are the same run.')
      console.log(renderDiff(loadRun(cwd, from), loadRun(cwd, to)))
      break
    }

    case 'sources': {
      const meaning = {
        'agency-websites': 'brands cited from their own domains - your pages are not extractable',
        'directories': 'listicles and roundups - you are missing from the lists buyers get shown',
        'business-profiles': 'a map pack with ratings - no website copy fixes this one',
        'news': 'press and trade coverage - earned, slow, durable',
        'forums': 'Reddit, Quora, communities - people recommending people',
        'model-memory': 'asserted with no citation - the hardest to influence',
        'other': 'anything else; note what it was',
      }
      for (const type of SOURCE_TYPES) {
        console.log(`${type.padEnd(19)} ${meaning[type] || ''}`)
      }
      break
    }

    case 'help': case '--help': case '-h': case undefined:
      console.log(USAGE)
      break

    default:
      console.error(`Unknown command: ${cmd}\n`)
      console.error(USAGE)
      process.exit(1)
  }
}

try {
  main()
} catch (err) {
  console.error(`error: ${err.message}`)
  process.exit(1)
}
