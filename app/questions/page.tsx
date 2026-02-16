import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function QuestionsPage() {
    const sections = await getContent("plus-library.json");

    return <DashboardShell sections={sections} title="Q&A Library" />;
}
