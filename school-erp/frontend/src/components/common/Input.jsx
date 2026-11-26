import React from 'react';

export default function Input({
  label,
  id,
  type = 'text',
  placeholder = '',
  value,
  onChange,
  error,
  helperText,
  icon: Icon,
  required = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <div className={`w-full flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wider text-[#1E293B]">
          {label} {required && <span className="text-[#DC2626]">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {Icon && (
          <div className="absolute left-3.5 text-[#64748B] pointer-events-none">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={`
            w-full rounded-xl text-sm transition-all duration-150
            border bg-white text-[#1E293B] placeholder:text-[#94A3B8]
            ${Icon ? 'pl-10' : 'pl-3.5'} pr-3.5 py-2.5
            ${error ? 'border-[#DC2626] focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/20' : 'border-[#E2E8F0] focus:border-[#17365D] focus:ring-2 focus:ring-[#17365D]/15'}
            disabled:bg-[#F8FAFC] disabled:cursor-not-allowed
            outline-none
          `}
          {...props}
        />
      </div>

      {error ? (
        <p className="text-xs text-[#DC2626] font-medium mt-0.5">{error}</p>
      ) : helperText ? (
        <p className="text-xs text-[#64748B] mt-0.5">{helperText}</p>
      ) : null}
    </div>
  );
}
