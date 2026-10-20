// server/data/localDatasets.js - Local Financial & Institutional Datasets
// Provides preloaded local datasets for offline and high-fidelity analytics

export const LOCAL_DATASETS = {
  portfolio: {
    id: 'portfolio',
    name: 'Institutional Multi-Asset Portfolio',
    description: 'Active holdings, target allocations, beta, cost basis, and sector exposures.',
    asOf: new Date().toISOString(),
    totalValue: 48281.42,
    cashReserves: 3862.00,
    recordsCount: 5,
    holdings: [
      {
        symbol: 'NVDA',
        name: 'NVIDIA Corporation',
        shares: 110,
        avgCost: 118.50,
        currentPrice: 151.20,
        value: 16632.00,
        weight: '34.4%',
        sector: 'Technology',
        assetClass: 'Equities',
        beta: 1.62,
        annualizedVol: '44.8%',
        dividendYield: '0.03%'
      },
      {
        symbol: 'AAPL',
        name: 'Apple Inc.',
        shares: 45,
        avgCost: 215.00,
        currentPrice: 228.40,
        value: 10278.00,
        weight: '21.3%',
        sector: 'Technology',
        assetClass: 'Equities',
        beta: 1.08,
        annualizedVol: '21.5%',
        dividendYield: '0.45%'
      },
      {
        symbol: 'VOO',
        name: 'Vanguard S&P 500 ETF',
        shares: 22,
        avgCost: 480.00,
        currentPrice: 512.30,
        value: 11270.60,
        weight: '23.3%',
        sector: 'Broad Market',
        assetClass: 'ETF',
        beta: 1.00,
        annualizedVol: '14.2%',
        dividendYield: '1.42%'
      },
      {
        symbol: 'BTC-USD',
        name: 'Bitcoin',
        shares: 0.095,
        avgCost: 58000.00,
        currentPrice: 65671.79,
        value: 6238.82,
        weight: '12.9%',
        sector: 'Digital Assets',
        assetClass: 'Crypto',
        beta: 2.24,
        annualizedVol: '58.6%',
        dividendYield: '0.00%'
      },
      {
        symbol: 'USD',
        name: 'Cash Reserves',
        shares: 3862,
        avgCost: 1.00,
        currentPrice: 1.00,
        value: 3862.00,
        weight: '8.0%',
        sector: 'Cash & Equivalents',
        assetClass: 'Liquidity',
        beta: 0.00,
        annualizedVol: '0.0%',
        dividendYield: '4.80%'
      }
    ],
    sectorAllocation: {
      Technology: '55.7%',
      BroadMarket: '23.3%',
      DigitalAssets: '12.9%',
      Cash: '8.0%'
    },
    riskProfile: {
      sharpeRatio: 1.84,
      portfolioBeta: 1.28,
      annualizedVolatility: '23.6%',
      var95: '2.8%',
      cvar95: '4.1%',
      maxDrawdown: '16.4%'
    }
  },

  macro_regimes: {
    id: 'macro_regimes',
    name: 'Macroeconomic Regimes & Yield Curves',
    description: 'Benchmark indicators, US Treasury yield curves, Fed policy rates, and volatility regimes.',
    asOf: new Date().toISOString(),
    recordsCount: 6,
    currentRegime: {
      label: 'Expansionary Growth (Moderate Beta)',
      confidence: 0.88,
      vixLevel: 14.8,
      fedFundsRate: '4.75%',
      us10YrYield: '4.12%',
      cpiInflation: '2.6%'
    },
    benchmarks: [
      { symbol: '^GSPC', name: 'S&P 500 Index', level: 5751.13, change24h: '+0.42%', annualizedReturn: '18.4%', vol: '13.8%' },
      { symbol: '^IXIC', name: 'Nasdaq Composite', level: 18182.90, change24h: '+0.65%', annualizedReturn: '24.1%', vol: '18.2%' },
      { symbol: '^NSEI', name: 'Nifty 50 Index', level: 25014.60, change24h: '+0.31%', annualizedReturn: '15.9%', vol: '12.5%' },
      { symbol: '^TNX', name: 'US 10-Year Treasury Yield', level: 4.12, change24h: '-0.03%', annualizedReturn: '4.12%', vol: '8.4%' },
      { symbol: '^VIX', name: 'CBOE Volatility Index', level: 14.82, change24h: '-3.20%', annualizedReturn: 'N/A', vol: '68.0%' },
      { symbol: 'DXY', name: 'US Dollar Index', level: 102.45, change24h: '+0.12%', annualizedReturn: '1.8%', vol: '6.2%' }
    ],
    historicalRegimes: [
      { period: '2024-Q3', regime: 'Expansionary Growth', vixAvg: 14.2, gdpGrowth: '+3.0%', inflation: '2.5%' },
      { period: '2024-Q2', regime: 'Late-Cycle Disinflation', vixAvg: 13.8, gdpGrowth: '+2.8%', inflation: '2.9%' },
      { period: '2024-Q1', regime: 'Broad-based Rally', vixAvg: 13.5, gdpGrowth: '+1.6%', inflation: '3.1%' },
      { period: '2023-Q4', regime: 'Disinflationary Rebound', vixAvg: 15.1, gdpGrowth: '+3.4%', inflation: '3.4%' }
    ]
  },

  venture_startups: {
    id: 'venture_startups',
    name: 'Venture Capital & Early-Stage Deals',
    description: 'Screened institutional venture deal pipeline with ARR growth, TAM, burn rates, and founder scores.',
    asOf: new Date().toISOString(),
    recordsCount: 5,
    deals: [
      {
        id: 'deal-1',
        name: 'Synthetix AI',
        sector: 'Enterprise AI',
        stage: 'Series A',
        arr: '$4.2M',
        arrGrowth: '240% YoY',
        tam: '$28B',
        burnMultiple: 0.9,
        valuation: '$45M',
        raised: '$12M',
        founderScore: 92,
        compositeScore: 94.2,
        status: 'Priority Due Diligence'
      },
      {
        id: 'deal-2',
        name: 'QuantumScale',
        sector: 'DeepTech',
        stage: 'Seed',
        arr: '$1.1M',
        arrGrowth: '310% YoY',
        tam: '$65B',
        burnMultiple: 1.4,
        valuation: '$18M',
        raised: '$4.5M',
        founderScore: 88,
        compositeScore: 89.8,
        status: 'Term Sheet Stage'
      },
      {
        id: 'deal-3',
        name: 'NexusPay Global',
        sector: 'Fintech / Cross-Border',
        stage: 'Series B',
        arr: '$14.8M',
        arrGrowth: '145% YoY',
        tam: '$120B',
        burnMultiple: 0.7,
        valuation: '$110M',
        raised: '$28M',
        founderScore: 95,
        compositeScore: 91.5,
        status: 'Active Deal Flow'
      },
      {
        id: 'deal-4',
        name: 'AeroZero Defense',
        sector: 'Defense Tech / Robotics',
        stage: 'Series A',
        arr: '$3.5M',
        arrGrowth: '190% YoY',
        tam: '$42B',
        burnMultiple: 1.1,
        valuation: '$38M',
        raised: '$9M',
        founderScore: 90,
        compositeScore: 87.4,
        status: 'Evaluating Co-Lead'
      },
      {
        id: 'deal-5',
        name: 'BioSynapse Therapeutics',
        sector: 'Biotech / Computational Biology',
        stage: 'Seed',
        arr: '$650K',
        arrGrowth: '120% YoY',
        tam: '$55B',
        burnMultiple: 1.8,
        valuation: '$15M',
        raised: '$3.2M',
        founderScore: 86,
        compositeScore: 83.1,
        status: 'Initial Review'
      }
    ]
  },

  options_surface: {
    id: 'options_surface',
    name: 'Options Volatility Surface & Greeks (NVDA)',
    description: '30-day implied volatility surface, call/put open interest, and Black-Scholes Greeks.',
    asOf: new Date().toISOString(),
    underlying: 'NVDA ($151.20)',
    iv30d: '46.2%',
    ivRank: '58th Percentile',
    putCallRatio: 0.68,
    expectedMove30d: '±9.8%',
    recordsCount: 5,
    strikes: [
      { strike: 140.0, type: 'Put', delta: -0.22, gamma: 0.012, theta: -0.18, vega: 0.31, iv: '48.5%', openInterest: 42100 },
      { strike: 145.0, type: 'Put', delta: -0.34, gamma: 0.016, theta: -0.21, vega: 0.38, iv: '47.1%', openInterest: 38400 },
      { strike: 150.0, type: 'ATM Call/Put', delta: 0.52, gamma: 0.018, theta: -0.24, vega: 0.42, iv: '46.2%', openInterest: 84900 },
      { strike: 155.0, type: 'Call', delta: 0.36, gamma: 0.015, theta: -0.20, vega: 0.37, iv: '45.8%', openInterest: 56200 },
      { strike: 160.0, type: 'Call', delta: 0.24, gamma: 0.011, theta: -0.16, vega: 0.29, iv: '45.4%', openInterest: 61800 }
    ]
  }
};

export function listLocalDatasets() {
  return Object.values(LOCAL_DATASETS).map(d => ({
    id: d.id,
    name: d.name,
    description: d.description,
    recordsCount: d.recordsCount,
    asOf: d.asOf
  }));
}

export function getLocalDataset(id) {
  return LOCAL_DATASETS[id] || null;
}
