import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import WorkforceBoard from "@/components/tasks/WorkforceBoard";

export const metadata: Metadata = { title: "Workforce and task management" };

export default function TasksPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/tasks" />
      <WorkforceBoard />
    </div>
  );
}
