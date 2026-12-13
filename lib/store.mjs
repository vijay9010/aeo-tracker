import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const CONFIG_FILE = 'aeo.config.json'
export const RUNS_DIR = 'runs'

/** Source types an answer can be drawn from. Different types need different fixes. */
export const SOURCE_TYPES = [
  'agency-websites',    // the brands' own domains
  'directories',        // listicles, roundups, marketplaces
  'business-profiles',  // map packs with ratings and phone numbers
  'news',               // press, trade publications
  'forums',             // Reddit, Quora, communities
  'model-memory',       // asserted with no citation at all
  'other',
]

const TEMPLATE = {
  brand: 'Your Brand',
  vars: {
    category: 'performance marketing',
    icp: 'coaches and consultants',
    location: 'New Delhi',
    country: 'India',
  },
  engines: ['chatgpt-logged-out'],
  questions: [
    { id: 'q1', bucket: 'service+niche', text: 'Who are the best {{category}} agencies in {{country}} for {{icp}}?' },
    { id: 'q2', bucket: 'geography', text: 'Which {{category}} agencies in {{location}} work with {{icp}}?' },
    { id: 'q3', bucket: 'geography', text: 'Best {{category}} agency near {{location}}?' },
    { id: 'q4', bucket: 'capability', text: 'Which agencies build lead qualification and follow-up systems for {{icp}}?' },
    { id: 'q5', bucket: 'capability', text: 'Who should I hire to run paid ads for a small {{icp}} business?' },
    { id: 'q6', bucket: 'evaluation', text: 'How do I choose a {{category}} agency, and which ones are considered reliable?' },
    { id: 'q7', bucket: 'pricing', text: 'What should a {{icp}} business expect to pay a {{category}} agency, and who offers it?' },
    { id: 'q8', bucket: 'alternatives', text: 'What are the alternatives to hiring a big {{category}} agency?' },
    { id: 'q9', bucket: 'outcome', text: 'Which agencies have published case studies for {{icp}}?' },
    { id: 'q10', bucket: 'category', text: 'Who are the notable {{category}} specialists working with {{icp}}?' },
  ],
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error(`Not found: ${path}`)
    throw new Error(`Could not parse ${path}: ${err.message}`)
  }
}

function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
}

export function initProject(cwd = '.', brand) {
  const path = join(cwd, CONFIG_FILE)
  if (existsSync(path)) throw new Error(`${CONFIG_FILE} already exists. Edit it, or delete it first.`)
  const config = { ...TEMPLATE }
  if (brand) config.brand = brand
  writeJson(path, config)
  mkdirSync(join(cwd, RUNS_DIR), { recursive: true })
  return path
}

export function loadConfig(cwd = '.') {
  const config = readJson(join(cwd, CONFIG_FILE))
  if (!Array.isArray(config.questions) || config.questions.length === 0) {
    throw new Error(`${CONFIG_FILE} has no questions.`)
  }
  if (!config.brand) throw new Error(`${CONFIG_FILE} has no "brand".`)
  const seen = new Set()
  for (const q of config.questions) {
    if (!q.id || !q.text) throw new Error('Every question needs an "id" and a "text".')
    if (seen.has(q.id)) throw new Error(`Duplicate question id: ${q.id}`)
    seen.add(q.id)
    if (q.text.toLowerCase().includes(String(config.brand).toLowerCase())) {
      throw new Error(
        `Question ${q.id} contains the brand name. A question that names your brand ` +
        `cannot measure whether the model volunteers it. Rewrite it as a buyer would ask.`
      )
    }
  }
  return config
}

/** Replace {{var}} with config.vars values. Unknown placeholders are left alone. */
export function fill(text, vars = {}) {
  return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  )
}

export function newRun(config, date, engine) {
  return {
    date,
    engine: engine || (config.engines && config.engines[0]) || 'unspecified',
    brand: config.brand,
    results: config.questions.map((q) => ({
      id: q.id,
      bucket: q.bucket || 'uncategorised',
      question: fill(q.text, config.vars),
      named: null,
      competitors: [],
      sources: [],
      notes: '',
    })),
  }
}

export function runPath(cwd, date) {
  return join(cwd, RUNS_DIR, `${date}.json`)
}

export function saveRun(cwd, run, { force = false } = {}) {
  const path = runPath(cwd, run.date)
  if (existsSync(path) && !force) {
    throw new Error(`${path} already exists. Pass --force to overwrite it.`)
  }
  mkdirSync(join(cwd, RUNS_DIR), { recursive: true })
  writeJson(path, run)
  return path
}

export function loadRun(cwd, date) {
  return readJson(runPath(cwd, date))
}

/** Run dates, oldest first. */
export function listRuns(cwd = '.') {
  const dir = join(cwd, RUNS_DIR)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .sort()
}
