import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-logo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex items-center gap-2.5 select-none">
      <div 
        class="rounded-md bg-[var(--color-accent)] text-white flex items-center justify-center font-bold shadow-sm shrink-0 transition-transform duration-150 group-hover:scale-105"
        [class.w-7]="size() === 'md'"
        [class.h-7]="size() === 'md'"
        [class.w-8]="size() === 'lg'"
        [class.h-8]="size() === 'lg'"
        [class.w-6]="size() === 'sm'"
        [class.h-6]="size() === 'sm'">
        <!-- Division Symbol Logo Icon -->
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          [attr.width]="size() === 'lg' ? 20 : size() === 'sm' ? 14 : 17" 
          [attr.height]="size() === 'lg' ? 20 : size() === 'sm' ? 14 : 17" 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          stroke-width="2.5" 
          stroke-linecap="round" 
          stroke-linejoin="round">
          <circle cx="12" cy="6" r="1.5" fill="currentColor" stroke="none"/>
          <line x1="5" x2="19" y1="12" y2="12"/>
          <circle cx="12" cy="18" r="1.5" fill="currentColor" stroke="none"/>
        </svg>
      </div>
      @if (showText()) {
        <span 
          class="font-sans font-bold tracking-tight text-[var(--color-text-primary)]"
          [class.text-base]="size() === 'md'"
          [class.text-lg]="size() === 'lg'"
          [class.text-sm]="size() === 'sm'">
          Expense Splitter
        </span>
      }
    </div>
  `
})
export class LogoComponent {
  size = input<'sm' | 'md' | 'lg'>('md');
  showText = input<boolean>(true);
}
