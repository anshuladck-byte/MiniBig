import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home,
  BriefcaseBusiness,
  ShoppingBag,
  PencilLine,
  Utensils,
  Car,
  User,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { usePreferences } from '../../lib/preferences';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
}) => {
  const { prefs } = usePreferences();
  const { student } = useAuth();
  const navItems = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Services', path: '/services', icon: PencilLine },
    { name: 'Tiffin Marketplace', path: '/tiffins', icon: Utensils },
    { name: 'Rides', path: '/rides', icon: Car },
    { name: 'Second-hand market', path: '/resale', icon: ShoppingBag },
    { name: 'Part-time jobs', path: '/jobs', icon: BriefcaseBusiness },
    ...(student?.is_admin ? [{ name: 'Admin', path: '/admin', icon: ShieldCheck }] : []),
    { name: 'About the college', path: '/college', icon: Landmark },
    { name: 'My Profile', path: '/profile', icon: User },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <aside
      className={cn(
        'h-dvh sticky top-0 flex flex-col bg-[#172B3A] text-white transition-all duration-300 z-30 select-none border-r border-[#213D52]',
        collapsed ? 'w-20' : 'w-64'
      )}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-[#213D52]">
        <div className={collapsed ? 'hidden' : 'flex items-center gap-3 overflow-hidden'}>
          <div className="w-9 h-9 rounded-lg bg-[#347653] flex items-center justify-center shrink-0 shadow-sm text-white">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-lg tracking-tight text-white leading-none">
                Campus
              </span>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-[#DDE9D9]/70 mt-0.5">
                Student Network
              </span>
            </div>
          )}
        </div>

        {/* Desktop Collapse Toggle */}
        <button
          onClick={onToggleCollapse}
          className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center text-[#DDE9D9]/70 hover:text-white hover:bg-[#213D52] transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Navigation Links */}
      <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              aria-label={item.name}
              key={item.path}
              to={item.path}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all group relative',
                  isActive
                    ? 'bg-[#347653] text-white shadow-sm'
                    : 'text-[#E2E9E8]/80 hover:bg-[#213D52]/80 hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'w-5 h-5 shrink-0 transition-colors',
                      isActive ? 'text-white' : 'text-[#E2E9E8]/70 group-hover:text-white'
                    )}
                  />
                  {!collapsed && (
                    <span className="truncate flex-1 tracking-tight">{item.name}</span>
                  )}
                  {/* Tooltip on hover when collapsed */}
                  {collapsed && (
                    <div className="fixed left-20 ml-2 px-2.5 py-1 bg-[#101311] text-white text-xs font-medium rounded shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap">
                      {item.name}
                    </div>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Mini Profile Section at Bottom */}
      <div className="p-3 border-t border-[#213D52] bg-[#12222E]/60">
        <NavLink
          to="/profile"
          onClick={onCloseMobile}
          className="flex items-center gap-3 p-2 rounded-lg hover:bg-[#213D52] transition-colors group"
        >
          <div aria-hidden="true" className="w-9 h-9 shrink-0 rounded-full bg-[#213D52] flex items-center justify-center font-bold">
            {(student?.display_name || student?.full_name)?.charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="overflow-hidden flex-1 text-left">
              <p className="text-sm font-semibold text-white truncate leading-none">
                {student?.display_name || student?.full_name || 'Student'}
              </p>
              <p className="text-xs text-[#E2E9E8]/70 truncate mt-1">
                {prefs.hideUsn ? 'My profile' : student?.usn}
              </p>
            </div>
          )}
        </NavLink>
      </div>
    </aside>
  );
};
