/** Turning runs into something you can act on. */

const norm = (s) => String(s).trim().toLowerCase()

export function summarise(run) {
  const recorded = run.results.filter((r) => r.named !== null)
  const named = recorded.filter((r) => r.named === true)

  const competitors = new Map()
  const sources = new Map()
  const buckets = new Map()

  for (const r of recorded) {
    for (const c of r.competitors || []) {
      const key = norm(c)
      if (!competitors.has(key)) competitors.set(key, { name: String(c).trim(), count: 0 })
      competitors.get(key).count++
    }
    for (const s of r.sources || []) {
      sources.set(s, (sources.get(s) || 0) + 1)
    }
    const b = r.bucket || 'uncategorised'
    if (!buckets.has(b)) buckets.set(b, { named: 0, total: 0 })
    const entry = buckets.get(b)
    entry.total++
    if (r.named === true) entry.named++
  }

  return {
    total: run.results.length,
    recorded: recorded.length,
    named: named.length,
    namedIds: named.map((r) => r.id),
    competitors: [...competitors.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    sources: [...sources.entries()].sort((a, b) => b[1] - a[1]),
    buckets: [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0])),
  }
}

function bar(named, total, width = 20) {
  if (total === 0) return ''
  const filled = Math.round((named / total) * width)
  return '#'.repeat(filled) + '-'.repeat(width - filled)
}

export function renderReport(run, { top = 10 } = {}) {
  const s = summarise(run)
  const out = []

  out.push(`AEO run - ${run.brand} - ${run.date}`)
  out.push(`Engine: ${run.engine}`)
  out.push('')

  if (s.recorded === 0) {
    out.push(`Nothing recorded yet. ${s.total} questions are waiting in runs/${run.date}.json.`)
    out.push('Set "named" to true or false on each, and list the brands the answer did name.')
    return out.join('\n')
  }

  const pct = Math.round((s.named / s.recorded) * 100)
  out.push(`PRESENCE: named in ${s.named} of ${s.recorded} answers (${pct}%)  ${bar(s.named, s.recorded)}`)
  if (s.recorded < s.total) out.push(`(${s.total - s.recorded} of ${s.total} questions not yet recorded)`)
  out.push('')

  out.push('By bucket')
  for (const [name, b] of s.buckets) {
    out.push(`  ${name.padEnd(18)} ${String(b.named).padStart(2)} / ${b.total}`)
  }
  out.push('')

  if (s.sources.length) {
    out.push('Where the answers came from')
    for (const [type, count] of s.sources) {
      out.push(`  ${type.padEnd(18)} ${count}`)
    }
    out.push('')
    out.push('A source type is a fix, not a statistic. Websites means your pages are not')
    out.push('extractable. Business profiles means you are missing from the map entirely,')
    out.push('and no amount of website copy will change that one.')
    out.push('')
  }

  if (s.competitors.length) {
    out.push(`Named instead of you (top ${Math.min(top, s.competitors.length)})`)
    for (const c of s.competitors.slice(0, top)) {
      out.push(`  ${String(c.count).padStart(2)}x  ${c.name}`)
    }
    out.push('')
  }

  if (s.named === 0) {
    out.push('Not ranked low. Absent. That is a different problem and it has different fixes.')
  }

  return out.join('\n')
}

export function renderDiff(prev, curr) {
  const a = summarise(prev)
  const b = summarise(curr)
  const out = []

  out.push(`AEO diff - ${curr.brand}`)
  out.push(`${prev.date} -> ${curr.date}`)
  out.push('')

  const pctA = a.recorded ? Math.round((a.named / a.recorded) * 100) : 0
  const pctB = b.recorded ? Math.round((b.named / b.recorded) * 100) : 0
  const delta = pctB - pctA
  const sign = delta > 0 ? `+${delta}` : String(delta)
  out.push(`PRESENCE: ${a.named}/${a.recorded} (${pctA}%) -> ${b.named}/${b.recorded} (${pctB}%)  ${sign} points`)
  out.push('')

  const prevById = new Map(prev.results.map((r) => [r.id, r]))
  const gained = []
  const lost = []
  for (const r of curr.results) {
    const was = prevById.get(r.id)
    if (!was || was.named === null || r.named === null) continue
    if (r.named === true && was.named === false) gained.push(r)
    if (r.named === false && was.named === true) lost.push(r)
  }

  if (gained.length) {
    out.push('NEWLY NAMED')
    for (const r of gained) out.push(`  + ${r.id}  ${r.question}`)
    out.push('')
  }
  if (lost.length) {
    out.push('NO LONGER NAMED')
    for (const r of lost) out.push(`  - ${r.id}  ${r.question}`)
    out.push('')
  }
  if (!gained.length && !lost.length) {
    out.push('No change in which questions name you.')
    out.push('')
  }

  const prevComp = new Map(a.competitors.map((c) => [norm(c.name), c]))
  const currComp = new Map(b.competitors.map((c) => [norm(c.name), c]))
  const appeared = b.competitors.filter((c) => !prevComp.has(norm(c.name)))
  const vanished = a.competitors.filter((c) => !currComp.has(norm(c.name)))

  if (appeared.length) {
    out.push('NEW COMPETITORS')
    for (const c of appeared.slice(0, 10)) out.push(`  + ${c.name} (${c.count}x)`)
    out.push('')
  }
  if (vanished.length) {
    out.push('GONE SINCE LAST RUN')
    for (const c of vanished.slice(0, 10)) out.push(`  - ${c.name}`)
    out.push('')
  }

  out.push('One run is a sample, not a measurement. Two runs that agree are a measurement.')
  return out.join('\n')
}
