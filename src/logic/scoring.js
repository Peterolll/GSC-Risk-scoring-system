// Default scoring thresholds for each impact dimension
// Each level: [pctMin, pctMax, absMin, absMax] (null = unbounded)
export const DEFAULT_THRESHOLDS = {
  tlc: [
    { label: 'Low',       pctMin: 0,    pctMax: 2,    absMin: 0,        absMax: 500000 },
    { label: 'Moderate',  pctMin: 2,    pctMax: 5,    absMin: 500000,   absMax: 5000000 },
    { label: 'High',      pctMin: 5,    pctMax: 10,   absMin: 5000000,  absMax: 25000000 },
    { label: 'Very High', pctMin: 10,   pctMax: null, absMin: 25000000, absMax: null },
  ],
  penalties: [
    { label: 'Low',       pctMin: 0,    pctMax: 1,    absMin: 0,        absMax: 250000 },
    { label: 'Moderate',  pctMin: 1,    pctMax: 3,    absMin: 250000,   absMax: 2500000 },
    { label: 'High',      pctMin: 3,    pctMax: 7,    absMin: 2500000,  absMax: 10000000 },
    { label: 'Very High', pctMin: 7,    pctMax: null, absMin: 10000000, absMax: null },
  ],
  inventory: [
    { label: 'Low',       pctMin: 0,    pctMax: 5,    absMin: 0,        absMax: 1000000 },
    { label: 'Moderate',  pctMin: 5,    pctMax: 15,   absMin: 1000000,  absMax: 7500000 },
    { label: 'High',      pctMin: 15,   pctMax: 30,   absMin: 7500000,  absMax: 20000000 },
    { label: 'Very High', pctMin: 30,   pctMax: null, absMin: 20000000, absMax: null },
  ],
  backlog: [
    { label: 'Low',       pctMin: 0,    pctMax: 3,    absMin: 0,        absMax: 300000 },
    { label: 'Moderate',  pctMin: 3,    pctMax: 8,    absMin: 300000,   absMax: 3000000 },
    { label: 'High',      pctMin: 8,    pctMax: 15,   absMin: 3000000,  absMax: 15000000 },
    { label: 'Very High', pctMin: 15,   pctMax: null, absMin: 15000000, absMax: null },
  ],
}

// Default likelihood weights
export const DEFAULT_LIKELIHOOD_WEIGHTS = {
  statistical: 0.20,
  historical:  0.20,
  indicators:  0.35,
  predictability: 0.25,
}

// Default final risk score formula.
// The score is intentionally fixed to the business formula requested by GSC:
// Impact x45% + Likelihood x45% + (Velocity/4) x (Impact/4) x10%.
export const DEFAULT_RISK_FORMULA = {
  impactWeight: 0.45,
  likelihoodWeight: 0.45,
  velocityImpactWeight: 0.10,
}

// Score a single value (pct, abs) against the threshold table (returns 1–4)
export function scoreAgainstThresholds(pct, abs, thresholds) {
  let score = 1
  thresholds.forEach((tier, idx) => {
    const pctHit = pct !== null && pct >= tier.pctMin && (tier.pctMax === null || pct < tier.pctMax)
    const absHit = abs !== null && abs >= tier.absMin && (tier.absMax === null || abs < tier.absMax)
    if (pctHit || absHit) score = idx + 1
  })
  // Use max logic: take highest tier matched
  let maxScore = 1
  thresholds.forEach((tier, idx) => {
    const pctHit = pct !== null && pct >= tier.pctMin && (tier.pctMax === null || pct < tier.pctMax)
    const absHit = abs !== null && abs >= tier.absMin && (tier.absMax === null || abs < tier.absMax)
    if (pctHit || absHit) maxScore = Math.max(maxScore, idx + 1)
  })
  return maxScore
}

// Calculate impact score from raw data + thresholds config
// data: { tlc: {pct, abs}, penalties: {pct, abs}, inventory: {pct, abs}, backlog: {pct, abs} }
export function calculateImpact(data, thresholds) {
  const dims = ['tlc', 'penalties', 'inventory', 'backlog']
  const scores = []

  dims.forEach(dim => {
    const d = data[dim]
    if (!d || (!d.enabled)) return
    const s = scoreAgainstThresholds(
      d.pct !== '' && d.pct !== null ? parseFloat(d.pct) : null,
      d.abs !== '' && d.abs !== null ? parseFloat(d.abs) : null,
      thresholds[dim]
    )
    scores.push(s)
  })

  if (scores.length === 0) return 1
  return scores.reduce((a, b) => a + b, 0) / scores.length
}

// Calculate likelihood score from components + weights
export function calculateLikelihood(components, weights) {
  const { statistical, historical, indicators, predictability } = components
  const { statistical: ws, historical: wh, indicators: wi, predictability: wp } = weights
  return (statistical * ws) + (historical * wh) + (indicators * wi) + (predictability * wp)
}

export function calculateFinalScoreParts(L, I, V, formula = DEFAULT_RISK_FORMULA) {
  const {
    impactWeight = DEFAULT_RISK_FORMULA.impactWeight,
    likelihoodWeight = DEFAULT_RISK_FORMULA.likelihoodWeight,
    velocityImpactWeight = DEFAULT_RISK_FORMULA.velocityImpactWeight,
  } = formula || DEFAULT_RISK_FORMULA

  const impactComponent = I * impactWeight
  const likelihoodComponent = L * likelihoodWeight
  const velocityImpactComponent = (V / 4) * (I / 4) * velocityImpactWeight
  const total = impactComponent + likelihoodComponent + velocityImpactComponent

  return {
    impactComponent,
    likelihoodComponent,
    velocityImpactComponent,
    total,
  }
}

// Calculate final risk score using the fixed weighted business formula.
export function calculateFinalScore(L, I, V, formula = DEFAULT_RISK_FORMULA) {
  return parseFloat(calculateFinalScoreParts(L, I, V, formula).total.toFixed(3))
}

// Recalculate all scores for a risk given current config
export function recalculateRisk(risk, thresholds, likelihoodWeights, riskFormula) {
  const impact = calculateImpact(risk.impactData, thresholds)
  const likelihood = calculateLikelihood(risk.likelihoodData, likelihoodWeights)
  const finalScore = calculateFinalScore(likelihood, impact, risk.velocity, riskFormula)
  return { ...risk, impact, likelihood, finalScore }
}

export function recalculateAll(risks, thresholds, likelihoodWeights, riskFormula) {
  return risks.map(r => recalculateRisk(r, thresholds, likelihoodWeights, riskFormula))
}
