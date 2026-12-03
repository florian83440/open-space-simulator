// Rapport façon PHPUnit (pur) à partir des résultats du harnais : même affichage dans le terminal
// de VS Code (`composer test`) et dans le job « tests-recette » du pipeline.

import type { PhpCase, SuiteResult } from '@/php/harness'

export interface SuiteRun {
  /** Classe de test (`LivraisonTest`). */
  className: string
  cases: PhpCase[]
  result: SuiteResult
}

export interface ReportLine {
  text: string
  cls?: 'ok' | 'err' | 'dim'
}

export interface Report {
  lines: ReportLine[]
  ok: boolean
  total: number
  failed: number
}

export function phpunitReport(runs: readonly SuiteRun[]): Report {
  const lines: ReportLine[] = [{ text: 'PHPUnit 11.5.2 by Sebastian Bergmann and contributors.', cls: 'dim' }, { text: '' }]
  const marks: string[] = []
  const problems: { title: string; detail: string[]; error: boolean }[] = []
  for (const run of runs) {
    run.result.cases.forEach((r, i) => {
      const c = run.cases.find((x) => x.id === r.id) ?? run.cases[i]
      const title = `${run.className}::test_cas_${i + 1}`
      if (r.ok) marks.push('.')
      else if (r.error) {
        marks.push('E')
        problems.push({ title, detail: [r.error, `    ${c?.expr ?? ''}`], error: true })
      } else {
        marks.push('F')
        problems.push({ title, detail: [`Failed asserting that ${r.got} matches expected ${JSON.stringify(c?.expected)}.`, `    ${c?.expr ?? ''}`], error: false })
      }
    })
  }
  const total = marks.length
  if (!total) {
    lines.push({ text: 'No tests executed!', cls: 'dim' })
    return { lines, ok: true, total: 0, failed: 0 }
  }
  for (let i = 0; i < marks.length; i += 60) {
    const chunk = marks.slice(i, i + 60).join('')
    const done = Math.min(i + 60, total)
    lines.push({ text: `${chunk.padEnd(61)}${done} / ${total} (${Math.round((done / total) * 100)}%)` })
  }
  lines.push({ text: '' })
  const failures = problems.filter((p) => !p.error)
  const errors = problems.filter((p) => p.error)
  let n = 0
  for (const [list, label] of [[errors, 'error'], [failures, 'failure']] as const) {
    if (!list.length) continue
    lines.push({ text: `There ${list.length > 1 ? 'were' : 'was'} ${list.length} ${label}${list.length > 1 ? 's' : ''}:`, cls: 'err' })
    lines.push({ text: '' })
    for (const p of list) {
      lines.push({ text: `${++n}) ${p.title}`, cls: 'err' })
      for (const d of p.detail) lines.push({ text: d, cls: d.startsWith('    ') ? 'dim' : 'err' })
      lines.push({ text: '' })
    }
  }
  if (!problems.length) lines.push({ text: `OK (${total} test${total > 1 ? 's' : ''}, ${total} assertion${total > 1 ? 's' : ''})`, cls: 'ok' })
  else {
    lines.push({ text: 'FAILURES!', cls: 'err' })
    const parts = [`Tests: ${total}`, `Assertions: ${total}`]
    if (errors.length) parts.push(`Errors: ${errors.length}`)
    if (failures.length) parts.push(`Failures: ${failures.length}`)
    lines.push({ text: `${parts.join(', ')}.`, cls: 'err' })
  }
  return { lines, ok: !problems.length, total, failed: problems.length }
}
