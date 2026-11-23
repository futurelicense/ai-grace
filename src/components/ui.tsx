import { useEffect, useRef, type FormEvent, type ReactNode } from 'react'
import type { Fields } from '../domain/types.ts'

export function Badge({ children, tone }: { children: ReactNode; tone?: 'good' | 'warn' }) {
  return <span className={tone ? `badge ${tone}` : 'badge'}>{children}</span>
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid">{children}</div>
}

export function Metric({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <div className="card metric">
      <span className="muted">{label}</span>
      <b>{value}</b>
      <span className="fine muted">{detail}</span>
    </div>
  )
}

export function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (rows.length === 0) return <p className="muted">No records yet.</p>
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Track({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value))
  return (
    <div className="track" aria-hidden="true">
      <span style={{ width: `${width}%` }} />
    </div>
  )
}

export function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [title])
  return (
    <div className="page-title">
      <h1 tabIndex={-1} ref={heading}>
        {title}
      </h1>
      <p className="muted">{subtitle}</p>
    </div>
  )
}

export function Hero({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [title])
  return (
    <div className="hero">
      <Badge>{kicker}</Badge>
      <h1 tabIndex={-1} ref={heading}>
        {title}
      </h1>
      {children}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label>
      {label}
      {children}
    </label>
  )
}

export function TextInput({ name, defaultValue = '', maxLength = 200 }: { name: string; defaultValue?: string; maxLength?: number }) {
  return <input name={name} required defaultValue={defaultValue} maxLength={maxLength} />
}

export function NumberInput({
  name,
  defaultValue,
  min,
  max,
  step = '1',
}: {
  name: string
  defaultValue: number
  min: string
  max: string
  step?: string
}) {
  return <input name={name} type="number" required defaultValue={defaultValue} min={min} max={max} step={step} />
}

export function DateInput({ name, defaultValue, min, max }: { name: string; defaultValue: string; min?: string; max?: string }) {
  return <input name={name} type="date" required defaultValue={defaultValue} min={min} max={max} />
}

export function TextArea({ name, defaultValue = '' }: { name: string; defaultValue?: string }) {
  return <textarea name={name} required maxLength={700} rows={3} defaultValue={defaultValue} />
}

export function SelectInput({ name, defaultValue, options }: { name: string; defaultValue?: string; options: { value: string; label: string }[] }) {
  return (
    <select name={name} defaultValue={defaultValue ?? options[0]?.value}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

export function Form({
  formKey,
  submit,
  onSubmit,
  children,
}: {
  formKey: string
  submit: string
  onSubmit: (fields: Fields) => void
  children: ReactNode
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields: Fields = {}
    for (const [key, value] of new FormData(event.currentTarget)) {
      fields[key] = typeof value === 'string' ? value : ''
    }
    onSubmit(fields)
  }
  return (
    <form key={formKey} autoComplete="off" onSubmit={handleSubmit}>
      {children}
      <button className="btn" type="submit">
        {submit}
      </button>
    </form>
  )
}

export function AltButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="btn alt" type="button" onClick={onClick}>
      {children}
    </button>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="note">{children}</p>
}

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
