import { Component, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './avatar.component.html',
  styleUrl: './avatar.component.css'
})
export class AvatarComponent {
  name = input.required<string>();
  avatarColor = input<string>('#5B8DEF');
  size = input<'sm' | 'md' | 'lg' | 'xl'>('md');

  // Compute initials based on name (e.g. "Alex Chen" -> "AC", "Drew" -> "D")
  initials = computed(() => {
    const rawName = this.name().trim();
    if (!rawName) return '';
    const parts = rawName.split(/\s+/);
    if (parts.length > 1) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return rawName.slice(0, 2).toUpperCase();
  });

  // Dynamic class mapping for sizes
  sizeClass = computed(() => {
    switch (this.size()) {
      case 'sm': return 'w-6 h-6 text-xs font-medium';
      case 'lg': return 'w-10 h-10 text-base font-semibold';
      case 'xl': return 'w-14 h-14 text-xl font-bold';
      case 'md':
      default: return 'w-8 h-8 text-sm font-semibold';
    }
  });
}
