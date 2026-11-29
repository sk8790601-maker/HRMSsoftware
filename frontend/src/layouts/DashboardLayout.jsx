import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';

export default function DashboardLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className="min-h-screen bg-[#f5f7fb]"><Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} /><div className="lg:pl-[256px]"><Navbar onMenuOpen={() => setMenuOpen(true)} /><main className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-10 lg:py-10"><Outlet /></main></div></div>;
}
