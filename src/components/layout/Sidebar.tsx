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
        'sticky top-0 z-30 flex h-dvh max-w-full select-none flex-col border-r border-campus-divider bg-white text-campus-navy transition-[width] duration-150 ease-out',
        collapsed ? 'w-20' : 'w-[232px]'
      )}
    >
      {/* Brand Header */}
      <div className="flex min-h-16 shrink-0 items-center justify-between gap-1 border-b border-campus-divider px-3">
        <div className={collapsed ? 'hidden' : 'flex min-w-0 items-center gap-2.5'}>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-campus-green text-white">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="text-base font-bold leading-tight">
                Campus
              </span>
              <span className="metadata">
                Student Network
              </span>
            </div>
          )}
        </div>

        {/* Desktop Collapse Toggle */}
        <button
          onClick={onToggleCollapse}
          className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg text-campus-muted transition-colors hover:bg-campus-green-subtle hover:text-campus-green-dark lg:flex"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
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
                  'group relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm leading-5 transition-colors',
                  isActive
                    ? 'bg-campus-green-subtle font-bold text-campus-green-hover'
                    : 'font-semibold text-campus-navy hover:bg-campus-green-subtle'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-5 w-5 shrink-0 transition-colors',
                      isActive ? 'text-campus-green-hover' : 'text-campus-muted group-hover:text-campus-green-hover'
                    )}
                  />
                  {!collapsed && (
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name}</span>
                  )}
                  {/* Tooltip on hover when collapsed */}
                  {collapsed && (
                    <div className="fixed left-20 ml-2 px-2.5 py-1 bg-[#101311] text-white text-xs font-medium rounded-md pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity z-50 whitespace-nowrap">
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
      <div className="shrink-0 border-t border-campus-divider p-3">
        <NavLink
          to="/profile"
          aria-label="My profile"
          onClick={onCloseMobile}
          className="flex min-h-11 items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-campus-green-subtle"
        >
          <div aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-campus-green-subtle font-bold text-campus-green-dark">
            {(student?.display_name || student?.full_name)?.charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 text-left [overflow-wrap:anywhere]">
              <p className="text-sm font-semibold leading-tight">
                {student?.display_name || student?.full_name || 'Student'}
              </p>
              <p className="metadata mt-1">
                {prefs.hideUsn ? 'My profile' : student?.usn}
              </p>
            </div>
          )}
        </NavLink>
      </div>
    </aside>
  );
};
