
import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  ChevronDown,
  User,
  Sliders,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../lib/preferences';
import { Link, useLocation } from 'react-router-dom';

interface TopNavProps {
  onOpenMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenMobileMenu }) => {
  const { pathname } = useLocation();
  const { prefs } = usePreferences();
  const titles: Record<string, string> = {
    '/admin': 'Admin', '/services': 'Services', '/tiffins': 'Tiffins', '/rides': 'Rides', '/jobs': 'Part-time jobs', '/resale': 'Second-hand market', '/profile': 'My profile', '/settings': 'Settings'
  };
  const { student, signOut } = useAuth();

  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setProfileDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () =>
      document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="sticky top-0 z-20 h-16 bg-[#F5F0E4]/95 backdrop-blur-md border-b border-[#EDE4D4] px-4 sm:px-8 flex items-center justify-between gap-4 transition-colors">

      {/* Left: Mobile menu and home */}
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-[#172B3A] hover:bg-[#EDE4D4] transition-colors"
          aria-label="Open mobile menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/" className="font-semibold text-[#172B3A] hover:underline">Home</Link>
        {titles[pathname] && <span className="text-sm text-campus-navy/70">/ &nbsp; {titles[pathname]}</span>}
      </div>

      {/* Right Controls: Notifications & Profile */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">

        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            aria-label="Account menu"
            aria-expanded={profileDropdownOpen}
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#EDE4D4] transition-colors shadow-xs"
          >
            <div className="w-7 h-7 rounded-full bg-[#EAF3ED] text-[#235037] flex items-center justify-center text-xs font-bold">
              {(student?.display_name || student?.full_name)?.charAt(0) || 'S'}
            </div>

            <div className="hidden md:flex flex-col text-left">
              <span className="max-w-48 truncate text-xs font-bold text-[#101311] leading-tight">
                {student?.display_name || student?.full_name || 'Student'}
              </span>

              <span className="text-[10px] text-[#172B3A]/70 mt-0.5">
                {prefs.hideUsn ? '' : student?.usn}
              </span>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-[#172B3A]/60 hidden sm:block" />
          </button>

          {/* Dropdown Content */}
          {profileDropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl border border-[#EDE4D4] shadow-dropdown py-2 z-50 animate-in fade-in zoom-in-95">

              <div className="px-4 py-2.5 border-b border-[#EDE4D4]/60">
                <p className="text-xs text-[#172B3A]/60 font-medium">
                  Signed in as
                </p>

                <p className="text-sm font-bold text-[#101311] truncate">
                  {student?.display_name || student?.full_name || 'Student'}
                </p>

              </div>

              <div className="py-1">
                <Link
                  to="/profile"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#101311] hover:bg-[#FAF8F2] transition-colors"
                >
                  <User className="w-4 h-4 text-[#347653]" />
                  <span>My Student Profile</span>
                </Link>

                <Link
                  to="/services?view=mine"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#101311] hover:bg-[#FAF8F2] transition-colors"
                >
                  <ExternalLink className="w-4 h-4 text-[#172B3A]/60" />
                  <span>Writing bookings</span>
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#101311] hover:bg-[#FAF8F2] transition-colors"
                >
                  <Sliders className="w-4 h-4 text-[#172B3A]/60" />
                  <span>Settings</span>
                </Link>
              </div>

              <div className="border-t border-[#EDE4D4]/60 pt-1 mt-1">
                <button
                  onClick={signOut}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors text-left"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
