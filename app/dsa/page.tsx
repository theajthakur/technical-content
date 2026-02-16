import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function DsaPage() {
    const sections = await getContent("sigma-5.json");

    return <DashboardShell sections={sections} title="Data Structures & Algorithms" />;
}
