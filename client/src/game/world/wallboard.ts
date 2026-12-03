import { TransformNode } from '@/game/babylon'
import { getRole } from '@/data/roles'
import { stageInfo, type Stage } from '@/logic/project'
import type { KanbanColumn, WallScreen } from '@/logic/wallboard'
import { seededRng } from '@/logic/random'
import { TEAM_IDS, ZONES, type TeamId } from '@/data/teams'
import { COL, type Builder } from './builder'
import { TEAM_BOARDS } from './layout'
import { fitText, sign, type Sign } from './signs'

// Management visuel de chaque équipe : le kanban physique (copie du sprint Jira) et l'écran
// mural (lots, pipeline, production), au nord de l'espace de l'équipe. Redessinés quand l'état du
// projet change.

export interface TeamBoard {
  kanban: Sign
  screen: Sign
}

const NOTE_COLOR: Record<string, string> = { story: '#ffe066', task: '#a5d8ff', bug: '#ffa8a8', epic: '#d0bfff' }

/** Dessin du kanban : 4 colonnes, un post-it par ticket du sprint (clé + rôle assigné). */
export function drawKanban(cols: readonly KanbanColumn[]) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#fbfbfa'
    ctx.fillRect(0, 0, w, h)
    const cw = w / cols.length
    ctx.strokeStyle = '#3b4149'
    ctx.lineWidth = 3
    cols.forEach((c, i) => {
      if (i) {
        ctx.beginPath()
        ctx.moveTo(i * cw, h * 0.04)
        ctx.lineTo(i * cw, h * 0.96)
        ctx.stroke()
      }
      ctx.fillStyle = '#22262b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      fitText(ctx, c.label, i * cw + cw / 2, h * 0.035, cw * 0.9, h * 0.075)
      const r = seededRng(11 + i)
      c.notes.forEach((n, k) => {
        const nx = i * cw + cw * (0.06 + (k % 2) * 0.47)
        const ny = h * (0.15 + Math.floor(k / 2) * 0.205)
        const nw = cw * 0.41
        const nh = h * 0.17
        ctx.save()
        ctx.translate(nx + nw / 2, ny + nh / 2)
        ctx.rotate((r() - 0.5) * 0.1)
        ctx.fillStyle = n.urgent ? '#ff6b6b' : NOTE_COLOR[n.type] ?? '#ffe066'
        ctx.fillRect(-nw / 2, -nh / 2, nw, nh)
        ctx.fillStyle = 'rgba(0,0,0,0.7)'
        ctx.textBaseline = 'middle'
        fitText(ctx, n.key, 0, -nh * 0.16, nw * 0.9, Math.round(h * 0.05), 700)
        if (n.assignee) {
          ctx.fillStyle = 'rgba(0,0,0,0.5)'
          fitText(ctx, getRole(n.assignee).court, 0, nh * 0.24, nw * 0.9, Math.round(h * 0.038), 600)
        }
        ctx.restore()
      })
      if (c.more) {
        ctx.fillStyle = '#495057'
        ctx.textBaseline = 'bottom'
        fitText(ctx, `+ ${c.more}`, i * cw + cw / 2, h * 0.985, cw * 0.8, h * 0.05, 600)
      }
    })
  }
}

const STAGE_COLOR: Record<Stage, string> = {
  attente: '#868e96', besoin: '#e8590c', spec: '#9333ea', pret: '#74c0fc', valide: '#1a9e6b', livre: '#2f9e44', incident: '#e03131',
}
const PIPE: Record<string, [string, string]> = {
  succes: ['#2f9e44', 'réussi'], echec: ['#e03131', 'en échec'], 'en-cours': ['#1c7ed6', 'en cours'], manuel: ['#f08c00', 'prêt pour la prod'], 'en-attente': ['#868e96', 'en attente'],
}

/** Dessin de l'écran mural. `blink` (0/1) fait clignoter le bandeau d'alerte. */
export function drawWallScreen(s: WallScreen, blink: boolean, team: TeamId) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const f = 'Segoe UI, Arial, sans-serif'
    ctx.fillStyle = '#10151c'
    ctx.fillRect(0, 0, w, h)
    ctx.textBaseline = 'middle'

    // Bandeau : titre, ou alerte
    const band = h * 0.14
    const alert = s.alert !== 'none'
    ctx.fillStyle = alert ? (blink ? '#e03131' : '#8f1d1d') : '#1b2430'
    ctx.fillRect(0, 0, w, band)
    if (!alert) {
      ctx.fillStyle = ZONES[team].color
      ctx.fillRect(0, band - h * 0.012, w, h * 0.012)
    }
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'left'
    const title = s.alert === 'incident' ? '⚠ ANOMALIE EN PRODUCTION' : s.alert === 'pipeline' ? '⚠ PIPELINE EN ÉCHEC' : `${ZONES[team].nom} · TechShop`
    fitText(ctx, title, w * 0.03, band / 2, w * 0.6, band * 0.5, 700, f)
    ctx.textAlign = 'right'
    ctx.fillStyle = '#ffd43b'
    fitText(ctx, `${s.revenue} pts · +${s.income}/min`, w * 0.97, band / 2, w * 0.35, band * 0.42, 700, f)

    // Lots
    const top = band + h * 0.04
    const rowH = Math.min(h * 0.1, (h * 0.6) / Math.max(1, s.lots.length))
    s.lots.forEach((l, i) => {
      const y = top + i * rowH + rowH / 2
      const color = STAGE_COLOR[l.stage]
      ctx.fillStyle = color
      ctx.fillRect(w * 0.03, y - rowH * 0.35, w * 0.012, rowH * 0.7)
      ctx.textAlign = 'left'
      ctx.fillStyle = '#e9ecef'
      fitText(ctx, `${l.key}  ${l.titre}`, w * 0.055, y, w * 0.55, rowH * 0.5, 600, f)
      ctx.fillStyle = color
      ctx.textAlign = 'right'
      fitText(ctx, stageInfo(l.stage).label, w * 0.97, y, w * 0.36, rowH * 0.48, 700, f)
    })

    // Pied : pipeline et production
    const foot = h * 0.8
    ctx.fillStyle = '#1b2430'
    ctx.fillRect(0, foot, w, h - foot)
    const fy = foot + (h - foot) / 2
    ctx.textAlign = 'left'
    if (s.pipeline) {
      const [c, label] = PIPE[s.pipeline.status] ?? PIPE['en-attente']!
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(w * 0.045, fy, h * 0.03, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#e9ecef'
      fitText(ctx, `Pipeline #${s.pipeline.id} ${label}`, w * 0.08, fy, w * 0.45, (h - foot) * 0.36, 600, f)
    }
    ctx.textAlign = 'right'
    ctx.fillStyle = '#adb5bd'
    fitText(ctx, `En production : ${s.prodHash ?? '—'} · ${s.delivered}/${s.total} lots livrés`, w * 0.97, fy, w * 0.45, (h - foot) * 0.34, 600, f)
  }
}

/** Kanban sur pied et écran mural sur pied de chaque équipe, tournés vers son espace (sud). */
export function buildWallboard(b: Builder): Record<TeamId, TeamBoard> {
  const out = {} as Record<TeamId, TeamBoard>
  for (const team of TEAM_IDS) {
    const pos = TEAM_BOARDS[team]
    const kp = new TransformNode(`kanban-${team}`, b.scene)
    kp.position.set(pos.kanban.x, 0, pos.kanban.z)
    b.box('kbframe', [2.2, 1.25, 0.04], [0, 1.45, 0], COL.alu, kp)
    for (const s of [-1, 1]) {
      b.box('kbleg', [0.04, 2.1, 0.04], [s * 1.05, 1.05, 0], COL.alu, kp)
      b.box('kbfoot', [0.06, 0.04, 0.6], [s * 1.05, 0.02, 0], COL.alu, kp)
    }
    // Bandeau aux couleurs de l'équipe au-dessus du kanban
    b.box('kbband', [2.2, 0.12, 0.05], [0, 2.14, 0], ZONES[team].color, kp)
    const kanban = sign(b, `kanban-${team}`, [2.12, 1.17], [0, 1.45, -0.025], 0, drawKanban([]), { parent: kp, ppm: 300, dynamic: true })

    const sp = new TransformNode(`wallscreen-${team}`, b.scene)
    sp.position.set(pos.screen.x, 0, pos.screen.z)
    b.box('tvpole', [0.08, 1.6, 0.08], [0, 0.8, 0.05], '#2b2f35', sp)
    b.box('tvfoot', [0.7, 0.04, 0.5], [0, 0.02, 0.05], '#2b2f35', sp)
    b.box('tvbezel', [1.72, 1.0, 0.06], [0, 1.62, 0], '#16181b', sp)
    const screen = sign(b, `wallscreen-${team}`, [1.64, 0.92], [0, 1.62, -0.035], 0, (ctx, w, h) => {
      ctx.fillStyle = '#10151c'
      ctx.fillRect(0, 0, w, h)
    }, { parent: sp, ppm: 360, emissive: 0.85, dynamic: true })
    out[team] = { kanban, screen }
  }
  return out
}
