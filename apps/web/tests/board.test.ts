import { describe, expect, it } from 'vitest'
import type { Ticket } from '../shared/contract'
import { byRecent, cardStatusLabel, COLUMNS, dropStatus, moveTicket, revertMove } from '../shared/board'
import { TICKET_STATUSES } from '../shared/contract'

const ticket = (n: number, status: Ticket['status'], updatedAt = '2026-11-20T00:00:00Z'): Ticket => ({
  id: `SD-${n}`, number: n, title: `t${n}`, body: '', status, priority: 'none', assignee: null, createdBy: 'x', createdAt: updatedAt, updatedAt,
})

describe('moveTicket', () => {
  it('moves one ticket and leaves the others and the original list untouched', () => {
    const list = [ticket(1, 'todo'), ticket(2, 'todo')]
    const result = moveTicket(list, 'SD-1', 'in_progress', '2026-11-22T00:00:00Z')!
    expect(result.list.map(t => t.status)).toEqual(['in_progress', 'todo'])
    expect(result.list[0]!.updatedAt).toBe('2026-11-22T00:00:00Z')
    expect(list[0]!.status).toBe('todo') // not mutated
  })
  it('does nothing when dropped on its own column or for an unknown ticket', () => {
    const list = [ticket(1, 'todo')]
    expect(moveTicket(list, 'SD-1', 'todo')).toBeNull()
    expect(moveTicket(list, 'SD-9', 'done')).toBeNull()
  })
  it('restores exactly what was there when the server refuses', () => {
    const list = [ticket(1, 'todo', '2026-11-20T00:00:00Z')]
    const moved = moveTicket(list, 'SD-1', 'done', '2026-11-22T00:00:00Z')!
    expect(revertMove(moved.list, 'SD-1', moved.previous)).toEqual(list)
  })
})

describe('byRecent', () => {
  it('puts the most recently touched ticket first', () => {
    const sorted = [ticket(1, 'todo', '2026-11-20T00:00:00Z'), ticket(2, 'todo', '2026-11-22T00:00:00Z')].sort(byRecent)
    expect(sorted.map(t => t.id)).toEqual(['SD-2', 'SD-1'])
  })
})

describe('board columns', () => {
  const column = (key: string) => COLUMNS.find(c => c.key === key)!

  it('are four, in working order', () => {
    expect(COLUMNS.map(c => c.label)).toEqual(['To do', 'In progress', 'Review', 'Done'])
  })
  it('show every status exactly once, except canceled which has its own bar', () => {
    expect(COLUMNS.flatMap(c => c.statuses).sort()).toEqual(TICKET_STATUSES.filter(s => s !== 'canceled').sort())
  })
  it('drop a card into a status that belongs to the column', () => {
    for (const c of COLUMNS) expect(c.statuses, c.key).toContain(c.drop)
    expect(dropStatus(column('review'), 'in_progress')).toBe('in_review')
    expect(dropStatus(column('todo'), 'done')).toBe('todo')
  })
  it('leave a card alone when dropped where it already is', () => {
    expect(dropStatus(column('review'), 'test')).toBeNull() // not knocked back to in review
    expect(dropStatus(column('todo'), 'backlog')).toBeNull()
    expect(dropStatus(column('done'), 'done')).toBeNull()
  })
  it('label a card only where the column does not say enough', () => {
    expect(TICKET_STATUSES.map(s => [s, cardStatusLabel(s)])).toEqual([
      ['backlog', 'backlog'], ['todo', null], ['in_progress', null],
      ['in_review', 'in review'], ['test', 'test'], ['done', null], ['canceled', null],
    ])
  })
})
