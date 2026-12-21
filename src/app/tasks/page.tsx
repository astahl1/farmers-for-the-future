import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import TaskBoard from "@/components/tasks/TaskBoard";

export const metadata: Metadata = { title: "Tasks · Farmers for the Future" };

export default function TasksPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/tasks" />
      <TaskBoard />
    </div>
  );
}
