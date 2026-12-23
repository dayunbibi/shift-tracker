import { round2 } from "./calc";
import type { PayFrequency, Province } from "./types";

// Source: CRA T4032-ON / T4127. Update this table every January.
const RATES = {
  2026: {
    cpp: 0.0595, cppBase: 0.0495, ei: 0.0163,
    fedBpa: 16452, employment: 1501,
    fed: [[58523, 0.14], [117045, 0.205], [181440, 0.26], [258482, 0.29], [Infinity, 0.33]],
    onBpa: 12989, onReduction: 300,
    on: [[53891, 0.0505], [107785, 0.0915], [150000, 0.1116], [220000, 0.1216], [Infinity, 0.1316]],
    surtax: [5818, 7446],
  },
  2027: {
    cpp: 0.0575, cppBase: 0.0475, ei: 0.0164,
    fedBpa: 16879, employment: 1540,
    fed: [[60044, 0.14], [120088, 0.205], [186157, 0.26], [265203, 0.29], [Infinity, 0.33]],
    onBpa: 13261, onReduction: 306,
    on: [[55023, 0.0505], [110049, 0.0915], [150000, 0.1116], [220000, 0.1216], [Infinity, 0.1316]],
    surtax: [5940, 7603],
  },
};

export const LATEST_YEAR = 2027;

const PERIODS: Record<PayFrequency, number> = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };

function bracketTax(income: number, brackets: number[][]) {
  let tax = 0;
  let from = 0;
  for (const [upTo, rate] of brackets) {
    if (income <= from) break;
    tax += (Math.min(income, upTo) - from) * rate;
    from = upTo;
  }
  return tax;
}

function healthPremium(income: number) {
  if (income <= 20000) return 0;
  if (income <= 36000) return Math.min(300, (income - 20000) * 0.06);
  if (income <= 48000) return Math.min(450, 300 + (income - 36000) * 0.06);
  if (income <= 72000) return Math.min(600, 450 + (income - 48000) * 0.25);
  if (income <= 200000) return Math.min(750, 600 + (income - 72000) * 0.25);
  return Math.min(900, 750 + (income - 200000) * 0.25);
}

// Estimates what an employer takes off one cheque. Like real payroll, it treats
// this cheque as if every cheque this year looked the same.
export function deductions(gross: number, freq: PayFrequency, province: Province, year: number) {
  const r = year >= 2027 ? RATES[2027] : RATES[2026];
  const periods = PERIODS[freq];
  const exemption = Math.floor((3500 / periods) * 100) / 100;
  const cpp = round2(Math.max(0, gross - exemption) * r.cpp);
  const ei = round2(gross * r.ei);

  // only the base part of CPP is a credit, the rest is a deduction from income
  const cppCredit = cpp * (r.cppBase / r.cpp) * periods;
  const income = Math.max(0, gross * periods - (cpp * periods - cppCredit));
  const credits = cppCredit + ei * periods;

  const fedYear = bracketTax(income, r.fed) - 0.14 * (r.fedBpa + credits + Math.min(r.employment, gross * periods));
  const federal = round2(Math.max(0, fedYear) / periods);

  let provincial = 0;
  if (province === "ON") {
    const basic = Math.max(0, bracketTax(income, r.on) - 0.0505 * (r.onBpa + credits));
    const [s1, s2] = r.surtax;
    const tax = basic + Math.max(0, basic - s1) * 0.2 + Math.max(0, basic - s2) * 0.36;
    const reduction = Math.min(tax, Math.max(0, r.onReduction * 2 - tax));
    provincial = round2((tax - reduction + healthPremium(income)) / periods);
  }

  return { cpp, ei, federal, provincial, net: round2(gross - cpp - ei - federal - provincial) };
}
