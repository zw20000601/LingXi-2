import { AdminAuditLogsClient, AdminStatsClient, AdminStorageGovernanceClient, AdminTaskManagementClient } from "@/components/admin/admin-api-pages";
import { AdminTaskMonitoringClient } from "@/components/admin/task-monitoring-client";

export default function AdminHomePage() {
  return (
    <div className="space-y-6">
      <AdminStatsClient />
      <AdminTaskMonitoringClient />
      <AdminTaskManagementClient />
      <AdminStorageGovernanceClient />
      <AdminAuditLogsClient />
    </div>
  );
}
