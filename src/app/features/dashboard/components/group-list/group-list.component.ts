import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group } from '../../../../core/models/group.model';

@Component({
  selector: 'app-group-list',
  standalone: true,
  imports: [CommonModule],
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
}
