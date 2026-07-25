import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly THEME_KEY = 'themePreference';
  
  // Signal representing the current theme preference
  theme = signal<'light' | 'dark' | 'auto'>('auto');

  constructor() {
    // Read from localStorage on init if available
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(this.THEME_KEY) as 'light' | 'dark' | 'auto';
      if (saved) {
        this.theme.set(saved);
      }
    }

    // Effect to apply changes and store them
    effect(() => {
      const current = this.theme();
      if (typeof window !== 'undefined') {
        if (current === 'auto') {
          document.documentElement.removeAttribute('data-theme');
          localStorage.removeItem(this.THEME_KEY);
        } else {
          document.documentElement.setAttribute('data-theme', current);
          localStorage.setItem(this.THEME_KEY, current);
        }
      }
    });
  }

  setTheme(newTheme: 'light' | 'dark' | 'auto') {
    this.theme.set(newTheme);
  }

  toggleTheme() {
    const current = this.theme();
    if (current === 'light') {
      this.theme.set('dark');
    } else if (current === 'dark') {
      this.theme.set('auto');
    } else {
      // Auto -> Toggle based on current OS preference
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.theme.set(prefersDark ? 'light' : 'dark');
    }
  }

  // Helper signal to determine if dark mode is currently active
  isDarkModeActive = () => {
    const currentTheme = this.theme();
    if (currentTheme === 'auto') {
      return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return currentTheme === 'dark';
  };
}
