import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '../common/Logo';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-[#E2E8F0] pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          {/* Brand Info */}
          <div className="lg:col-span-2">
            <Logo size="md" className="mb-4" />
            <p className="text-sm text-[#64748B] leading-relaxed max-w-sm mb-6">
              A comprehensive School ERP SaaS solution powering academic governance, student progress monitoring, and institutional excellence.
            </p>
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
              <span>Production-Grade Architecture • All Services Nominal</span>
            </div>
          </div>

          {/* Quick Navigation */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-4">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-sm text-[#64748B]">
              <li>
                <a href="#hero" className="hover:text-[#17365D] transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-[#17365D] transition-colors">
                  System Modules
                </a>
              </li>
              <li>
                <a href="#portals" className="hover:text-[#17365D] transition-colors">
                  Role Portals
                </a>
              </li>
              <li>
                <a href="#about" className="hover:text-[#17365D] transition-colors">
                  Security Architecture
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-[#17365D] transition-colors">
                  Helpdesk
                </a>
              </li>
            </ul>
          </div>

          {/* User Portals */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-4">
              User Portals
            </h4>
            <ul className="space-y-2.5 text-sm text-[#64748B]">
              <li>
                <Link to="/login?role=principal" className="hover:text-[#17365D] transition-colors">
                  Principal Portal
                </Link>
              </li>
              <li>
                <Link to="/login?role=teacher" className="hover:text-[#17365D] transition-colors">
                  Teacher Portal
                </Link>
              </li>
              <li>
                <Link to="/login?role=student" className="hover:text-[#17365D] transition-colors">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link to="/login?role=parent" className="hover:text-[#17365D] transition-colors">
                  Parent Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Institutional Compliance */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#17365D] mb-4">
              Compliance & Specs
            </h4>
            <ul className="space-y-2.5 text-sm text-[#64748B]">
              <li>PostgreSQL 18 DB</li>
              <li>Django REST Framework</li>
              <li>Tailwind CSS Design System</li>
              <li>Role-Based Access Control</li>
              <li>Zero Credentials Exposed</li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <div>
            © {currentYear} School ERP Management System. All rights reserved.
          </div>
          <div className="flex items-center gap-6">
            <span className="hover:text-[#17365D] transition-colors cursor-pointer">
              Privacy Policy
            </span>
            <span className="hover:text-[#17365D] transition-colors cursor-pointer">
              Terms of Service
            </span>
            <span className="hover:text-[#17365D] transition-colors cursor-pointer">
              System Status
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
