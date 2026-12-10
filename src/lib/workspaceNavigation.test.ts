import { describe, expect, it } from 'vitest'
import { learningNavigation, administrationNavigation, learningPrimary, destinationIsActive } from './workspaceNavigation'

describe('workspace navigation', () => {
  const learner = learningNavigation.flatMap(group => group.items)
  const admin = administrationNavigation.flatMap(group => group.items)
  it('keeps the learner menu to five places without exposing administration', () => {
    expect(learner.map(item => item.href)).toEqual(['/home', '/review', '/courses', '/tutor', '/settings'])
    expect(learner.some(item => item.href.startsWith('/admin'))).toBe(false)
    expect(learningPrimary.map(item => item.href)).toEqual(['/home', '/review', '/courses', '/tutor', '/settings'])
  })
  it('lights the item that contains each screen left out of the menu', () => {
    const owner = (pathname: string) => learner.filter(item => destinationIsActive(pathname, item)).map(item => item.href)
    expect(owner('/explore/pack/123')).toEqual(['/courses'])
    expect(owner('/problem-words')).toEqual(['/review'])
    expect(owner('/history')).toEqual(['/settings'])
    expect(owner('/today')).toEqual(['/home'])
  })
  it('matches nested destinations without matching similarly named siblings', () => {
    const trail = learner.find(item => item.href === '/courses')!
    expect(destinationIsActive('/explore/pack/123', trail)).toBe(true)
    expect(destinationIsActive('/explorer', trail)).toBe(false)
    const review = learner.find(item => item.href === '/review')!
    expect(destinationIsActive('/review', review)).toBe(true)
    const home = learner.find(item => item.href === '/home')!
    expect(destinationIsActive('/review', home)).toBe(false)
  })
  it('selects exactly one admin area for a member details route', () => {
    expect(admin.filter(item => destinationIsActive('/admin/members/123', item)).map(item => item.href)).toEqual(['/admin/members'])
    expect(admin.filter(item => destinationIsActive('/admin', item)).map(item => item.href)).toEqual(['/admin/dashboard'])
  })
})
