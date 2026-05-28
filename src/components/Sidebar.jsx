import React from 'react'
import { LayoutDashboard, Settings, Key, Plus, AlertTriangle } from 'lucide-react'

const NAV = [
  { id: 'dashboard', label: 'Dashboard',  Icon: LayoutDashboard },
  { id: 'settings',  label: 'Parameters', Icon: Settings },
  { id: 'api',       label: 'AI Config',  Icon: Key },
]

export default function Sidebar({ view, setView, onAddRisk }) {
  return (
    <aside className="w-56 flex-shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col">
      {/* Logo */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center gap-2">
          <AlertTriangle className="text-amber-400" size={20} />
          <div>
            <div className="text-sm font-bold text-white leading-tight">GSC Risk</div>
            <div className="text-xs text-gray-500 leading-tight">Intelligence Dashboard</div>
          </div>
        </div>
      </div>

      {/* Add Risk Button */}
      <div className="p-3 border-b border-gray-800">
        <button
          onClick={onAddRisk}
          className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium py-2 px-3 rounded-md transition-colors"
        >
          <Plus size={15} />
          Add Risk
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-2 space-y-1">
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
              view === id
                ? 'bg-gray-700 text-white'
                : 'text-gray-400 hover:text-white hover:bg-gray-800'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </nav>

      {/* Legend */}
      <div className="p-3 border-t border-gray-800 space-y-1.5">
        <div className="text-xs text-gray-500 font-medium mb-2">QUADRANT KEY</div>
        {[
          { color: 'bg-red-500',    label: 'Critical' },
          { color: 'bg-amber-500',  label: 'High' },
          { color: 'bg-blue-500',   label: 'Moderate' },
          { color: 'bg-green-500',  label: 'Low' },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-2 text-xs text-gray-400">
            <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
            {label}
          </div>
        ))}
        <div className="mt-2 pt-2 border-t border-gray-800 text-xs text-gray-500">
          Bubble size = Velocity
        </div>
      </div>
    </aside>
  )
}
