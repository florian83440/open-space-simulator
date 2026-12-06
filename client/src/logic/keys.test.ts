import { describe, expect, it } from 'vitest'
import { actionFor, DEFAULT_KEYS, keyLabel, keyText, normalizeCode, rebind, withDefaults } from './keys'

describe('touches réaffectables', () => {
  it('les touches par défaut sont toutes différentes', () => {
    expect(new Set(Object.values(DEFAULT_KEYS)).size).toBe(Object.keys(DEFAULT_KEYS).length)
  })

  it('affiche les touches par défaut comme sur un clavier AZERTY', () => {
    expect(['fwd', 'left', 'back', 'right', 'turnLeft', 'interact', 'mute'].map((a) => keyLabel(DEFAULT_KEYS[a as keyof typeof DEFAULT_KEYS]))).toEqual(['Z', 'Q', 'S', 'D', 'A', 'G', 'M'])
    expect(keyLabel('ShiftLeft')).toBe('Maj')
  })

  it('préfère le nom donné par la disposition réelle du clavier', () => {
    expect(keyLabel('KeyW', new Map([['KeyW', 'w']]))).toBe('W')
    expect(keyLabel('KeyW', { KeyW: 'z' })).toBe('Z')
  })

  it('une touche déjà prise est échangée, jamais en double', () => {
    const k = rebind(DEFAULT_KEYS, 'interact', 'KeyE')
    expect(k.interact).toBe('KeyE')
    expect(k.turnRight).toBe('KeyG')
    expect(new Set(Object.values(k)).size).toBe(Object.keys(k).length)
  })

  it('refuse les touches fixes (Échap, 1 à 6, flèches, F1)', () => {
    for (const code of ['Escape', 'Digit3', 'Numpad6', 'ArrowUp', 'F1']) expect(rebind(DEFAULT_KEYS, 'bag', code)).toBe(DEFAULT_KEYS)
    expect(rebind(DEFAULT_KEYS, 'bag', 'Digit7').bag).toBe('Digit7')
  })

  it('Maj, Ctrl et Alt de droite valent ceux de gauche', () => {
    expect(normalizeCode('ShiftRight')).toBe('ShiftLeft')
    expect(normalizeCode('ArrowRight')).toBe('ArrowRight')
    expect(actionFor(DEFAULT_KEYS, 'ShiftRight')).toBe('run')
  })

  it('une sauvegarde abîmée ou incomplète retombe sur des touches valides', () => {
    expect(withDefaults(null)).toEqual(DEFAULT_KEYS)
    expect(withDefaults({ interact: 'KeyF', bag: 42 }).interact).toBe('KeyF')
    const dup = withDefaults({ interact: 'KeyI' })
    expect(new Set(Object.values(dup)).size).toBe(Object.keys(dup).length)
  })

  it('remplace les repères des textes par la touche choisie', () => {
    expect(keyText('appuie sur [[interact]], ou [[inconnu]]', () => 'F')).toBe('appuie sur F, ou [[inconnu]]')
  })
})
