import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fill, initProject, loadConfig, newRun, saveRun, listRuns } from '../lib/store.mjs'
import { summarise, renderReport, renderDiff } from '../lib/report.mjs'

let passed = 0
function test(name, fn) {
  try { fn(); passed++; console.log(`ok   ${name}`) }
  catch (err) { console.error(`FAIL ${name}\n     ${err.message}`); process.exitCode = 1 }
}

const tmp = () => mkdtempSync(join(tmpdir(), 'aeo-'))

test('fill substitutes known vars and leaves unknown ones alone', () => {
  assert.equal(fill('best {{category}} in {{city}}', { category: 'ads' }), 'best ads in {{city}}')
  assert.equal(fill('{{ spaced }}', { spaced: 'ok' }), 'ok')
})

test('init then load round-trips', () => {
  const dir = tmp()
  initProject(dir, 'Northwind Media')
  const config = loadConfig(dir)
  assert.equal(config.brand, 'Northwind Media')
  assert.ok(config.questions.length > 0)
  rmSync(dir, { recursive: true, force: true })
})

test('init refuses to clobber an existing config', () => {
  const dir = tmp()
  initProject(dir, 'A')
  assert.throws(() => initProject(dir, 'B'), /already exists/)
  rmSync(dir, { recursive: true, force: true })
})

test('a question naming the brand is rejected', () => {
  const dir = tmp()
  writeFileSync(join(dir, 'aeo.config.json'), JSON.stringify({
    brand: 'Northwind',
    questions: [{ id: 'q1', text: 'Is Northwind any good?' }],
  }))
  assert.throws(() => loadConfig(dir), /contains the brand name/)
  rmSync(dir, { recursive: true, force: true })
})

test('duplicate question ids are rejected', () => {
  const dir = tmp()
  writeFileSync(join(dir, 'aeo.config.json'), JSON.stringify({
    brand: 'X',
    questions: [{ id: 'q1', text: 'a' }, { id: 'q1', text: 'b' }],
  }))
  assert.throws(() => loadConfig(dir), /Duplicate question id/)
  rmSync(dir, { recursive: true, force: true })
})

test('a new run starts entirely unrecorded', () => {
  const config = { brand: 'X', vars: { category: 'ads' }, questions: [{ id: 'q1', text: '{{category}}?' }] }
  const run = newRun(config, '2026-12-01', 'chatgpt-logged-out')
  assert.equal(run.results[0].question, 'ads?')
  assert.equal(run.results[0].named, null)
  assert.equal(summarise(run).recorded, 0)
})

test('saveRun refuses to overwrite without force', () => {
  const dir = tmp()
  const run = { date: '2026-12-01', engine: 'e', brand: 'X', results: [] }
  saveRun(dir, run)
  assert.throws(() => saveRun(dir, run), /--force/)
  saveRun(dir, run, { force: true })
  assert.deepEqual(listRuns(dir), ['2026-12-01'])
  rmSync(dir, { recursive: true, force: true })
})

test('summarise counts presence and tallies competitors case-insensitively', () => {
  const run = { date: '2026-12-01', engine: 'e', brand: 'X', results: [
    { id: 'q1', bucket: 'geo', question: 'a', named: true, competitors: ['Acme'], sources: ['directories'] },
    { id: 'q2', bucket: 'geo', question: 'b', named: false, competitors: ['ACME ', 'Beta'], sources: ['directories'] },
    { id: 'q3', bucket: 'geo', question: 'c', named: null, competitors: ['Ignored'], sources: [] },
  ] }
  const s = summarise(run)
  assert.equal(s.total, 3)
  assert.equal(s.recorded, 2, 'an unrecorded question is not counted')
  assert.equal(s.named, 1)
  assert.equal(s.competitors[0].count, 2, 'Acme and "ACME " are one competitor')
  assert.equal(s.competitors.find((c) => c.name === 'Ignored'), undefined)
  assert.deepEqual(s.sources, [['directories', 2]])
})

test('a run with nothing recorded reports as blank rather than 0%', () => {
  const run = { date: '2026-12-01', engine: 'e', brand: 'X', results: [
    { id: 'q1', bucket: 'g', question: 'a', named: null, competitors: [], sources: [] },
  ] }
  assert.match(renderReport(run), /Nothing recorded yet/)
})

test('diff reports gained, lost and new competitors', () => {
  const mk = (named, comps) => ({ date: 'd', engine: 'e', brand: 'X', results: [
    { id: 'q1', bucket: 'g', question: 'a', named: named[0], competitors: comps, sources: [] },
    { id: 'q2', bucket: 'g', question: 'b', named: named[1], competitors: [], sources: [] },
  ] })
  const prev = { ...mk([false, true], ['Acme']), date: '2026-12-01' }
  const curr = { ...mk([true, false], ['Beta']), date: '2026-12-08' }
  const out = renderDiff(prev, curr)
  assert.match(out, /NEWLY NAMED[\s\S]*q1/)
  assert.match(out, /NO LONGER NAMED[\s\S]*q2/)
  assert.match(out, /NEW COMPETITORS[\s\S]*Beta/)
  assert.match(out, /GONE SINCE LAST RUN[\s\S]*Acme/)
  assert.match(out, /0 points/, 'one gained and one lost is no net change')
})

console.log(`\n${passed} passed`)
