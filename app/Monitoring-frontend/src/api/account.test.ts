import { describe, expect, it } from 'vitest'
import { formatAccountRole } from './account'

describe('formatAccountRole', () => {
  it('formats the current analyst and admin role names', () => {
    expect(formatAccountRole('analyst')).toBe('Analyst')
    expect(formatAccountRole('admin')).toBe('Admin')
  })

  it('leaves unknown role names visible', () => {
    expect(formatAccountRole('custom-role')).toBe('custom-role')
  })
})
