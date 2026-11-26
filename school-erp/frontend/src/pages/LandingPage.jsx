import React from 'react';
import Navbar from '../components/landing/Navbar';
import Hero from '../components/landing/Hero';
import Features from '../components/landing/Features';
import PortalCards from '../components/landing/PortalCards';
import AboutContact from '../components/landing/AboutContact';
import Footer from '../components/landing/Footer';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#1E293B] flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <Features />
        <PortalCards />
        <AboutContact />
      </main>
      <Footer />
    </div>
  );
}
