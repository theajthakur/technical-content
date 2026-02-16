import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function WebDevelopmentPage() {
    const sections = await getContent("sigma-5-dev.json");

    return <DashboardShell sections={sections} title="Web Development" />;
}
