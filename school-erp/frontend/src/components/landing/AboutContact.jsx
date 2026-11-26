import React from 'react';
import { ShieldCheck, Server, Lock, Mail, Phone, MapPin, CheckCircle } from 'lucide-react';
import Card from '../common/Card';

export default function AboutContact() {
  return (
    <>
      {/* About Section */}
      <section id="about" className="py-20 md:py-28 bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F7FB] border border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#17365D] mb-4">
                Institutional Trust & Safety
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-[#17365D] tracking-tight mb-6">
                Engineered for Modern Educational Standards
              </h2>
              <p className="text-base text-[#64748B] leading-relaxed mb-6">
                School ERP provides educational institutions with an enterprise-grade operating system designed from the ground up to uphold the highest standards of data integrity, confidentiality, and operational speed.
              </p>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#1E293B]">Strict Permission Boundaries</h4>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Teachers cannot access unauthorized classes; students and parents have immutable read-only records.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/10 text-[#3B82F6] flex items-center justify-center shrink-0 mt-0.5">
                    <Server className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#1E293B]">PostgreSQL Enterprise Engine</h4>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Production ACID-compliant relational data management capable of scaling to hundreds of thousands of student records.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#17365D]/10 text-[#17365D] flex items-center justify-center shrink-0 mt-0.5">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[#1E293B]">Zero Hardcoded Secrets</h4>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Fully environment-decoupled architecture with CORS protection, CSRF mitigation, and secure token authentication.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Architecture Card */}
            <div className="bg-[#F5F7FB] border border-[#E2E8F0] rounded-2xl p-6 sm:p-8">
              <h3 className="text-lg font-bold text-[#17365D] mb-4">Architecture Highlights</h3>
              <div className="space-y-3">
                {[
                  'React 19 + Vite 8 Single Page App',
                  'Tailwind CSS v4 Modern Theme Tokens',
                  'Django REST Framework Backend (Python 3.12)',
                  'PostgreSQL 18 Direct Integration',
                  '16 Isolated Modular Business Domains',
                  'Multi-Device Responsive Layouts',
                  'Role-Based API Guarding',
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2.5 text-xs font-medium text-[#334155] bg-white p-3 rounded-xl border border-[#E2E8F0]">
                    <CheckCircle className="w-4 h-4 text-[#16A34A] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 md:py-28 bg-[#F5F7FB] border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-semibold uppercase tracking-wider text-[#17365D] mb-4">
              Get in Touch
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#17365D] tracking-tight mb-4">
              Academic Support & Inquiries
            </h2>
            <p className="text-base text-[#64748B]">
              Have questions regarding system deployment or need custom portal onboarding assistance? Reach our central administration desk.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            <Card className="text-center p-6 border border-[#E2E8F0]">
              <div className="w-12 h-12 rounded-xl bg-[#17365D]/5 text-[#17365D] flex items-center justify-center mx-auto mb-4">
                <Mail className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-[#1E293B] mb-1">Email Inquiries</h4>
              <p className="text-xs text-[#64748B] mb-2">Technical and admin desk</p>
              <span className="text-xs font-semibold text-[#17365D]">support@schoolerp.internal</span>
            </Card>

            <Card className="text-center p-6 border border-[#E2E8F0]">
              <div className="w-12 h-12 rounded-xl bg-[#17365D]/5 text-[#17365D] flex items-center justify-center mx-auto mb-4">
                <Phone className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-[#1E293B] mb-1">Administrative Helpdesk</h4>
              <p className="text-xs text-[#64748B] mb-2">Mon - Fri, 8:00 AM - 5:00 PM</p>
              <span className="text-xs font-semibold text-[#17365D]">+91 9472759149</span>
            </Card>

            <Card className="text-center p-6 border border-[#E2E8F0]">
              <div className="w-12 h-12 rounded-xl bg-[#17365D]/5 text-[#17365D] flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-bold text-[#1E293B] mb-1">Campus Headquarters</h4>
              <p className="text-xs text-[#64748B] mb-2">Dipatoli Ranchi</p>
              <span className="text-xs font-semibold text-[#17365D]">Jharkhand, 834009</span>
            </Card>
          </div>
        </div>
      </section>
    </>
  );
}
