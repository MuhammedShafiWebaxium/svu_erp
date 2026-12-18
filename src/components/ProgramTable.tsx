import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { Popover } from '@animate-ui/react/primitives/radix-ui/popover'
import { ArrowDown, ArrowDownUp, ArrowUp, ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react'
import { DateRangePicker, type CalendarRange } from './ui/DatePicker'
import { Choice } from './ui/Controls'

type Cell = string | number | null
type TableRow = { id: string; cells: Cell[]; dates: CalendarRange }
const emptyRange = { start: '', end: '' }
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export default function ProgramTable({ columns, rows, facets, dateLabel, renderActions, renderCell, renderExtra, emptyMessage }: {
  columns: string[]
  rows: TableRow[]
  facets: string[]
  dateLabel: string
  renderActions: (id: string) => ReactNode
  renderCell?: (id: string, column: string) => ReactNode
  renderExtra?: (id: string) => ReactNode
  emptyMessage: string
}) {
  const [query, setQuery] = useState('')
  const [searchColumn, setSearchColumn] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [range, setRange] = useState(emptyRange)
  const [sort, setSort] = useState<{ index: number; descending: boolean }>()
  const [pageSize, setPageSize] = useState(10)
  const [page, setPage] = useState(1)
  const filterId = useId()
  const activeCount = Object.values(filters).filter(Boolean).length + Number(!!searchColumn)
  const canReset = !!(query || activeCount || range.start || range.end || sort)

  const filtered = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    const activeFacets = Object.entries(filters).filter(([, value]) => value)
      .map(([column, value]) => [columns.indexOf(column), value] as const)
    const result = rows.filter(row => {
      if (range.start && (!row.dates.end || row.dates.end < range.start)) return false
      if (range.end && (!row.dates.start || row.dates.start > range.end)) return false
      if (!activeFacets.every(([index, value]) => String(row.cells[index] ?? '') === value)) return false
      const cells = searchColumn ? [row.cells[Number(searchColumn)]] : row.cells
      const text = cells.join(' ').toLowerCase()
      return words.every(word => text.includes(word))
    })
    if (!sort) return result
    return result.sort((a, b) => {
      const left = a.cells[sort.index]
      const right = b.cells[sort.index]
      if (left == null || right == null) return Number(left == null) - Number(right == null)
      const order = typeof left === 'number' && typeof right === 'number'
        ? left - right : collator.compare(String(left), String(right))
      return sort.descending ? -order : order
    })
  }, [columns, rows, filters, query, range, searchColumn, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const offset = (currentPage - 1) * pageSize
  useEffect(() => { setPage(previous => Math.min(previous, pageCount)) }, [pageCount])

  function reset() {
    setQuery('')
    setSearchColumn('')
    setFilters({})
    setRange(emptyRange)
    setSort(undefined)
    setPage(1)
  }

  return <div className="program-table rounded-2xl border border-line bg-panel">
    <div className="program-table-toolbar">
      <div className="program-table-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" className="ui-field" aria-label={searchColumn ? 'Search ' + columns[Number(searchColumn)] : 'Search all columns'}
          placeholder={searchColumn ? 'Search ' + columns[Number(searchColumn)].toLowerCase() : 'Search by name, code, or keyword'}
          value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker label={dateLabel} value={range} onChange={value => { setRange(value); setPage(1) }} />
        <Popover.Root>
        <Popover.Trigger className="ui-button program-table-filter" type="button">
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters
          {activeCount > 0 && <span className="program-table-count">{activeCount}</span>}
        </Popover.Trigger>
        <Popover.Portal>
        <Popover.Content aria-label="Table filters" align="end" sideOffset={8}
          className="program-table-filter-menu rounded-xl border border-line bg-panel p-4 shadow-lg">
          <div className="grid gap-3">
          <div className="min-w-0">
            <label className="block text-sm font-medium" htmlFor={filterId + '-search'}>Search in</label>
            <Choice id={filterId + '-search'} label="Search in" value={searchColumn || 'all'}
              onValueChange={value => { setSearchColumn(value === 'all' ? '' : value); setPage(1) }}
              options={[{ value: 'all', label: 'All columns' }, ...columns.map((label, index) => ({ label, value: String(index) }))]} />
          </div>
          {facets.map((column, facetIndex) => {
            const index = columns.indexOf(column)
            const options = [...new Set(rows.map(row => String(row.cells[index] ?? '')).filter(Boolean))].sort(collator.compare)
            const id = filterId + '-' + facetIndex
            return <div key={column} className="min-w-0">
              <label className="block text-sm font-medium" htmlFor={id}>{column}</label>
              <Choice id={id} label={column} value={filters[column] ? 'value:' + filters[column] : 'all'}
                onValueChange={value => { setFilters({ ...filters, [column]: value === 'all' ? '' : value.slice(6) }); setPage(1) }}
                options={[{ value: 'all', label: 'All' }, ...options.map(label => ({ label, value: 'value:' + label }))]} />
            </div>
          })}
          </div>
        </Popover.Content>
        </Popover.Portal>
        </Popover.Root>
        {canReset && <button className="program-table-clear" type="button" onClick={reset}>
          <X size={15} aria-hidden="true" /> Reset
        </button>}
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead><tr>
          {columns.map((column, index) => {
            const active = sort?.index === index
            const Icon = active ? (sort.descending ? ArrowDown : ArrowUp) : ArrowDownUp
            return <th key={column} scope="col" className="px-4 py-3"
              aria-sort={active ? (sort.descending ? 'descending' : 'ascending') : undefined}>
              <button type="button" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded hover:underline"
                onClick={() => { setSort({ index, descending: active && !sort.descending }); setPage(1) }}>
                {column}<Icon size={14} className={active ? undefined : 'text-muted'} aria-hidden="true" />
              </button>
            </th>
          })}
          {renderExtra && <th scope="col" className="px-4 py-3">Syllabus file</th>}
          <th scope="col" className="px-5 py-3 text-right">Actions</th>
        </tr></thead>
        <tbody>
          {filtered.slice(offset, offset + pageSize).map(row => <tr key={row.id} className="border-t border-line">
            {row.cells.map((value, index) => <td key={columns[index]} className="px-4 py-3">
              {renderCell?.(row.id, columns[index]) ?? value ?? '—'}
            </td>)}
            {renderExtra && <td className="px-4 py-3">{renderExtra(row.id)}</td>}
            <td className="px-5 py-3"><div className="flex justify-end">{renderActions(row.id)}</div></td>
          </tr>)}
          {!filtered.length && <tr className="border-t border-line">
            <td colSpan={columns.length + (renderExtra ? 2 : 1)} className="px-6 py-12 text-center text-muted">
              {rows.length ? 'No records match your search or filters.' : emptyMessage}
            </td>
          </tr>}
        </tbody>
      </table>
    </div>
    <nav aria-label="Table pagination" className="program-table-footer">
      <p className="text-muted" role="status">
        {filtered.length ? `Showing ${offset + 1}–${Math.min(offset + pageSize, filtered.length)} of ${filtered.length}` : '0 results'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="program-table-page-size flex items-center gap-2 whitespace-nowrap">
          <label htmlFor={filterId + '-size'}>Rows per page</label>
          <Choice id={filterId + '-size'} label="Rows per page" value={String(pageSize)}
            onValueChange={value => { setPageSize(Number(value)); setPage(1) }}
            options={[10, 25, 50].map(size => ({ value: String(size), label: String(size) }))} />
        </div>
        <button type="button" className="ui-button" aria-label="Previous page" disabled={currentPage === 1}
          onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
        <span>Page {currentPage} of {pageCount}</span>
        <button type="button" className="ui-button" aria-label="Next page" disabled={currentPage === pageCount}
          onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
      </div>
    </nav>
  </div>
}
