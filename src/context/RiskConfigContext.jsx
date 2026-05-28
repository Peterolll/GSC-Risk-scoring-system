import React, { createContext, useContext, useState, useCallback } from 'react'
import {
  DEFAULT_THRESHOLDS,
  DEFAULT_LIKELIHOOD_WEIGHTS,
  DEFAULT_RISK_FORMULA,
  recalculateAll,
  recalculateRisk,
} from '../logic/scoring'

const RiskConfigContext = createContext(null)

// Sample seed risks to demonstrate the chart on first load
const SEED_RISKS = [
  {
    id: 'r1',
    name: 'Port of Shanghai Congestion',
    description: 'Severe congestion causing 10–14 day delays, impacting 15% of TLC for the X-Series line.',
    category: 'Logistics',
    velocity: 4,
    impactData: {
      tlc:       { enabled: true,  pct: 15, abs: 8000000  },
      penalties: { enabled: true,  pct: 4,  abs: 2000000  },
      inventory: { enabled: false, pct: 0,  abs: 0        },
      backlog:   { enabled: true,  pct: 10, abs: 3500000  },
    },
    likelihoodData: {
      statistical: 3, historical: 3, indicators: 4, predictability: 2,
    },
  },
  {
    id: 'r2',
    name: 'Semiconductor Shortage',
    description: 'Global chip supply shortage forcing 25% production cuts for next two quarters.',
    category: 'Supply',
    velocity: 2,
    impactData: {
      tlc:       { enabled: true,  pct: 8,  abs: 12000000 },
      penalties: { enabled: false, pct: 0,  abs: 0        },
      inventory: { enabled: true,  pct: 30, abs: 22000000 },
      backlog:   { enabled: true,  pct: 18, abs: 9000000  },
    },
    likelihoodData: {
      statistical: 2, historical: 3, indicators: 3, predictability: 2,
    },
  },
  {
    id: 'r3',
    name: 'Freight Rate Surge',
    description: 'Spot freight rates up 40% due to Panama Canal drought restrictions.',
    category: 'Cost',
    velocity: 2,
    impactData: {
      tlc:       { enabled: true,  pct: 4,  abs: 3000000  },
      penalties: { enabled: false, pct: 0,  abs: 0        },
      inventory: { enabled: false, pct: 0,  abs: 0        },
      backlog:   { enabled: false, pct: 0,  abs: 0        },
    },
    likelihoodData: {
      statistical: 3, historical: 2, indicators: 3, predictability: 3,
    },
  },
  {
    id: 'r4',
    name: 'Tier-2 Supplier Quality Failure',
    description: 'Critical component defect rate at 8%, triggering potential recall risk.',
    category: 'Quality',
    velocity: 3,
    impactData: {
      tlc:       { enabled: false, pct: 0,  abs: 0        },
      penalties: { enabled: true,  pct: 6,  abs: 7000000  },
      inventory: { enabled: true,  pct: 20, abs: 11000000 },
      backlog:   { enabled: true,  pct: 12, abs: 5000000  },
    },
    likelihoodData: {
      statistical: 1, historical: 2, indicators: 2, predictability: 3,
    },
  },
  {
    id: 'r5',
    name: 'Minor Customs Delay',
    description: 'Routine customs inspection delays on EMEA shipments, 3–5 days.',
    category: 'Logistics',
    velocity: 1,
    impactData: {
      tlc:       { enabled: true,  pct: 1,  abs: 200000   },
      penalties: { enabled: false, pct: 0,  abs: 0        },
      inventory: { enabled: false, pct: 0,  abs: 0        },
      backlog:   { enabled: true,  pct: 2,  abs: 150000   },
    },
    likelihoodData: {
      statistical: 2, historical: 3, indicators: 2, predictability: 4,
    },
  },
]

export function RiskConfigProvider({ children }) {
  const [thresholds, setThresholdsState] = useState(DEFAULT_THRESHOLDS)
  const [likelihoodWeights, setLikelihoodWeightsState] = useState(DEFAULT_LIKELIHOOD_WEIGHTS)
  const [riskFormula, setRiskFormulaState] = useState(DEFAULT_RISK_FORMULA)
  const [apiConfig, setApiConfig] = useState({
    provider: 'anthropic',
    key: '',
    endpoint: '',
    model: '',
  })

  // Risks store raw data; computed scores derived on read
  const [rawRisks, setRawRisks] = useState(SEED_RISKS)

  // Computed risks: always derived from rawRisks + current config
  const risks = recalculateAll(rawRisks, thresholds, likelihoodWeights, riskFormula)

  const setThresholds = useCallback((next) => {
    setThresholdsState(next)
  }, [])

  const setLikelihoodWeights = useCallback((next) => {
    setLikelihoodWeightsState(next)
  }, [])

  const setRiskFormula = useCallback((next) => {
    setRiskFormulaState(next)
  }, [])

  const addRisk = useCallback((riskData) => {
    const id = 'r' + Date.now()
    setRawRisks(prev => [...prev, { ...riskData, id }])
  }, [])

  const updateRisk = useCallback((id, riskData) => {
    setRawRisks(prev => prev.map(r => r.id === id ? { ...r, ...riskData } : r))
  }, [])

  const deleteRisk = useCallback((id) => {
    setRawRisks(prev => prev.filter(r => r.id !== id))
  }, [])

  return (
    <RiskConfigContext.Provider value={{
      thresholds, setThresholds,
      likelihoodWeights, setLikelihoodWeights,
      riskFormula, setRiskFormula,
      apiConfig, setApiConfig,
      risks,
      addRisk, updateRisk, deleteRisk,
    }}>
      {children}
    </RiskConfigContext.Provider>
  )
}

export function useRiskConfig() {
  const ctx = useContext(RiskConfigContext)
  if (!ctx) throw new Error('useRiskConfig must be used within RiskConfigProvider')
  return ctx
}
