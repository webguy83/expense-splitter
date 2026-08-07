import { Component, input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group } from '../../../../core/models/group.model';
import { GroupService } from '../../../../core/services/group.service';
import { CurrencyFormatPipe } from '../../../../shared/pipes/currency-format.pipe';

import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-group-summary',
  standalone: true,
  imports: [
    CommonModule, 
    CurrencyFormatPipe,
    MatCardModule,
    MatIconModule,
    MatTooltipModule
  ],
  templateUrl: './group-summary.component.html',
  styleUrl: './group-summary.component.css'
})
export class GroupSummaryComponent {
  group = input.required<Group>();
  currency = input.required<string>();

  private groupService = inject(GroupService);

  // Bind to the parent computed service metrics
  metrics = this.groupService.activeGroupMetrics;
}
