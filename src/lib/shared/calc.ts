// Pure financial calculators (unit-tested in tests/calc.test.mjs). All outputs are scenarios, not forecasts.

export function emi(principal: number, annualRatePct: number, months: number) {
  if (principal <= 0 || months <= 0) return { emi: 0, totalPayment: 0, totalInterest: 0 };
  const r = annualRatePct / 12 / 100;
  const e = r === 0 ? principal / months : (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1);
  return { emi: e, totalPayment: e * months, totalInterest: e * months - principal };
}

export interface AcquisitionInput { basePrice: number; stampDutyPct: number; registrationPct: number; gstPct: number; otherCharges: number; brokeragePct: number }
export function acquisitionCost(i: AcquisitionInput) {
  const stamp = (i.basePrice * i.stampDutyPct) / 100;
  const reg = (i.basePrice * i.registrationPct) / 100;
  const gst = (i.basePrice * i.gstPct) / 100;
  const brokerage = (i.basePrice * i.brokeragePct) / 100;
  const total = i.basePrice + stamp + reg + gst + brokerage + i.otherCharges;
  return { stamp, reg, gst, brokerage, other: i.otherCharges, total };
}

export function grossYield(annualRent: number, price: number) { return price > 0 ? (annualRent / price) * 100 : 0; }
export function netYield(annualRent: number, annualExpenses: number, vacancyPct: number, totalCost: number) {
  const effectiveRent = annualRent * (1 - vacancyPct / 100);
  return totalCost > 0 ? ((effectiveRent - annualExpenses) / totalCost) * 100 : 0;
}

/** Compound appreciation scenarios: returns value per year for each annual rate. */
export function appreciationScenarios(start: number, years: number, ratesPct: number[]) {
  return ratesPct.map((r) => ({ ratePct: r, series: Array.from({ length: years + 1 }, (_, y) => ({ year: y, value: start * (1 + r / 100) ** y })) }));
}

/** Simple holding-period return: purchase cost, sale value scenario, cumulative net rent. */
export function holdingReturn(totalCost: number, saleValue: number, cumulativeNetRent: number, sellingCostPct: number, years: number) {
  const proceeds = saleValue * (1 - sellingCostPct / 100);
  const gain = proceeds + cumulativeNetRent - totalCost;
  const roiPct = totalCost > 0 ? (gain / totalCost) * 100 : 0;
  const cagrPct = totalCost > 0 && years > 0 ? (((proceeds + cumulativeNetRent) / totalCost) ** (1 / years) - 1) * 100 : 0;
  return { proceeds, gain, roiPct, cagrPct };
}
