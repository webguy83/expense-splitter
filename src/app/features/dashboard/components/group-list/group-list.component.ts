import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group } from '../../../../core/models/group.model';

import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatBadgeModule } from '@angular/material/badge';
import { MatChipsModule } from '@angular/material/chips';
import { MatRippleModule } from '@angular/material/core';

const GROUP_COLORS = [
  '#5B8DEF', // Electric Blue
  '#36D29A', // Mint Green
  '#A855F7', // Vibrant Violet
  '#F59E0B', // Amber
  '#EC4899', // Pink Rose
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
];

@Component({
  selector: 'app-group-list',
  standalone: true,
  imports: [
    CommonModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatBadgeModule,
    MatChipsModule,
    MatRippleModule
  ],
  templateUrl: './group-list.component.html',
  styleUrl: './group-list.component.css'
})
export class GroupListComponent {
  groups = input.required<Group[]>();
  activeId = input<string | null>(null);
  
  selectGroup = output<string>();
  createGroup = output<void>();

  onSelect(id: string) {
    this.selectGroup.emit(id);
  }

  onCreate() {
    this.createGroup.emit();
  }

  getGroupColor(name: string): string {
    if (!name) return GROUP_COLORS[0];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % GROUP_COLORS.length;
    return GROUP_COLORS[index];
  }

  getGroupInitials(name: string): string {
    if (!name) return 'GP';
    const words = name.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }
}

