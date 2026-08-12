import { NavLink, Route, Routes } from 'react-router-dom';
import DashboardPage from './pages/DashboardPage';
import ScheduleBuilderPage from './pages/ScheduleBuilderPage';
import EmployeesPage from './pages/EmployeesPage';
import ChemistryPage from './pages/ChemistryPage';
import ShiftSwapPage from './pages/ShiftSwapPage';
import BroadcastsPage from './pages/BroadcastsPage';

const NAV_LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/schedule', label: 'Schedule Builder' },
  { to: '/employees', label: 'Employees' },
  { to: '/broadcasts', label: 'Broadcast' },
  { to: '/chemistry', label: 'Chemistry' },
  { to: '/shift-swap', label: 'Shift Swap' },
];

function App() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
          <span className="text-lg font-semibold text-slate-900">🌮 Tres Hermanas</span>
          <nav className="flex gap-1 overflow-x-auto" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/schedule" element={<ScheduleBuilderPage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/broadcasts" element={<BroadcastsPage />} />
          <Route path="/chemistry" element={<ChemistryPage />} />
          <Route path="/shift-swap" element={<ShiftSwapPage />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
