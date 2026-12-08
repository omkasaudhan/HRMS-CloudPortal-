import "./AdminPanel.css";
import { useEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  EMPLOYEES_STORAGE_KEY,
  loadInitialEmployees,
} from "./hrmsData";
import {
  clearAuthSession,
  employeesApi,
  settingsApi,
} from "../../services/hrmsApi";

const SETTINGS_STORAGE_KEY = "hrms_admin_settings";

function loadAdminMeta() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { companyName: "HR System", adminName: "Admin User" };
    const parsed = JSON.parse(raw);
    return {
      companyName: parsed.companyName?.trim() || "HR System",
      adminName: parsed.adminName?.trim() || "Admin User",
    };
  } catch {
    return { companyName: "HR System", adminName: "Admin User" };
  }
}

const NAV_ITEMS = [
  {
    path: "/admin/panel",
    exact: true,
    icon: "📊",
    label: "Dashboard",
    title: "Admin Dashboard",
    subtitle: "Welcome back, Admin! Manage your HR operations efficiently.",
    searchPlaceholder: "Search employees...",
  },
  {
    path: "/admin/panel/employee",
    icon: "👥",
    label: "Employees",
    title: "Manage Employees",
    subtitle: "Add, edit, and organize your workforce across departments.",
    searchPlaceholder: "Search employees...",
  },
  {
    path: "/admin/panel/attendance",
    icon: "📅",
    label: "Attendance",
    title: "Attendance Management",
    subtitle: "Monitor daily check-ins, work hours, and employee leave status.",
    searchPlaceholder: "Search attendance records...",
  },
  {
    path: "/admin/panel/projects",
    icon: "💼",
    label: "Projects",
    title: "Projects Workspace",
    subtitle: "Track project milestones, team allocations, and budgets.",
    searchPlaceholder: "Search projects...",
  },
  {
    path: "/admin/panel/reports",
    icon: "📈",
    label: "Reports",
    title: "HR Reports & Analytics",
    subtitle: "Review attendance trends, payroll breakdowns, and exports.",
    searchPlaceholder: "Filter reports...",
  },
  {
    path: "/admin/panel/settings",
    icon: "⚙️",
    label: "Settings",
    title: "System Settings",
    subtitle: "Configure company profile, work rules, alerts, and security.",
    searchPlaceholder: "Search...",
  },
];

function isNavItemActive(item, pathname) {
  if (item.exact) {
    return pathname === item.path || pathname === `${item.path}/`;
  }
  return pathname.startsWith(item.path);
}

function AdminPanel() {
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [employees, setEmployees] = useState(() => loadInitialEmployees());
  const [adminMeta, setAdminMeta] = useState(() => loadAdminMeta());

  useEffect(() => {
    try {
      localStorage.setItem(EMPLOYEES_STORAGE_KEY, JSON.stringify(employees));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [employees]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateFromBackend() {
      try {
        const [empRes, setRes] = await Promise.all([
          employeesApi.list(),
          settingsApi.get(),
        ]);
        if (cancelled) return;
        if (Array.isArray(empRes?.employees)) {
          setEmployees(empRes.employees);
        }
        if (setRes?.settings) {
          setAdminMeta({
            companyName: setRes.settings.companyName?.trim() || "HR System",
            adminName: setRes.settings.adminName?.trim() || "Admin User",
          });
          try {
            localStorage.setItem(
              SETTINGS_STORAGE_KEY,
              JSON.stringify(setRes.settings),
            );
          } catch {
            // Ignore storage errors
          }
        }
      } catch {
        // Fallback silently to local/seeded state when server is offline
      }
    }

    hydrateFromBackend();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeItem =
    NAV_ITEMS.find((item) => isNavItemActive(item, location.pathname)) ||
    NAV_ITEMS[0];

  const handleNavActivate = (path) => {
    setSearchQuery("");
    navigate(path);
  };

  return (
    <div className="admin-container">
      <aside className={`admin-sidebar ${sidebarOpen ? "open" : "closed"}`}>
        <div className="sidebar-header">
          <h2 title={adminMeta.companyName}>{adminMeta.companyName}</h2>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title="Toggle Sidebar"
            aria-label="Toggle Sidebar"
          >
            ☰
          </button>
        </div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item, location.pathname);
            return (
              <div
                key={item.path}
                role="button"
                tabIndex={0}
                className={`nav-item ${active ? "active" : ""}`}
                onClick={() => handleNavActivate(item.path)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleNavActivate(item.path);
                  }
                }}
              >
                <span className="icon">{item.icon}</span>
                <span className="label">{item.label}</span>
              </div>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <Link
            to="/"
            className="logout-btn"
            onClick={() => clearAuthSession()}
          >
            🚪 <span className="logout-label">Logout</span>
          </Link>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div className="header-left">
            <h1>{activeItem.title}</h1>
            <p>{activeItem.subtitle}</p>
          </div>
          <div className="header-right">
            <div className="search-box-wrap">
              <input
                type="text"
                placeholder={activeItem.searchPlaceholder}
                className="search-box"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
            <div className="admin-profile">
              <img src="https://i.pravatar.cc/150?img=1" alt="Admin" />
              <div className="profile-info">
                <p className="admin-name">{adminMeta.adminName}</p>
                <p className="admin-role">Administrator</p>
              </div>
            </div>
          </div>
        </header>

        <Outlet
          context={{
            searchQuery,
            employees,
            setEmployees,
            onSettingsSaved: (nextMeta) => setAdminMeta(nextMeta),
          }}
        />
      </main>
    </div>
  );
}
export default AdminPanel;