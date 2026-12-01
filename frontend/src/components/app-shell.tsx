"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ROLE_LABELS, roleTone } from "@/lib/types";
import { cn, initials } from "@/lib/utils";

type NavChild = {
  href: string;
  label: string;
};

type NavGroup = {
  key: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  children: NavChild[];
  adminOnly?: boolean;
};

const NAV_GROUPS: NavGroup[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    children: [
      { href: "/sales", label: "Sale" },
      { href: "/planning", label: "Dispatch Schedule (DS)" },
      { href: "/sales-vs-schedule", label: "Sale vs DS" },
      { href: "/stock-vs-schedule", label: "Stock vs DS" },
      { href: "/reports", label: "Reports" },
      { href: "/purchase-rejection-history", label: "Purchase Rejection History" },
    ],
  },
  {
    key: "dispatch",
    label: "Dispatch",
    icon: Truck,
    children: [
      { href: "/dispatch-schedule", label: "Create Dispatch Schedule" },
    ],
  },
  {
    key: "sale",
    label: "Sale",
    icon: ReceiptText,
    children: [
      { href: "/dispatches", label: "Add Sale" },
      { href: "/rejections", label: "Add Unit Rejection" },
      { href: "/purchase-orders", label: "Add PO" },
    ],
  },
  {
    key: "purchase",
    label: "Purchase",
    icon: ShoppingCart,
    children: [
      { href: "/purchases", label: "Add Purchase" },
      { href: "/purchase-planning", label: "Create Purchase Plan" },
      { href: "/purchase-rejections", label: "Add Purchase Rejection" },
    ],
  },
  {
    key: "stock",
    label: "Stock",
    icon: Boxes,
    children: [
      { href: "/stock", label: "Add Stock" },
      { href: "/items", label: "Add Item" },
    ],
  },
  {
    key: "admin",
    label: "Admin",
    icon: ShieldCheck,
    adminOnly: true,
    children: [
      { href: "/units", label: "Add Location" },
      { href: "/users", label: "Add User" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isGroupActive(pathname: string, group: NavGroup): boolean {
  return Boolean(group.href && isActive(pathname, group.href)) ||
    group.children.some(child => isActive(pathname, child.href));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  if (!user) return null;

  const groups = NAV_GROUPS.filter(
    (group) => !group.adminOnly || user.role === "ADMIN",
  );
  const currentGroup = groups.find(group => isGroupActive(pathname, group));
  const current = currentGroup?.children.find((child) =>
    isActive(pathname, child.href),
  );

  return (
    <div className="min-h-screen flex flex-col">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-100 px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-sm">
              <Warehouse className="h-4.5 w-4.5" />
            </span>
            <span>
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                Inventory
              </span>
              <span className="block text-[11px] text-slate-500">
                Stock &amp; Dispatch
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <p className="px-2 pb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Main menu
          </p>
          {groups.map((group) => {
            const Icon = group.icon;
            const groupActive = isGroupActive(pathname, group);
            const open = openGroups[group.key] ?? groupActive;
            return (
              <div key={group.key}>
                {group.href ? (
                  <div className={cn("flex items-center rounded-lg", groupActive ? "text-indigo-700" : "text-slate-700 hover:bg-slate-50")}>
                    <Link
                      href={group.href}
                      aria-current={isActive(pathname, group.href) ? "page" : undefined}
                      onClick={() => {
                        setOpenGroups(state => ({ ...state, [group.key]: true }));
                        setMobileOpen(false);
                      }}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2.5 text-sm font-medium"
                    >
                      <Icon className={cn("h-4.5 w-4.5 shrink-0", groupActive ? "text-indigo-600" : "text-slate-400")} />
                      {group.label}
                    </Link>
                    <button
                      type="button"
                      aria-label={open ? "Collapse Dashboard menu" : "Expand Dashboard menu"}
                      aria-expanded={open}
                      aria-controls={`nav-group-${group.key}`}
                      onClick={() => setOpenGroups(state => ({ ...state, [group.key]: !open }))}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-slate-100"
                    >
                      <ChevronDown className={cn("h-4 w-4 text-slate-400 transition-transform", open && "rotate-180")} />
                    </button>
                  </div>
                ) : <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((state) => ({ ...state, [group.key]: !open }))
                  }
                  aria-expanded={open}
                  aria-controls={`nav-group-${group.key}`}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                    groupActive
                      ? "text-indigo-700"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4.5 w-4.5 shrink-0",
                      groupActive ? "text-indigo-600" : "text-slate-400",
                    )}
                  />
                  <span className="flex-1 text-left">{group.label}</span>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-slate-400 transition-transform",
                      open && "rotate-180",
                    )}
                  />
                </button>}
                {open && (
                  <div
                    id={`nav-group-${group.key}`}
                    className="mt-0.5 ml-[1.4rem] space-y-0.5 border-l border-slate-200 pl-2"
                  >
                    {group.children.map((child) => {
                      const active = isActive(pathname, child.href);
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "block rounded-lg px-3 py-1.5 text-sm transition-colors",
                            active
                              ? "bg-indigo-50 font-medium text-indigo-700"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                          )}
                        >
                          {child.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-2.5 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
              {initials(user.full_name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLogoutConfirm(true)}
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white hover:text-rose-600"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64 flex-1 flex flex-col">
        <header className="print:hidden sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                {currentGroup?.label ?? "Workspace"}
              </p>
              <p className="truncate text-sm font-medium text-slate-700">
                {current?.label ?? currentGroup?.label ?? "Inventory management"}
              </p>
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-sm text-slate-500">{user.full_name}</span>
              <Badge tone={roleTone(user.role)}>
                <ShieldCheck className="h-3 w-3" />
                {ROLE_LABELS[user.role]}
              </Badge>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 sm:hidden">
              {initials(user.full_name)}
            </span>
          </div>
        </header>

        <main className="print:max-w-none print:p-0 flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>

        <footer className="mt-auto border-t border-slate-200 bg-slate-50 py-4 text-center text-xs text-slate-500 flex items-center justify-center gap-2 px-4 sm:px-6 lg:px-8">
          <span>
            Developed and maintained by{" "}
            <a
              href="https://www.jatayues.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 underline hover:text-indigo-500 font-medium"
            >
              JES Electronic Systems Pvt Ltd
            </a>
          </span>
        </footer>
      </div>

      {logoutConfirm && (
        <Modal
          open={logoutConfirm}
          onClose={() => setLogoutConfirm(false)}
          title="Sign out"
          description="Are you sure you want to sign out of Inventory Management System?"
        >
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLogoutConfirm(false)}
            >
              Cancel
            </Button>
            <Button type="button" variant="danger" onClick={logout}>
              Sign out
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
