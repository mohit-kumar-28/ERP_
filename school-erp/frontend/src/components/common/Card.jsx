import React from 'react';

export default function Card({
  children,
  className = '',
  hoverEffect = false,
  bordered = true,
  padding = 'p-6',
  ...props
}) {
  return (
    <div
      className={`
        bg-white rounded-2xl
        ${bordered ? 'border border-[#E2E8F0]' : ''}
        ${hoverEffect ? 'transition-all duration-200 hover:shadow-lg hover:border-[#CBD5E1] hover:-translate-y-0.5' : 'shadow-sm'}
        ${padding}
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}
