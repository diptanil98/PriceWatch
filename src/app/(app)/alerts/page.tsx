import type { Metadata } from "next";
import { AlertsView } from "@/components/alerts/AlertsView";

export const metadata: Metadata = { title: "Alerts & History" };

export default function AlertsPage() {
  return <AlertsView />;
}
