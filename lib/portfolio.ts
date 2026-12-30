import { analyze, months, type Building } from "./energy";

export function analyzeBuilding(building: Building, year: number) {
  const result = analyze(building, year);
  return {
    ...building,
    type: building.type[0].toUpperCase() + building.type.slice(1),
    current: result.current,
    prior: result.previous,
    total: result.current.total,
    previous: result.previous.total,
    change: result.change,
    coverage: result.current.complete,
    priorCoverage: result.previous.complete,
    incomplete: result.incomplete,
  };
}

export type PortfolioBuilding = ReturnType<typeof analyzeBuilding>;

export const zeroBaseline = (b: PortfolioBuilding) =>
  !b.incomplete && b.previous === 0;
export const eligible = (b: PortfolioBuilding) => b.change !== null;
export const increased = (b: PortfolioBuilding) => (b.change ?? 0) > 0;
export const hasGap = (b: PortfolioBuilding) => b.incomplete;
export const formatChange = (b: PortfolioBuilding) =>
  b.change === null
    ? zeroBaseline(b)
      ? "Zero baseline"
      : "Comparison incomplete"
    : (b.change > 0 ? "+" : "") + b.change.toFixed(1) + "%";

export function summarizePortfolio(buildings: PortfolioBuilding[]) {
  const completeBuildings = buildings.filter((b) => b.total !== null);
  return {
    completeBuildings,
    annualTotal: completeBuildings.reduce((sum, b) => sum + (b.total ?? 0), 0),
    usageBuildings: buildings
      .filter(increased)
      .sort((a, b) => (b.change ?? 0) - (a.change ?? 0)),
    gapBuildings: buildings.filter(hasGap),
    zeroBaselines: buildings.filter(zeroBaseline),
    validComparisons: buildings.filter(eligible).length,
  };
}

export function monthlyTotals(buildings: PortfolioBuilding[]) {
  return months.map((month, index) => {
    let total = 0;
    for (const building of buildings) {
      const reading = building.current.values[index];
      if (reading === null) return { month, total: null };
      total += reading;
    }
    return { month, total: buildings.length ? total : null };
  });
}
