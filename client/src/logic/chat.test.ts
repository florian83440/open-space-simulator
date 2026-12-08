import { describe, expect, it } from 'vitest'
import { canSeeChat, CHAT_MAX_LEN, cleanChat } from './chat'

describe('chat en ligne', () => {
  it('le canal équipe reste dans son espace', () => {
    const line = { scope: 'equipe' as const, zone: 'a' as const }
    expect(canSeeChat(line, { role: 'ba', team: 'a' })).toBe(true)
    expect(canSeeChat(line, { role: 'ba', team: 'b' })).toBe(false)
    // Le pôle transverse a son propre canal, quelle que soit l'équipe notée.
    expect(canSeeChat(line, { role: 'devops', team: 'a' })).toBe(false)
    expect(canSeeChat({ scope: 'equipe', zone: 'transverse' }, { role: 'admin', team: 'b' })).toBe(true)
  })

  it('le canal entreprise est vu de tous', () => {
    expect(canSeeChat({ scope: 'entreprise', zone: 'a' }, { role: 'qa', team: 'b' })).toBe(true)
    expect(canSeeChat({ scope: 'entreprise', zone: 'transverse' }, { role: 'po', team: 'a' })).toBe(true)
  })

  it('nettoie le texte', () => {
    expect(cleanChat('  salut\n\n  toi\u0007 ')).toBe('salut toi')
    expect(cleanChat('   ')).toBe('')
    expect(cleanChat(null)).toBe('')
    expect(cleanChat('x'.repeat(1000))).toHaveLength(CHAT_MAX_LEN)
  })
})
