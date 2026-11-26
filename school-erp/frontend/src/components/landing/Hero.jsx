import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Users,
  GraduationCap,
  CalendarCheck,
  TrendingUp,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
} from 'lucide-react';
import Button from '../common/Button';
import Card from '../common/Card';

export default function Hero() {
  const scrollToFeatures = (e) => {
    e.preventDefault();
    const element = document.querySelector('#features');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section id="hero" className="relative pt-32 pb-20 md:pt-36 md:pb-28 overflow-hidden">
      {/* Background Subtle Accent */}
      <div className="absolute inset-0 bg-[#F5F7FB] -z-10" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-gradient-to-tr from-[#17365D]/5 via-[#3B82F6]/5 to-transparent blur-3xl rounded-full -z-10 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E2E8F0] shadow-sm mb-6">
            <span className="flex h-2 w-2 rounded-full bg-[#16A34A]" />
            <span className="text-xs font-semibold uppercase tracking-wider text-[#17365D]">
              Next-Generation School ERP 2.0
            </span>
            <span className="text-xs text-[#64748B] font-medium hidden sm:inline">
              • Secure & Role-Based
            </span>
          </div>

          {/* Heading */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#17365D] tracking-tight leading-[1.15] mb-6">
            Smart School Management. <br />
            <span className="text-[#3B82F6]">Simplified.</span>
          </h1>

          {/* Subheading */}
          <p className="text-lg sm:text-xl text-[#64748B] leading-relaxed max-w-2xl mx-auto mb-8 font-normal">
            One unified platform connecting school administrators, teachers, students and parents with ironclad role security and automated workflows.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/login" className="w-full sm:w-auto">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                icon={ArrowRight}
                iconPosition="right"
                className="shadow-md shadow-[#17365D]/20 hover:shadow-lg"
              >
                Get Started
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="lg"
              onClick={scrollToFeatures}
              className="w-full sm:w-auto"
            >
              Explore Features
            </Button>
          </div>

          {/* Trust Highlights */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-[#64748B]">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" /> Role-Based Access Control
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" /> Real PostgreSQL Database
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" /> Enterprise Data Encryption
            </span>
          </div>
        </div>

        {/* Professional SaaS Mockup Visual */}
        <div className="max-w-5xl mx-auto">
          <div className="relative rounded-2xl p-2 sm:p-3 bg-white/80 backdrop-blur-sm border border-[#E2E8F0] shadow-2xl">
            {/* Mockup Frame Header */}
            <div className="bg-[#17365D] text-white rounded-xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                    <GraduationCap className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <div className="text-sm font-bold tracking-tight">Oakridge International Academy</div>
                    <div className="text-[11px] text-white/70">Academic Session 2026-2027 • Central Administration</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#16A34A]/20 text-[#86EFAC] border border-[#16A34A]/30 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#86EFAC]" /> System Live
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/10 text-white/90">
                    PostgreSQL Connected
                  </span>
                </div>
              </div>

              {/* Preview KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
                <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between text-white/70 text-xs mb-1">
                    <span>Total Students</span>
                    <Users className="w-3.5 h-3.5 text-[#3B82F6]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold">1,480</div>
                  <div className="text-[10px] text-[#86EFAC] flex items-center gap-0.5 mt-1">
                    <TrendingUp className="w-3 h-3" /> +4.8% this term
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between text-white/70 text-xs mb-1">
                    <span>Attendance Rate</span>
                    <CalendarCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold">98.4%</div>
                  <div className="text-[10px] text-white/70 mt-1">Recorded Today</div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between text-white/70 text-xs mb-1">
                    <span>Teaching Faculty</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold">92</div>
                  <div className="text-[10px] text-white/70 mt-1">16 Departments</div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm p-3.5 rounded-xl border border-white/10">
                  <div className="flex items-center justify-between text-white/70 text-xs mb-1">
                    <span>Fees Reconciled</span>
                    <Sparkles className="w-3.5 h-3.5 text-[#3B82F6]" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold">96.2%</div>
                  <div className="text-[10px] text-[#86EFAC] mt-1">On Schedule</div>
                </div>
              </div>

              {/* Lower Mockup Content */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white/5 rounded-lg p-3 border border-white/5 text-xs">
                  <div className="text-white/60 text-[11px] mb-1.5 flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-[#3B82F6]" /> Active Timetable Period
                  </div>
                  <div className="font-semibold text-white">Class 10-A • Physics Lab</div>
                  <div className="text-white/70 text-[11px] mt-0.5">Instructor: Dr. Alan Turing • Hall 302</div>
                </div>

                <div className="bg-white/5 rounded-lg p-3 border border-white/5 text-xs">
                  <div className="text-white/60 text-[11px] mb-1.5 flex items-center gap-1.5">
                    <ShieldCheck className="w-3 h-3 text-[#16A34A]" /> Role Boundary Status
                  </div>
                  <div className="font-semibold text-white">4 Distinct Portals Active</div>
                  <div className="text-white/70 text-[11px] mt-0.5">Principal • Teacher • Student • Parent</div>
                </div>

                <div className="bg-white/5 rounded-lg p-3 border border-white/5 text-xs">
                  <div className="text-white/60 text-[11px] mb-1.5 flex items-center gap-1.5">
                    <Layers className="w-3 h-3 text-[#F59E0B]" /> Core Architecture
                  </div>
                  <div className="font-semibold text-white">Django REST + React 19</div>
                  <div className="text-white/70 text-[11px] mt-0.5">16 High-Performance Modules</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
