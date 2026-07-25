import { Component, input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Group } from '../../../../core/models/group.model';
import { GroupService } from '../../../../core/services/group.service';
import { CurrencyFormatPipe } from '../../../../shared/pipes/currency-format.pipe';

@Component({
  selector: 'app-group-summary',
  standalone: true,
  imports: [CommonModule, CurrencyFormatPipe],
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
