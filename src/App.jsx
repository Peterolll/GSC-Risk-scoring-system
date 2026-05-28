import React, { useState } from 'react'
import { RiskConfigProvider } from './context/RiskConfigContext'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import SettingsPanel from './components/SettingsPanel'
import ApiSettings from './components/ApiSettings'
import AddRiskModal from './components/AddRiskModal'

export default function App() {
  const [view, setView] = useState('dashboard')
  const [showAddRisk, setShowAddRisk] = useState(false)
  const [editingRisk, setEditingRisk] = useState(null)

  return (
    <RiskConfigProvider>
      <div className="flex h-screen overflow-hidden bg-gray-950 text-gray-100">
        <Sidebar
          view={view}
          setView={setView}
          onAddRisk={() => { setEditingRisk(null); setShowAddRisk(true) }}
        />
        <main className="flex-1 overflow-auto">
          {view === 'dashboard' && (
            <Dashboard onEditRisk={(risk) => { setEditingRisk(risk); setShowAddRisk(true) }} />
          )}
          {view === 'settings' && <SettingsPanel />}
          {view === 'api' && <ApiSettings />}
        </main>
        {showAddRisk && (
          <AddRiskModal
            risk={editingRisk}
            onClose={() => { setShowAddRisk(false); setEditingRisk(null) }}
          />
        )}
      </div>
    </RiskConfigProvider>
  )
}
