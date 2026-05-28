import React from 'react'
import { X, Edit } from 'lucide-react'
import { useRiskConfig } from '../context/RiskConfigContext'
import { calculateFinalScoreParts, scoreAgainstThresholds } from '../logic/scoring'

const DIM_LABELS = {
  tlc: 'Total Landed Cost',
  penalties: 'Contractual Penalties',
  inventory: 'Inventory Health',
  backlog: 'Backlog Cost',
}
const LIKELIHOOD_LABELS = {
  statistical: 'Statistical Probability',
  historical: 'Historical Frequency',
  indicators: 'Supply Chain Indicators',
  predictability: 'Predictability & Control',
}
const SCORE_LABELS = ['', 'Low', 'Moderate', 'High', 'Very High']
const VELOCITY_LABELS = ['', 'Slow (weeks–months)', 'Gradual (1–4 weeks)', 'Rapid (days–1 week)', 'Sudden (hours–days)']
const SCORE_COLORS = ['', 'text-green-400', 'text-yellow-400', 'text-orange-400', 'text-red-400']

function ScoreChip({ score }) {
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded ${SCORE_COLORS[Math.round(score)] || 'text-gray-400'}`}>
      {SCORE_LABELS[Math.round(score)] || score.toFixed(2)}
    </span>
  )
}

export default function RiskDetailModal({ risk, onClose, onEdit }) {
  const { thresholds, likelihoodWeights, riskFormula } = useRiskConfig()

  const impactDims = ['tlc', 'penalties', 'inventory', 'backlog']
  const likelihoodDims = ['statistical', 'historical', 'indicators', 'predictability']

  const dimScores = impactDims.map(dim => {
    const d = risk.impactData?.[dim]
    if (!d?.enabled) return { dim, score: null }
    const pct = d.pct !== '' && d.pct !== null ? parseFloat(d.pct) : null
    const abs = d.abs !== '' && d.abs !== null ? parseFloat(d.abs) : null
    const score = scoreAgainstThresholds(pct, abs, thresholds[dim])
    return { dim, score, pct, abs }
  })

  const lScores = likelihoodDims.map(dim => ({
    dim,
    score: risk.likelihoodData?.[dim] ?? 1,
    weight: likelihoodWeights[dim],
  }))

  const finalScoreParts = calculateFinalScoreParts(risk.likelihood, risk.impact, risk.velocity, riskFormula)
  const formulaStr = 'Impact × 45% + Likelihood × 45% + (Velocity ÷ 4) × (Impact ÷ 4) × 10%'

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-gray-800">
          <div>
            <h2 className="text-lg font-bold text-white">{risk.name}</h2>
            <div className="flex gap-3 mt-1 text-sm text-gray-400">
              <span className="bg-gray-800 px-2 py-0.5 rounded text-xs">{risk.category}</span>
              <span>Final Score: <span className="text-blue-300 font-bold">{risk.finalScore?.toFixed(3)}</span></span>
            </div>
            {risk.description && (
              <p className="text-sm text-gray-400 mt-2">{risk.description}</p>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={onEdit} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
              <Edit size={16} />
            </button>
            <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Impact breakdown */}
          <section>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">Impact Breakdown (avg of active dims)</h3>
            <div className="space-y-2">
              {dimScores.map(({ dim, score, pct, abs }) => (
                <div key={dim} className={`flex items-center justify-between text-sm rounded-lg px-3 py-2 ${score !== null ? 'bg-gray-800' : 'bg-gray-800/40'}`}>
                  <span className={score !== null ? 'text-gray-200' : 'text-gray-600'}>{DIM_LABELS[dim]}</span>
                  {score !== null ? (
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 font-mono">
                        {pct !== null ? `${pct}%` : '—'} / ${abs !== null ? (abs >= 1e6 ? (abs/1e6).toFixed(1)+'M' : (abs/1e3).toFixed(0)+'k') : '—'}
                      </span>
                      <span className="text-xs text-gray-400">→ max →</span>
                      <ScoreChip score={score} />
                    </div>
                  ) : (
                    <span className="text-xs text-gray-600">Not active</span>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-end">
              <span className="text-sm text-gray-400">Average Impact Score: <span className="text-white font-bold">{risk.impact?.toFixed(3)}</span></span>
            </div>
          </section>

          {/* Likelihood breakdown */}
          <section>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">Likelihood Breakdown (weighted avg)</h3>
            <div className="space-y-2">
              {lScores.map(({ dim, score, weight }) => (
                <div key={dim} className="flex items-center justify-between text-sm bg-gray-800 rounded-lg px-3 py-2">
                  <span className="text-gray-200">{LIKELIHOOD_LABELS[dim]}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">{(weight * 100).toFixed(0)}% weight</span>
                    <span className="text-xs text-gray-400">Score {score}</span>
                    <span className="text-xs text-gray-500 font-mono">→ {(score * weight).toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-end">
              <span className="text-sm text-gray-400">Likelihood Score: <span className="text-white font-bold">{risk.likelihood?.toFixed(3)}</span></span>
            </div>
          </section>

          {/* Velocity */}
          <section>
            <h3 className="text-sm font-semibold text-gray-300 mb-2">Velocity</h3>
            <div className="bg-gray-800 rounded-lg px-3 py-2 flex items-center justify-between text-sm">
              <span className="text-gray-200">Speed of Onset</span>
              <span className="text-gray-300">{risk.velocity} — {VELOCITY_LABELS[risk.velocity]}</span>
            </div>
          </section>

          {/* Final score formula */}
          <section className="bg-blue-950/40 border border-blue-800/40 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-blue-300 mb-2">Final Score Calculation</h3>
            <div className="text-xs font-mono text-gray-400 space-y-1">
              <div>Formula: {formulaStr}</div>
              <div>= ({risk.impact?.toFixed(3)} × 0.45) + ({risk.likelihood?.toFixed(3)} × 0.45) + ({risk.velocity} ÷ 4 × {risk.impact?.toFixed(3)} ÷ 4 × 0.10)</div>
              <div className="text-gray-500">
                = {finalScoreParts.impactComponent.toFixed(3)} + {finalScoreParts.likelihoodComponent.toFixed(3)} + {finalScoreParts.velocityImpactComponent.toFixed(3)}
              </div>
              <div className="text-blue-300 text-sm font-bold mt-2">= {risk.finalScore?.toFixed(3)}</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
