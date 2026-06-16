import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ApplicationForm from './application-form'

describe('ApplicationForm', () => {
  it('renders all 5 field labels', () => {
    render(<ApplicationForm onSubmit={vi.fn()} />)

    expect(screen.getByLabelText('Brand Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Class/Type')).toBeInTheDocument()
    expect(screen.getByLabelText('ABV (%)')).toBeInTheDocument()
    expect(screen.getByLabelText('Net Contents')).toBeInTheDocument()
    expect(screen.getByLabelText('Commodity')).toBeInTheDocument()
  })

  it('calls onSubmit with the correct ApplicationData shape on valid submit', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<ApplicationForm onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Brand Name'), 'Blackwood Reserve')
    await user.type(screen.getByLabelText('Class/Type'), 'Straight Bourbon Whiskey')
    await user.clear(screen.getByLabelText('ABV (%)'))
    await user.type(screen.getByLabelText('ABV (%)'), '45')
    await user.type(screen.getByLabelText('Net Contents'), '750 mL')
    await user.selectOptions(screen.getByLabelText('Commodity'), 'spirits')

    await user.click(screen.getByRole('button', { name: 'Verify Label' }))

    expect(onSubmit).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledWith({
      brand_name: 'Blackwood Reserve',
      class_type: 'Straight Bourbon Whiskey',
      abv: 45,
      net_contents: '750 mL',
      commodity: 'spirits',
    })
  })

  it('commodity select has spirits, wine, and malt options', () => {
    render(<ApplicationForm onSubmit={vi.fn()} />)
    const select = screen.getByLabelText('Commodity')

    expect(screen.getByRole('option', { name: 'spirits' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'wine' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'malt' })).toBeInTheDocument()
    expect(select).toBeInTheDocument()
  })

  it('disabled prop disables the submit button', () => {
    render(<ApplicationForm onSubmit={vi.fn()} disabled />)
    expect(screen.getByRole('button', { name: 'Verify Label' })).toBeDisabled()
  })
})
