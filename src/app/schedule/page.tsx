import { redirect } from "next/navigation";
import ScheduleBoard from "@/components/schedule/ScheduleBoard";
import { currentUser } from "@/lib/auth/session";
import "./schedule.css";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <ScheduleBoard />;
}
