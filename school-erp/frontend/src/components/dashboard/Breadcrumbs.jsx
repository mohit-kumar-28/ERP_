import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

export default function Breadcrumbs({ items = [] }) {
  if (!items || items.length === 0) return null;

  return (
    <nav className="flex items-center gap-1.5 text-xs text-[#64748B] mb-4 select-none" aria-label="Breadcrumb">
      <Link to="/" className="hover:text-[#17365D] transition-colors flex items-center gap-1">
        <Home className="w-3.5 h-3.5" />
      </Link>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={index}>
            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
            {isLast || !item.href ? (
              <span className="font-semibold text-[#1E293B] truncate max-w-[200px]">{item.label}</span>
            ) : (
              <Link to={item.href} className="hover:text-[#17365D] transition-colors truncate max-w-[200px]">
                {item.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
