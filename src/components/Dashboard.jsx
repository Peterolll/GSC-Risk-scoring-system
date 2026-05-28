import React, { useState } from 'react'
import BubbleChart from './BubbleChart'
import RiskDetailModal from './RiskDetailModal'
import { useRiskConfig } from '../context/RiskConfigContext'
import { AlertTriangle, TrendingUp, Activity, Shield } from 'lucide-react'

function StatCard({ label, value, sub, Icon, color }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-4">
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon size={18} className="text-white" />
      </div>
      <div>
        <div className="text-2xl font-bold text-white">{value}</div>
        <div className="text-xs text-gray-400">{label}</div>
        {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
      </div>
    </div>
  )
}

export default function Dashboard({ onEditRisk }) {
  const { risks, deleteRisk } = useRiskConfig()
  const [selectedRisk, setSelectedRisk] = useState(null)

  const critical = risks.filter(r => r.likelihood >= 2.5 && r.impact >= 2.5)
  const highVelocity = risks.filter(r => r.velocity >= 3)
  const avgScore = risks.length
    ? (risks.reduce((a, r) => a + r.finalScore, 0) / risks.length).toFixed(2)
    : '—'
  const topRisk = risks.length
    ? risks.reduce((a, b) => a.finalScore > b.finalScore ? a : b)
    : null

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-5 pb-3 border-b border-gray-800">
        <h1 className="text-xl font-bold text-white">Risk Matrix Overview</h1>
        <p className="text-sm text-gray-500 mt-0.5">{risks.length} active risks tracked</p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-3 px-6 py-4 border-b border-gray-800">
        <StatCard label="Critical Risks" value={critical.length}
          sub="High L + High I" Icon={AlertTriangle} color="bg-red-600" />
        <StatCard label="High Velocity" value={highVelocity.length}
          sub="Rapid/Sudden onset" Icon={Activity} color="bg-amber-600" />
        <StatCard label="Avg Risk Score" value={avgScore}
          sub="All risks" Icon={TrendingUp} color="bg-blue-600" />
        <StatCard label="Highest Risk" value={topRisk?.finalScore?.toFixed(2) ?? '—'}
          sub={topRisk?.name?.slice(0, 22) ?? '—'} Icon={Shield} color="bg-purple-600" />
      </div>

      {/* Chart + Table split */}
      <div className="flex flex-1 overflow-hidden">
        {/* Bubble Chart */}
        <div className="flex-1 p-4">
          <BubbleChart
            onSelectRisk={(d) => {
              const risk = risks.find(r => r.id === d.id)
              if (risk) setSelectedRisk(risk)
            }}
          />
        </div>

        {/* Risk Table */}
        <div className="w-80 flex-shrink-0 border-l border-gray-800 overflow-y-auto">
          <div className="sticky top-0 bg-gray-900 px-4 py-3 border-b border-gray-800">
            <span className="text-sm font-semibold text-gray-300">Risk Register</span>
          </div>
          <div className="divide-y divide-gray-800">
            {[...risks]
              .sort((a, b) => b.finalScore - a.finalScore)
              .map(risk => {
                const isCritical = risk.likelihood >= 2.5 && risk.impact >= 2.5
                const isHigh = (!isCritical) && (risk.impact >= 2.5 || risk.likelihood >= 2.5)
                const dot = isCritical ? 'bg-red-500' : isHigh ? 'bg-amber-500' : 'bg-green-500'
                return (
                  <div
                    key={risk.id}
                    className="px-4 py-3 hover:bg-gray-800/60 cursor-pointer group"
                    onClick={() => setSelectedRisk(risk)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${dot}`} />
                        <span className="text-sm text-white truncate">{risk.name}</span>
                      </div>
                      <span className="text-xs font-mono text-blue-300 flex-shrink-0">
                        {risk.finalScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex gap-3 mt-1 ml-4 text-xs text-gray-500">
                      <span>L: {risk.likelihood.toFixed(2)}</span>
                      <span>I: {risk.impact.toFixed(2)}</span>
                      <span>V: {risk.velocity}</span>
                    </div>
                    <div className="flex gap-2 mt-2 ml-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); onEditRisk(risk) }}
                        className="text-xs text-blue-400 hover:text-blue-300"
                      >Edit</button>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteRisk(risk.id) }}
                        className="text-xs text-red-400 hover:text-red-300"
                      >Delete</button>
                    </div>
                  </div>
                )
              })}
          </div>
        </div>
      </div>

      {selectedRisk && (
        <RiskDetailModal
          risk={selectedRisk}
          onClose={() => setSelectedRisk(null)}
          onEdit={() => { onEditRisk(selectedRisk); setSelectedRisk(null) }}
        />
      )}
    </div>
  )
}
