import React, { useState, useEffect } from 'react'
import { X, Wand2, PenLine, Loader2, AlertCircle } from 'lucide-react'
import { useRiskConfig } from '../context/RiskConfigContext'
import { scoreAgainstThresholds, calculateImpact, calculateLikelihood, calculateFinalScore } from '../logic/scoring'

const DIM_LABELS = {
  tlc:       { label: 'Total Landed Cost (TLC)',   pctLabel: '% Increase in Landed Cost', absLabel: '$ TLC Increase' },
  penalties: { label: 'Contractual Penalties',     pctLabel: '% of Contract Value',       absLabel: '$ Penalty Amount' },
  inventory: { label: 'Inventory Health',          pctLabel: 'DOI Variance %',            absLabel: '$ Inventory at Risk' },
  backlog:   { label: 'Backlog Cost',              pctLabel: '% Order Cancellation Rate', absLabel: '$ Cumulative Delay Cost' },
}
const LIKELIHOOD_DIMS = [
  { key: 'statistical',    label: 'S — Statistical Probability', desc: '1=Rare  2=Unlikely  3=Possible  4=Probable' },
  { key: 'historical',     label: 'H — Historical Frequency',    desc: '1=Never  2=Rarely  3=Sometimes  4=Often' },
  { key: 'indicators',     label: 'I — Supply Chain Indicators', desc: '1=Stable  2=Mild signals  3=Moderate  4=Severe' },
  { key: 'predictability', label: 'P — Predictability & Control',desc: '1=Fully controllable  4=Unpredictable/External' },
]
const VELOCITY_DESC = ['', 'Slow (weeks–months)', 'Gradual (1–4 weeks)', 'Rapid (days–1 week)', 'Sudden (hours–days)']

const BLANK_IMPACT = {
  tlc:       { enabled: false, pct: '', abs: '' },
  penalties: { enabled: false, pct: '', abs: '' },
  inventory: { enabled: false, pct: '', abs: '' },
  backlog:   { enabled: false, pct: '', abs: '' },
}
const BLANK_LIKELIHOOD = { statistical: 2, historical: 2, indicators: 2, predictability: 2 }

function buildPrompt(text, thresholds, likelihoodWeights) {
  return `You are a supply chain risk analyst. Parse the following risk description and return ONLY a valid JSON object (no markdown, no prose) matching this exact schema:

{
  "name": "<concise risk name>",
  "description": "<one-sentence summary>",
  "category": "<one of: Logistics, Supply, Cost, Quality, Geopolitical, Other>",
  "impactData": {
    "tlc":       { "enabled": <bool>, "pct": <number|null>, "abs": <number|null> },
    "penalties": { "enabled": <bool>, "pct": <number|null>, "abs": <number|null> },
    "inventory": { "enabled": <bool>, "pct": <number|null>, "abs": <number|null> },
    "backlog":   { "enabled": <bool>, "pct": <number|null>, "abs": <number|null> }
  },
  "likelihoodData": {
    "statistical": <1-4>,
    "historical": <1-4>,
    "indicators": <1-4>,
    "predictability": <1-4>
  },
  "velocity": <1-4>
}

Scoring guide:
- TLC thresholds (pct): Low<${thresholds.tlc[0].pctMax}%, Moderate ${thresholds.tlc[0].pctMax}-${thresholds.tlc[1].pctMax}%, High ${thresholds.tlc[1].pctMax}-${thresholds.tlc[2].pctMax}%, VeryHigh>${thresholds.tlc[2].pctMax}%
- Likelihood weights: Statistical ${(likelihoodWeights.statistical*100).toFixed(0)}%, Historical ${(likelihoodWeights.historical*100).toFixed(0)}%, Indicators ${(likelihoodWeights.indicators*100).toFixed(0)}%, Predictability ${(likelihoodWeights.predictability*100).toFixed(0)}%
- Velocity: 1=Slow, 2=Gradual, 3=Rapid, 4=Sudden

Risk description:
"${text}"

Return ONLY the JSON object.`
}

async function callLLM(text, apiConfig, thresholds, likelihoodWeights) {
  const prompt = buildPrompt(text, thresholds, likelihoodWeights)
  const { provider, key, endpoint, model } = apiConfig

  if (!key) throw new Error('API key not set. Configure it in AI Config.')

  const base = window.location.origin
  console.debug('[callLLM] provider:', provider, 'base:', base, 'endpoint override:', endpoint)

  if (provider === 'anthropic') {
    const url = endpoint || 'https://api.anthropic.com/v1/messages'
    const modelId = model || 'claude-sonnet-4-5'
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    const text = await res.text()
    console.debug('[Anthropic raw response]', text)
    const data = JSON.parse(text)
    if (!res.ok) throw new Error(data?.error?.message || `Anthropic API error ${res.status}`)
    return data.content?.[0]?.text
  } else {
    const url = endpoint || 'https://api.openai.com/v1/chat/completions'
    const modelId = model || 'gpt-4o'
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1024,
      }),
    })
    const text = await res.text()
    console.debug('[OpenAI raw response]', text)
    const data = JSON.parse(text)
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API error ${res.status}`)
    return data.choices?.[0]?.message?.content
  }
}

export default function AddRiskModal({ risk, onClose }) {
  const { thresholds, likelihoodWeights, riskFormula, apiConfig, addRisk, updateRisk } = useRiskConfig()
  const isEdit = !!risk

  const [tab, setTab] = useState('manual')
  const [aiText, setAiText] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState(null)

  const [name, setName] = useState(risk?.name || '')
  const [description, setDescription] = useState(risk?.description || '')
  const [category, setCategory] = useState(risk?.category || 'Logistics')
  const [impactData, setImpactData] = useState(risk?.impactData || BLANK_IMPACT)
  const [likelihoodData, setLikelihoodData] = useState(risk?.likelihoodData || BLANK_LIKELIHOOD)
  const [velocity, setVelocity] = useState(risk?.velocity || 2)

  // Live preview scores
  const impact = calculateImpact(impactData, thresholds)
  const likelihood = calculateLikelihood(likelihoodData, likelihoodWeights)
  const finalScore = calculateFinalScore(likelihood, impact, velocity, riskFormula)

  function updateImpactField(dim, field, value) {
    setImpactData(prev => ({ ...prev, [dim]: { ...prev[dim], [field]: value } }))
  }

  async function handleAiAnalyze() {
    if (!aiText.trim()) return
    setAiLoading(true)
    setAiError(null)
    try {
      const raw = await callLLM(aiText, apiConfig, thresholds, likelihoodWeights)
      if (!raw) throw new Error('Empty response from API. Check your API key and model name.')
      console.debug('[AI raw response]', raw)

      // Extract the first {...} block regardless of surrounding prose or code fences
      const match = raw.match(/\{[\s\S]*\}/)
      if (!match) throw new Error(`No JSON found in AI response. Raw: ${raw.slice(0, 200)}`)
      const json = JSON.parse(match[0])
      if (json.name) setName(json.name)
      if (json.description) setDescription(json.description)
      if (json.category) setCategory(json.category)
      if (json.impactData) setImpactData({ ...BLANK_IMPACT, ...json.impactData })
      if (json.likelihoodData) setLikelihoodData({ ...BLANK_LIKELIHOOD, ...json.likelihoodData })
      if (json.velocity) setVelocity(json.velocity)
      setTab('manual')
    } catch (e) {
      console.error('[AI error]', e)
      setAiError(e.message)
    } finally {
      setAiLoading(false)
    }
  }

  function handleSave() {
    if (!name.trim()) return
    const riskPayload = { name, description, category, impactData, likelihoodData, velocity }
    if (isEdit) updateRisk(risk.id, riskPayload)
    else addRisk(riskPayload)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <h2 className="text-base font-bold text-white">{isEdit ? 'Edit Risk' : 'Add New Risk'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-800">
          {[
            { id: 'manual', label: 'Manual Entry', Icon: PenLine },
            { id: 'ai', label: 'AI Analysis', Icon: Wand2 },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2 ${
                tab === id
                  ? 'border-blue-500 text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-5">
          {/* AI Tab */}
          {tab === 'ai' && (
            <div className="space-y-3">
              <p className="text-xs text-gray-500">
                Describe the risk in plain language. The AI will extract impact dimensions, likelihood scores, and velocity.
              </p>
              <textarea
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-sm text-gray-100 resize-none focus:outline-none focus:border-blue-500"
                rows={5}
                placeholder='e.g. "Port of Shanghai congestion is increasing. Expected delays of 10-14 days. This impacts 15% of our TLC for the X-Series line, approximately $8M."'
                value={aiText}
                onChange={e => setAiText(e.target.value)}
              />
              {aiError && (
                <div className="flex items-start gap-2 bg-red-950/50 border border-red-800 rounded-lg p-3 text-sm text-red-300">
                  <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                  <span>{aiError}</span>
                </div>
              )}
              <button
                onClick={handleAiAnalyze}
                disabled={aiLoading || !aiText.trim()}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium py-2 px-4 rounded-lg transition-colors"
              >
                {aiLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                {aiLoading ? 'Analyzing…' : 'Analyze & Pre-fill'}
              </button>
              <p className="text-xs text-gray-600">Results will pre-fill the Manual Entry form for your review.</p>
            </div>
          )}

          {/* Manual Tab */}
          {tab === 'manual' && (
            <div className="space-y-5">
              {/* Basic info */}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-gray-400 mb-1">Risk Name *</label>
                  <input
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Port of Shanghai Congestion"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Category</label>
                  <select
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    {['Logistics', 'Supply', 'Cost', 'Quality', 'Geopolitical', 'Other'].map(c => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Description</label>
                  <input
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Brief summary…"
                  />
                </div>
              </div>

              {/* Impact dimensions */}
              <div>
                <div className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wide">Impact Dimensions</div>
                <div className="space-y-2">
                  {Object.entries(DIM_LABELS).map(([dim, meta]) => {
                    const d = impactData[dim]
                    const score = d.enabled
                      ? scoreAgainstThresholds(
                          d.pct !== '' && d.pct !== null ? parseFloat(d.pct) : null,
                          d.abs !== '' && d.abs !== null ? parseFloat(d.abs) : null,
                          thresholds[dim]
                        )
                      : null
                    const scoreColors = ['', 'text-green-400', 'text-yellow-400', 'text-orange-400', 'text-red-400']
                    const scoreLabels = ['', 'Low', 'Moderate', 'High', 'Very High']
                    return (
                      <div key={dim} className={`rounded-lg border transition-colors ${d.enabled ? 'border-gray-600 bg-gray-800' : 'border-gray-800 bg-gray-800/40'}`}>
                        <div className="flex items-center gap-3 px-3 py-2">
                          <input
                            type="checkbox"
                            checked={d.enabled}
                            onChange={e => updateImpactField(dim, 'enabled', e.target.checked)}
                            className="accent-blue-500"
                          />
                          <span className={`text-sm flex-1 ${d.enabled ? 'text-white' : 'text-gray-500'}`}>{meta.label}</span>
                          {score !== null && (
                            <span className={`text-xs font-bold ${scoreColors[score]}`}>
                              Score: {score} ({scoreLabels[score]})
                            </span>
                          )}
                        </div>
                        {d.enabled && (
                          <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                            <div>
                              <label className="block text-xs text-gray-500 mb-1">{meta.pctLabel} (%)</label>
                              <input
                                type="number" min={0} step={0.1}
                                className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                                value={d.pct}
                                onChange={e => updateImpactField(dim, 'pct', e.target.value)}
                                placeholder="0"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-gray-500 mb-1">{meta.absLabel} ($)</label>
                              <input
                                type="number" min={0} step={1000}
                                className="w-full bg-gray-700 border border-gray-600 rounded px-2 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                                value={d.abs}
                                onChange={e => updateImpactField(dim, 'abs', e.target.value)}
                                placeholder="0"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Likelihood */}
              <div>
                <div className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wide">Likelihood Components</div>
                <div className="space-y-2">
                  {LIKELIHOOD_DIMS.map(({ key, label, desc }) => (
                    <div key={key} className="bg-gray-800 rounded-lg px-3 py-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm text-white">{label}</span>
                        <span className="text-xs text-gray-500 font-mono">
                          {(likelihoodWeights[key] * 100).toFixed(0)}% weight
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 mb-2">{desc}</div>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4].map(v => (
                          <button
                            key={v}
                            onClick={() => setLikelihoodData(p => ({ ...p, [key]: v }))}
                            className={`flex-1 py-1 rounded text-xs font-bold transition-colors ${
                              likelihoodData[key] === v
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-700 text-gray-400 hover:bg-gray-600 hover:text-white'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Velocity */}
              <div>
                <div className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wide">Velocity (Speed of Onset)</div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map(v => (
                    <button
                      key={v}
                      onClick={() => setVelocity(v)}
                      className={`py-2 px-1 rounded-lg text-xs font-medium transition-colors text-center ${
                        velocity === v
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-800 border border-gray-700 text-gray-400 hover:border-gray-500 hover:text-white'
                      }`}
                    >
                      <div className="font-bold">{v}</div>
                      <div className="text-xs opacity-70 mt-0.5">{VELOCITY_DESC[v].split(' ')[0]}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer with live score preview */}
        <div className="sticky bottom-0 bg-gray-900 border-t border-gray-800 px-5 py-4 flex items-center justify-between">
          <div className="flex gap-4 text-xs text-gray-400">
            <span>L: <span className="text-white font-mono">{likelihood.toFixed(2)}</span></span>
            <span>I: <span className="text-white font-mono">{impact.toFixed(2)}</span></span>
            <span>V: <span className="text-white font-mono">{velocity}</span></span>
            <span>Score: <span className="text-blue-300 font-mono font-bold">{finalScore.toFixed(3)}</span></span>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-400 hover:text-white transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!name.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
            >
              {isEdit ? 'Update Risk' : 'Add Risk'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
