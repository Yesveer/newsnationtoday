import { AnalyticsView } from "@/components/admin/analytics/analytics-view";
import { PermissionGate } from "@/components/admin/permission-gate";

export const metadata = { title: "एनालिटिक्स" };

export default function AnalyticsPage() {
  return (
    <PermissionGate permission="settings.manage">
      <AnalyticsView />
    </PermissionGate>
  );
}
