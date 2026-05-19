export interface DashboardProvider {
  id: string;
  name: string;
  monthlyQuota: number;
  remainingQuota: number;
  totalAssigned: number;
}

export interface DashboardAssignment {
  id: string;
  leadId: string;
  customerName: string;
  phone: string;
  city: string;
  serviceName: string;
  providerName: string;
  assignedAt: string;
}

export interface DashboardSnapshot {
  providers: DashboardProvider[];
  assignments: DashboardAssignment[];
  totalLeads: number;
}
