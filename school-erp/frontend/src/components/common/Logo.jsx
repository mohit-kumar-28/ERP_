import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export default function Logo({ size = 'md', className = '', showBadge = true }) {
  const sizeClasses = {
    sm: {
      iconBox: 'w-8 h-8 rounded-lg',
      icon: 'w-4 h-4',
      title: 'text-base font-bold',
      subtitle: 'text-[10px]',
    },
    md: {
      iconBox: 'w-10 h-10 rounded-xl',
      icon: 'w-5 h-5',
      title: 'text-xl font-bold',
      subtitle: 'text-xs',
    },
    lg: {
      iconBox: 'w-12 h-12 rounded-xl',
      icon: 'w-6 h-6',
      title: 'text-2xl font-bold',
      subtitle: 'text-xs',
    },
  }[size] || {
    iconBox: 'w-10 h-10 rounded-xl',
    icon: 'w-5 h-5',
    title: 'text-xl font-bold',
    subtitle: 'text-xs',
  };

  return (
    <Link to="/" className={`inline-flex items-center gap-3 select-none group ${className}`}>
      <div
        className={`${sizeClasses.iconBox} bg-[#17365D] text-white flex items-center justify-center shadow-md shadow-[#17365D]/15 transition-transform duration-200 group-hover:scale-105`}
      >
        <GraduationCap className={sizeClasses.icon} />
      </div>
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5">
          <span className={`tracking-tight text-[#17365D] ${sizeClasses.title}`}>
            School<span className="text-[#3B82F6]">ERP</span>
          </span>
          {showBadge && (
            <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#17365D] bg-[#F5F7FB] border border-[#E2E8F0] rounded">
              SaaS
            </span>
          )}
        </div>
        <span className={`font-medium text-[#64748B] leading-none ${sizeClasses.subtitle}`}>
          Enterprise Academic Suite
        </span>
      </div>
    </Link>
  );
}
