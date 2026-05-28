import React, { useState } from 'react'
import { useRiskConfig } from '../context/RiskConfigContext'
import { Eye, EyeOff, Key, CheckCircle } from 'lucide-react'

export default function ApiSettings() {
  const { apiConfig, setApiConfig } = useRiskConfig()
  const [showKey, setShowKey] = useState(false)

  function set(field, value) {
    setApiConfig(prev => ({ ...prev, [field]: value }))
  }

  const isConfigured = !!apiConfig.key

  return (
    <div className="max-w-xl mx-auto p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-purple-900/50 rounded-lg">
          <Key size={18} className="text-purple-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">AI Configuration</h1>
          <p className="text-sm text-gray-500 mt-0.5">Configure the LLM used for natural language risk analysis.</p>
        </div>
      </div>

      {isConfigured && (
        <div className="flex items-center gap-2 bg-green-900/30 border border-green-800/50 rounded-lg px-4 py-3 mb-5 text-sm text-green-300">
          <CheckCircle size={15} />
          API key configured. AI Analysis is ready.
        </div>
      )}

      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
        {/* Provider */}
        <div>
          <label className="block text-xs text-gray-400 mb-2">AI Provider</label>
          <div className="flex gap-2">
            {[
              { id: 'anthropic', label: 'Anthropic (Claude)' },
              { id: 'openai',    label: 'OpenAI (GPT)' },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => set('provider', id)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                  apiConfig.provider === id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* API Key */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">
            {apiConfig.provider === 'anthropic' ? 'Anthropic API Key' : 'OpenAI API Key'}
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 pr-10 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
              value={apiConfig.key}
              onChange={e => set('key', e.target.value)}
              placeholder={apiConfig.provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'}
            />
            <button
              onClick={() => setShowKey(p => !p)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <p className="text-xs text-gray-600 mt-1">Keys are stored only in-memory and never sent anywhere except the API endpoint.</p>
        </div>

        {/* Model */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Model</label>
          <input
            type="text"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            value={apiConfig.model}
            onChange={e => set('model', e.target.value)}
            placeholder={apiConfig.provider === 'anthropic' ? 'claude-sonnet-4-5 (default)' : 'gpt-4o (default)'}
          />
        </div>

        {/* Endpoint override */}
        <div>
          <label className="block text-xs text-gray-400 mb-1">Endpoint URL <span className="text-gray-600">(optional override)</span></label>
          <input
            type="text"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
            value={apiConfig.endpoint}
            onChange={e => set('endpoint', e.target.value)}
            placeholder={
              apiConfig.provider === 'anthropic'
                ? 'https://api.anthropic.com/v1/messages'
                : 'https://api.openai.com/v1/chat/completions'
            }
          />
          <p className="text-xs text-gray-600 mt-1">Leave blank to use the official endpoint. Override for proxies or local deployments.</p>
        </div>
      </div>

      <div className="mt-4 bg-gray-900 border border-gray-800 rounded-xl p-4 text-xs text-gray-500 space-y-1">
        <div className="font-medium text-gray-400">How AI Analysis works</div>
        <div>1. You paste a risk description in the <span className="text-gray-300">AI Analysis</span> tab of the Add Risk modal.</div>
        <div>2. The system sends your text + current scoring thresholds to the LLM.</div>
        <div>3. The LLM returns a structured JSON with impact values, likelihood scores, and velocity.</div>
        <div>4. The form is pre-filled for your review before saving.</div>
      </div>
    </div>
  )
}
