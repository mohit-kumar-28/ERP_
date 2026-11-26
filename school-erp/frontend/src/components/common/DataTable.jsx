import React from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import LoadingState from '../dashboard/LoadingState';
import EmptyState from '../dashboard/EmptyState';

export default function DataTable({
  columns = [],
  data = [],
  loading = false,
  emptyTitle = 'No records found',
  emptyMessage = 'No matching records are available right now.',
  emptyAction,
  keyField = 'id',
  sortColumn,
  sortDirection = 'asc',
  onSort,
  onRowClick,
  className = '',
}) {
  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
        <LoadingState message="Fetching records..." />
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8">
        <EmptyState
          title={emptyTitle}
          message={emptyMessage}
          action={emptyAction}
        />
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs ${className}`}>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {columns.map((col, idx) => {
                const isSortable = !!col.sortKey && !!onSort;
                const isSorted = sortColumn === col.sortKey;

                return (
                  <th
                    key={col.key || idx}
                    className={`py-3.5 px-4 select-none ${col.headerClassName || ''} ${
                      isSortable ? 'cursor-pointer hover:text-[#17365D] hover:bg-[#F1F5F9]' : ''
                    }`}
                    onClick={() => isSortable && onSort(col.sortKey)}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.label}</span>
                      {isSortable && (
                        <div className="flex flex-col text-[#94A3B8]">
                          <ChevronUp
                            className={`w-3 h-3 -mb-1 ${
                              isSorted && sortDirection === 'asc' ? 'text-[#17365D] font-bold' : ''
                            }`}
                          />
                          <ChevronDown
                            className={`w-3 h-3 ${
                              isSorted && sortDirection === 'desc' ? 'text-[#17365D] font-bold' : ''
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] text-sm text-[#1E293B]">
            {data.map((row, rowIdx) => (
              <tr
                key={row[keyField] || rowIdx}
                onClick={() => onRowClick && onRowClick(row)}
                className={`transition-colors duration-150 ${
                  onRowClick ? 'cursor-pointer hover:bg-[#F8FAFC]' : 'hover:bg-[#FAFAFA]'
                }`}
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={col.key || colIdx}
                    className={`py-3.5 px-4 align-middle ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row[col.key], row, rowIdx) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
