import React, { useState } from 'react'
import { useRiskConfig } from '../context/RiskConfigContext'
import { RotateCcw } from 'lucide-react'
import { DEFAULT_THRESHOLDS, DEFAULT_LIKELIHOOD_WEIGHTS, DEFAULT_RISK_FORMULA } from '../logic/scoring'

const DIM_NAMES = {
  tlc: 'Total Landed Cost',
  penalties: 'Contractual Penalties',
  inventory: 'Inventory Health',
  backlog: 'Backlog Cost',
}
const TIER_LABELS = ['Low → Mod', 'Mod → High', 'High → V.High']

function ThresholdRow({ dim, thresholds, setThresholds }) {
  const tiers = thresholds[dim]
  function updateTier(idx, field, value) {
    const next = tiers.map((t, i) => {
      if (i !== idx) return t
      const num = value === '' ? null : parseFloat(value)
      // Update both the max of this tier and min of next tier
      const updated = { ...t, [field]: num }
      return updated
    })
    // Sync boundaries: pctMax[i] = pctMin[i+1], absMax[i] = absMin[i+1]
    const synced = next.map((t, i) => {
      if (i < next.length - 1) {
        return {
          ...t,
          pctMax: next[i + 1].pctMin,
          absMax: next[i + 1].absMin,
        }
      }
      return t
    })
    setThresholds(prev => ({ ...prev, [dim]: synced }))
  }

  return (
    <div className="mb-4">
      <div className="text-sm font-medium text-gray-200 mb-2">{DIM_NAMES[dim]}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-gray-500 border-b border-gray-800">
              <th className="text-left pb-1.5 pr-3">Boundary</th>
              <th className="text-left pb-1.5 pr-3">% Threshold</th>
              <th className="text-left pb-1.5">$ Threshold</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map(idx => (
              <tr key={idx} className="border-b border-gray-800/50">
                <td className="py-1.5 pr-3 text-gray-400 whitespace-nowrap">{TIER_LABELS[idx]}</td>
                <td className="py-1.5 pr-3">
                  <input
                    type="number" min={0} step={0.5}
                    className="w-24 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-gray-100 focus:outline-none focus:border-blue-500"
                    value={tiers[idx + 1].pctMin ?? ''}
                    onChange={e => {
                      const val = e.target.value === '' ? null : parseFloat(e.target.value)
                      const next = tiers.map((t, i) => {
                        if (i === idx) return { ...t, pctMax: val }
                        if (i === idx + 1) return { ...t, pctMin: val }
                        return t
                      })
                      setThresholds(prev => ({ ...prev, [dim]: next }))
                    }}
                  />
                  <span className="ml-1 text-gray-500">%</span>
                </td>
                <td className="py-1.5">
                  <input
                    type="number" min={0} step={100000}
                    className="w-32 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-gray-100 focus:outline-none focus:border-blue-500"
                    value={tiers[idx + 1].absMin ?? ''}
                    onChange={e => {
                      const val = e.target.value === '' ? null : parseFloat(e.target.value)
                      const next = tiers.map((t, i) => {
                        if (i === idx) return { ...t, absMax: val }
                        if (i === idx + 1) return { ...t, absMin: val }
                        return t
                      })
                      setThresholds(prev => ({ ...prev, [dim]: next }))
                    }}
                  />
                  <span className="ml-1 text-gray-500">$</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function WeightSlider({ label, desc, value, onChange, color }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">{label}</span>
        <span className={`font-mono font-bold ${color}`}>{(value * 100).toFixed(0)}%</span>
      </div>
      {desc && <div className="text-xs text-gray-500">{desc}</div>}
      <input
        type="range" min={0} max={1} step={0.01}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full accent-blue-500"
      />
    </div>
  )
}

export default function SettingsPanel() {
  const {
    thresholds, setThresholds,
    likelihoodWeights, setLikelihoodWeights,
    setRiskFormula,
  } = useRiskConfig()

  const [section, setSection] = useState('thresholds')

  const totalLW = Object.values(likelihoodWeights).reduce((a, b) => a + b, 0)
  const lwOk = Math.abs(totalLW - 1) < 0.001

  function setLW(key, val) {
    setLikelihoodWeights(prev => ({ ...prev, [key]: val }))
  }

  const formulaPreview = 'Impact × 45% + Likelihood × 45% + (Velocity ÷ 4) × (Impact ÷ 4) × 10%'

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white">Scoring Parameters</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            All changes instantly recalculate every risk in your register.
          </p>
        </div>
        <button
          onClick={() => {
            setThresholds(DEFAULT_THRESHOLDS)
            setLikelihoodWeights(DEFAULT_LIKELIHOOD_WEIGHTS)
            setRiskFormula(DEFAULT_RISK_FORMULA)
          }}
          className="flex items-center gap-2 text-xs text-gray-400 hover:text-white border border-gray-700 hover:border-gray-500 rounded-lg px-3 py-2 transition-colors"
        >
          <RotateCcw size={13} />
          Reset Defaults
        </button>
      </div>

      {/* Section tabs */}
      <div className="flex gap-1 border-b border-gray-800 mb-6">
        {[
          { id: 'thresholds', label: 'Impact Thresholds' },
          { id: 'likelihood', label: 'Likelihood Weights' },
          { id: 'formula',    label: 'Risk Score Formula' },
        ].map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              section === id
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Impact thresholds */}
      {section === 'thresholds' && (
        <div>
          <p className="text-xs text-gray-500 mb-4">
            Each boundary separates adjacent scoring levels. Score = MAX(% level, $ level) per dimension.
            Final impact = average of all enabled dimensions.
          </p>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 space-y-2 divide-y divide-gray-800">
            {Object.keys(DIM_NAMES).map(dim => (
              <div key={dim} className="pt-4 first:pt-0">
                <ThresholdRow dim={dim} thresholds={thresholds} setThresholds={setThresholds} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Likelihood weights */}
      {section === 'likelihood' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs text-gray-500">
              Weights must sum to 100%. Formula: L = S·w<sub>s</sub> + H·w<sub>h</sub> + I·w<sub>i</sub> + P·w<sub>p</sub>
            </p>
            <span className={`text-xs font-mono px-2 py-1 rounded ${lwOk ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
              Total: {(totalLW * 100).toFixed(0)}%
            </span>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-5">
            <WeightSlider
              label="Statistical Probability (S)"
              desc="Historical base rate from statistical models"
              value={likelihoodWeights.statistical}
              onChange={v => setLW('statistical', v)}
              color="text-blue-300"
            />
            <WeightSlider
              label="Historical Frequency (H)"
              desc="How often this type of event has occurred"
              value={likelihoodWeights.historical}
              onChange={v => setLW('historical', v)}
              color="text-green-300"
            />
            <WeightSlider
              label="Supply Chain Indicators (I)"
              desc="Current market signals and leading indicators"
              value={likelihoodWeights.indicators}
              onChange={v => setLW('indicators', v)}
              color="text-amber-300"
            />
            <WeightSlider
              label="Predictability & Control (P)"
              desc="Degree of external dependence and forecastability"
              value={likelihoodWeights.predictability}
              onChange={v => setLW('predictability', v)}
              color="text-purple-300"
            />
          </div>
        </div>
      )}

      {/* Risk formula */}
      {section === 'formula' && (
        <div className="space-y-5">
          <div className="bg-blue-950/40 border border-blue-800/40 rounded-xl p-4 text-center">
            <div className="text-xs text-gray-500 mb-1">Current Formula</div>
            <div className="text-lg font-mono text-blue-300">{formulaPreview}</div>
          </div>

          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="grid gap-3 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-gray-800 px-3 py-2">
                <span className="text-gray-300">Impact contribution</span>
                <span className="font-mono font-bold text-amber-300">Impact × 45%</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-gray-800 px-3 py-2">
                <span className="text-gray-300">Likelihood contribution</span>
                <span className="font-mono font-bold text-blue-300">Likelihood × 45%</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-gray-800 px-3 py-2">
                <span className="text-gray-300">Velocity interaction</span>
                <span className="font-mono font-bold text-purple-300">(Velocity ÷ 4) × (Impact ÷ 4) × 10%</span>
              </div>
              <p className="text-xs text-gray-500 pt-2">
                Velocity is normalized against the 1–4 scale and acts as a 10% interaction term with Impact.
                Changes to Impact, Likelihood, or Velocity still recalculate every risk instantly.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
