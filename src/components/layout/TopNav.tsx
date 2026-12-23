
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
    <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-2 border-b border-campus-divider bg-campus-cream px-4 py-2 sm:gap-4 sm:px-6 min-[1440px]:px-8">

      {/* Left: Mobile menu and home */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-campus-navy transition-colors hover:bg-campus-green-subtle lg:hidden"
          aria-label="Open mobile menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Link to="/" className="text-action shrink-0 text-campus-navy">Home</Link>
        {titles[pathname] && <span className="metadata min-w-0 [overflow-wrap:anywhere]">/ &nbsp; {titles[pathname]}</span>}
      </div>

      {/* Right Controls: Notifications & Profile */}
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">

        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            aria-label="Account menu"
            aria-expanded={profileDropdownOpen}
            onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
            className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-campus-divider bg-white p-1.5 transition-colors hover:bg-campus-green-subtle sm:px-2.5"
          >
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-campus-green-subtle text-sm font-bold text-campus-green-dark">
              {(student?.display_name || student?.full_name)?.charAt(0) || 'S'}
            </div>

            <div className="hidden md:flex flex-col text-left">
              <span className="max-w-56 text-sm lg:max-w-[min(38vw,30rem)] font-semibold leading-tight [overflow-wrap:anywhere]">
                {student?.display_name || student?.full_name || 'Student'}
              </span>

              <span className="metadata mt-0.5 max-w-56 lg:max-w-[min(38vw,30rem)] [overflow-wrap:anywhere]">
                {prefs.hideUsn ? '' : student?.usn}
              </span>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-[#172B3A]/60 hidden sm:block" />
          </button>

          {/* Dropdown Content */}
          {profileDropdownOpen && (
            <div className="absolute right-0 z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-campus-divider bg-white py-2 shadow-dropdown">

              <div className="px-4 py-2.5 border-b border-campus-divider">
                <p className="metadata">
                  Signed in as
                </p>

                <p className="text-sm font-semibold [overflow-wrap:anywhere]">
                  {student?.display_name || student?.full_name || 'Student'}
                </p>

              </div>

              <div className="py-1">
                <Link
                  to="/profile"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-semibold text-campus-navy transition-colors hover:bg-campus-green-subtle"
                >
                  <User className="w-4 h-4 text-[#347653]" />
                  <span>My Student Profile</span>
                </Link>

                <Link
                  to="/services?view=mine"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-semibold text-campus-navy transition-colors hover:bg-campus-green-subtle"
                >
                  <ExternalLink className="w-4 h-4 text-[#172B3A]/60" />
                  <span>Writing bookings</span>
                </Link>

                <Link
                  to="/settings"
                  onClick={() => setProfileDropdownOpen(false)}
                  className="mx-2 flex min-h-11 items-center gap-2.5 rounded-lg px-2 py-2 text-sm font-semibold text-campus-navy transition-colors hover:bg-campus-green-subtle"
                >
                  <Sliders className="w-4 h-4 text-[#172B3A]/60" />
                  <span>Settings</span>
                </Link>
              </div>

              <div className="border-t border-campus-divider pt-1 mt-1">
                <button
                  onClick={signOut}
                  className="mx-2 flex min-h-11 w-[calc(100%-1rem)] items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm font-semibold text-[var(--error)] transition-colors hover:bg-[var(--error-surface)]"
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
