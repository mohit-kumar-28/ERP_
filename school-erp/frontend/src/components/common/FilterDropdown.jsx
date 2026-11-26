import React from 'react';

export default function FilterDropdown({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'All',
  className = '',
  disabled = false,
}) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      {label && (
        <label className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="px-3.5 py-2 text-sm rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B] focus:border-[#17365D] focus:ring-2 focus:ring-[#17365D]/15 outline-none transition-all shadow-xs disabled:bg-[#F8FAFC] disabled:cursor-not-allowed cursor-pointer"
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => {
          const val = typeof opt === 'object' ? opt.value : opt;
          const lbl = typeof opt === 'object' ? opt.label : opt;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
    </div>
  );
}
