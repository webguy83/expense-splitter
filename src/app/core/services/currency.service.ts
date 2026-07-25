import { Injectable, signal } from '@angular/core';

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
}

@Injectable({
  providedIn: 'root'
})
export class CurrencyService {
  // Predefined supported currencies
  readonly supportedCurrencies: CurrencyInfo[] = [
    { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2 },
    { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
    { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2 },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0 },
    { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', decimals: 2 },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2 },
    { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', decimals: 2 },
    { code: 'CNY', symbol: 'CN¥', name: 'Chinese Yuan', decimals: 2 },
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2 },
    { code: 'MXN', symbol: 'MX$', name: 'Mexican Peso', decimals: 2 }
  ];

  // Map currency code to CurrencyInfo for easy lookup
  private currencyMap = new Map<string, CurrencyInfo>(
    this.supportedCurrencies.map(c => [c.code, c])
  );

  // Cache key and cache duration (24 hours)
  private readonly CACHE_KEY = 'exchangeRatesCache';
  private readonly CACHE_DURATION = 24 * 60 * 60 * 1000;

  // Static fallback exchange rates relative to USD in case API is completely down
  private readonly fallbackRates: Record<string, number> = {
    USD: 1.0,
    EUR: 0.92,
    GBP: 0.78,
    JPY: 155.5,
    CAD: 1.37,
    AUD: 1.51,
    CHF: 0.89,
    CNY: 7.24,
    INR: 83.5,
    MXN: 18.2
  };

  // Rates signal
  rates = signal<Record<string, Record<string, number>>>({});
  isOfflineMode = signal<boolean>(false);
  lastUpdated = signal<string | null>(null);

  constructor() {
    this.loadRates();
  }

  getCurrencyInfo(code: string): CurrencyInfo {
    return this.currencyMap.get(code) || { code, symbol: code, name: code, decimals: 2 };
  }

  // Convert amount between currencies using a specified exchange rate or current rates
  convert(amount: number, from: string, to: string, rateOverride?: number): number {
    if (from === to) return amount;
    
    if (rateOverride !== undefined && rateOverride > 0) {
      // Manual override rate is assumed to be: "How much of 'to' is 1 unit of 'from'"
      // Or in standard cases: exchangeRate is "to / from"
      return amount * rateOverride;
    }

    const ratesForFrom = this.rates()[from];
    if (ratesForFrom && ratesForFrom[to]) {
      return amount * ratesForFrom[to];
    }

    // Direct fallback logic via USD
    const usdToFrom = from === 'USD' ? 1 : (this.fallbackRates[from] || 1);
    const usdToTo = to === 'USD' ? 1 : (this.fallbackRates[to] || 1);
    
    // amount in from -> convert to USD -> convert to to
    const amountInUsd = amount / usdToFrom;
    return amountInUsd * usdToTo;
  }

  // Get exchange rate: how much of 'to' is 1 unit of 'from'
  getRate(from: string, to: string): number {
    if (from === to) return 1.0;
    
    const ratesForFrom = this.rates()[from];
    if (ratesForFrom && ratesForFrom[to]) {
      return ratesForFrom[to];
    }

    const usdToFrom = from === 'USD' ? 1 : (this.fallbackRates[from] || 1);
    const usdToTo = to === 'USD' ? 1 : (this.fallbackRates[to] || 1);
    return usdToTo / usdToFrom;
  }

  private async loadRates() {
    // 1. Try loading from localStorage cache
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(this.CACHE_KEY);
      if (cached) {
        try {
          const cacheData = JSON.parse(cached);
          const age = Date.now() - cacheData.timestamp;
          if (age < this.CACHE_DURATION) {
            this.rates.set(cacheData.rates);
            this.lastUpdated.set(new Date(cacheData.timestamp).toLocaleDateString());
            this.isOfflineMode.set(false);
            
            // Re-fetch in background to keep fresh, but use cache for now
            this.fetchRatesFromApi();
            return;
          }
        } catch (e) {
          console.warn('Failed to parse cached exchange rates', e);
        }
      }
    }

    // 2. Fetch rates from API
    await this.fetchRatesFromApi();
  }

  private async fetchRatesFromApi() {
    try {
      // Fetch rates relative to USD (our central base for cross-currency calculations)
      const response = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!response.ok) throw new Error('API response not ok');
      const data = await response.json();
      
      if (data && data.rates) {
        // Construct matrix for converting between any two supported currencies
        const usdRates = data.rates;
        const matrix: Record<string, Record<string, number>> = {};
        
        const currencies = this.supportedCurrencies.map(c => c.code);
        
        // Populate the exchange rate matrix
        currencies.forEach(from => {
          matrix[from] = {};
          currencies.forEach(to => {
            if (from === to) {
              matrix[from][to] = 1.0;
            } else {
              // rate_from_to = (USD_to_TO) / (USD_to_FROM)
              const rateToUsdFrom = usdRates[from] || this.fallbackRates[from];
              const rateToUsdTo = usdRates[to] || this.fallbackRates[to];
              matrix[from][to] = rateToUsdTo / rateToUsdFrom;
            }
          });
        });

        this.rates.set(matrix);
        this.isOfflineMode.set(false);
        const timestamp = Date.now();
        this.lastUpdated.set(new Date(timestamp).toLocaleDateString());

        if (typeof window !== 'undefined') {
          localStorage.setItem(this.CACHE_KEY, JSON.stringify({
            timestamp,
            rates: matrix
          }));
        }
      }
    } catch (error) {
      console.error('Failed to fetch live currency rates, using fallback rates', error);
      this.isOfflineMode.set(true);
      
      // Compute fallback matrix
      const matrix: Record<string, Record<string, number>> = {};
      const currencies = this.supportedCurrencies.map(c => c.code);
      currencies.forEach(from => {
        matrix[from] = {};
        currencies.forEach(to => {
          if (from === to) {
            matrix[from][to] = 1.0;
          } else {
            const rateToUsdFrom = this.fallbackRates[from];
            const rateToUsdTo = this.fallbackRates[to];
            matrix[from][to] = rateToUsdTo / rateToUsdFrom;
          }
        });
      });
      this.rates.set(matrix);
      this.lastUpdated.set('Offline (Using Fallback Rates)');
    }
  }

  // Format currency amount based on currency code (handling JPY decimals etc)
  formatAmount(amount: number, code: string): string {
    const info = this.getCurrencyInfo(code);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: info.decimals,
      maximumFractionDigits: info.decimals
    }).format(amount);
  }
}
