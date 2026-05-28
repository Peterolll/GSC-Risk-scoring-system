import React, { useState } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, ReferenceArea, Cell,
} from 'recharts'
import { useRiskConfig } from '../context/RiskConfigContext'

const VELOCITY_LABELS = { 1: 'Slow', 2: 'Gradual', 3: 'Rapid', 4: 'Sudden' }

function bubbleColor(likelihood, impact) {
  const highL = likelihood >= 2.5
  const highI = impact >= 2.5
  if (highL && highI)  return '#ef4444' // Red   — Critical
  if (!highL && highI) return '#f59e0b' // Amber — High impact, low likelihood
  if (highL && !highI) return '#3b82f6' // Blue  — High likelihood, low impact
  return '#22c55e'                       // Green — Low risk
}

function CustomDot(props) {
  const { cx, cy, payload } = props
  if (!payload) return null
  const r = 8 + payload.velocity * 7
  const color = bubbleColor(payload.likelihood, payload.impact)
  return (
    <circle
      cx={cx} cy={cy} r={r}
      fill={color} fillOpacity={0.82}
      stroke="rgba(255,255,255,0.3)" strokeWidth={1.5}
      style={{ cursor: 'pointer' }}
    />
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-lg p-3 shadow-xl text-sm max-w-xs">
      <div className="font-semibold text-white mb-1">{d.name}</div>
      <div className="text-gray-400 text-xs mb-2">{d.category}</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        <span className="text-gray-400">Likelihood</span>
        <span className="text-white font-mono">{d.likelihood?.toFixed(2)}</span>
        <span className="text-gray-400">Impact</span>
        <span className="text-white font-mono">{d.impact?.toFixed(2)}</span>
        <span className="text-gray-400">Velocity</span>
        <span className="text-white font-mono">{d.velocity} — {VELOCITY_LABELS[d.velocity]}</span>
        <span className="text-gray-400">Risk Score</span>
        <span className="text-blue-300 font-mono font-bold">{d.finalScore?.toFixed(2)}</span>
      </div>
      <div className="mt-2 pt-2 border-t border-gray-700 text-xs text-gray-500">Click to view breakdown</div>
    </div>
  )
}

export default function BubbleChart({ onSelectRisk }) {
  const { risks } = useRiskConfig()

  const data = risks.map(r => ({
    x: r.likelihood,
    y: r.impact,
    ...r,
  }))

  return (
    <div className="w-full h-full select-none">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 20, right: 30, bottom: 40, left: 40 }}>
          {/* Quadrant backgrounds */}
          <ReferenceArea x1={1} x2={2.5} y1={2.5} y2={4}   fill="#f59e0b" fillOpacity={0.07} />
          <ReferenceArea x1={2.5} x2={4} y1={2.5} y2={4}   fill="#ef4444" fillOpacity={0.07} />
          <ReferenceArea x1={1} x2={2.5} y1={1}   y2={2.5} fill="#22c55e" fillOpacity={0.07} />
          <ReferenceArea x1={2.5} x2={4} y1={1}   y2={2.5} fill="#3b82f6" fillOpacity={0.07} />

          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />

          <XAxis
            type="number" dataKey="x"
            name="Likelihood"
            domain={[1, 4]}
            ticks={[1, 1.5, 2, 2.5, 3, 3.5, 4]}
            tickFormatter={v => v.toFixed(1)}
            stroke="#6b7280"
            tick={{ fill: '#9ca3af', fontSize: 11 }}
            label={{ value: 'Likelihood →', position: 'insideBottom', offset: -20, fill: '#9ca3af', fontSize: 12 }}
          />
          <YAxis
            type="number" dataKey="y"
            name="Impact"
            domain={[1, 4]}
            ticks={[1, 1.5, 2, 2.5, 3, 3.5, 4]}
            tickFormatter={v => v.toFixed(1)}
            stroke="#6b7280"
            tick={{ fill: '#9ca3af', fontSize: 11 }}
            label={{ value: 'Impact ↑', angle: -90, position: 'insideLeft', offset: 15, fill: '#9ca3af', fontSize: 12 }}
          />

          {/* Quadrant dividers */}
          <ReferenceLine x={2.5} stroke="#4b5563" strokeDasharray="4 2" />
          <ReferenceLine y={2.5} stroke="#4b5563" strokeDasharray="4 2" />

          <Tooltip content={<CustomTooltip />} cursor={false} />

          <Scatter
            data={data}
            shape={<CustomDot />}
            onClick={(d) => onSelectRisk && onSelectRisk(d)}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
