import React, { useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  Map,
  Briefcase,
  Users,
  MessageSquareText,
  Compass,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { BrandLogo } from '../ui/BrandLogo';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Level Map', icon: Map },
  { to: '/missions', label: 'Missions', icon: Briefcase },
  { to: '/scenarios', label: 'Client Drills', icon: MessageSquareText },
  { to: '/personas', label: 'Clients', icon: Users },
];

export const AppShell: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { progression } = useAppStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EFE6] text-[#23211E]">
      {/* Floating Kraft Top Navigation Bar */}
      <div className="sticky top-3 z-40 px-4 sm:px-6 pt-3">
        <header className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 rounded-sm bg-[#E3D8C5]/95 backdrop-blur-sm border-2 border-[#23211E] shadow-[4px_5px_0_0_rgba(35,33,30,0.2)] flex items-center justify-between gap-4">
          {/* Left: FieldSpec Brand */}
          <Link to="/" className="hover:opacity-90 transition-opacity shrink-0">
            <BrandLogo subtitle="FIELD DOSSIER SIM" compact />
          </Link>

          {/* Center: Floating Tactile Nav Pills */}
          <nav className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 px-3.5 py-2 rounded-sm text-xs font-bold transition-all border-2 ${
                    isActive
                      ? 'bg-[#FAF6EC] text-[#23211E] border-[#23211E] shadow-[2px_2px_0_0_#23211E]'
                      : 'text-[#3E3A34] hover:bg-[#EDE4D3] hover:text-[#23211E] border-transparent'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Level Stamp + Home Tour + Mobile Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-sm bg-[#215294] border-2 border-[#23211E] text-[#FAF8F2] shadow-[2px_2px_0_0_#23211E]">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="font-mono text-[11px] font-bold">
                LVL {progression?.currentLevel ?? 1}
              </span>
              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-[#FAF8F2] text-[#23211E]">
                {progression?.unlockedMissionIds.length ?? 2} OPEN
              </span>
            </div>

            <Link
              to="/"
              className="hidden sm:inline-flex btn-tactile-secondary py-1.5 px-3"
              title="Back to Landing Tour"
            >
              <Compass className="w-3.5 h-3.5 text-[#2E5E4E]" />
              Tour
            </Link>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation"
              className="md:hidden p-2 rounded-sm bg-[#FAF6EC] border-2 border-[#23211E] text-[#23211E] shadow-[2px_2px_0_0_#23211E]"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Floating Drawer */}
        {mobileOpen && (
          <div className="md:hidden max-w-6xl mx-auto mt-2 p-3 rounded-sm bg-[#E3D8C5] border-2 border-[#23211E] shadow-[4px_5px_0_0_rgba(35,33,30,0.2)] space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-2.5 rounded-sm text-xs font-bold border-2 ${
                      isActive
                        ? 'bg-[#FAF6EC] text-[#23211E] border-[#23211E] shadow-[2px_2px_0_0_#23211E]'
                        : 'bg-[#EDE4D3]/70 text-[#3E3A34] border-[#23211E]/25'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </NavLink>
              ))}
            </div>
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="btn-tactile-secondary w-full"
            >
              <Compass className="w-3.5 h-3.5 text-[#2E5E4E]" />
              Home / Tour
            </Link>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pt-2">
        <Outlet />
      </main>
    </div>
  );
};
