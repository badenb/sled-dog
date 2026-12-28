// Pure helpers for moving tickets between board columns. Immutable so the UI can
// apply a move optimistically and undo it exactly if the server refuses.
import type { Ticket } from './contract'

export interface Previous { status: Ticket['status'], updatedAt: string }

/** Returns the updated list and what to restore on failure, or null when there is nothing to do. */
export function moveTicket(list: Ticket[], id: string, status: Ticket['status'], now = new Date().toISOString()) {
  const current = list.find(t => t.id === id)
  if (!current || current.status === status) return null
  return {
    list: list.map(t => (t.id === id ? { ...t, status, updatedAt: now } : t)),
    previous: { status: current.status, updatedAt: current.updatedAt } satisfies Previous,
  }
}

export function revertMove(list: Ticket[], id: string, previous: Previous): Ticket[] {
  return list.map(t => (t.id === id ? { ...t, ...previous } : t))
}

/** Newest activity first, so a card you just moved lands at the top of its column. */
export const byRecent = (a: Ticket, b: Ticket) => b.updatedAt.localeCompare(a.updatedAt)

/** The board's columns. Deliberately few and generic: the detail lives in each card's trail and subtasks.
 *  A column only groups statuses; the statuses themselves (and everything that moves them) are unchanged. */
export interface Column {
  key: 'todo' | 'in_progress' | 'review' | 'done'
  label: string
  statuses: readonly Ticket['status'][]
  drop: Ticket['status'] // what a card dropped here becomes
  quiet: Ticket['status'] | null // the status that needs no label on its card
}

export const COLUMNS: readonly Column[] = [
  { key: 'todo', label: 'To do', statuses: ['backlog', 'todo'], drop: 'todo', quiet: 'todo' },
  { key: 'in_progress', label: 'In progress', statuses: ['in_progress'], drop: 'in_progress', quiet: 'in_progress' },
  { key: 'review', label: 'Review', statuses: ['in_review', 'test'], drop: 'in_review', quiet: null }, // always say which
  { key: 'done', label: 'Done', statuses: ['done'], drop: 'done', quiet: 'done' },
]

/** The status a drop should set, or null when the card is already in that column, so a
 *  ticket in test is not knocked back to in review by being dropped where it already is. */
export const dropStatus = (column: Column, current: Ticket['status']) => (column.statuses.includes(current) ? null : column.drop)

/** The label a card needs within its column, or null. Canceled cards sit in their own bar and need none. */
export function cardStatusLabel(status: Ticket['status']) {
  const column = COLUMNS.find(c => c.statuses.includes(status))
  return column && column.quiet !== status ? status.replace('_', ' ') : null
}
