import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Q&A Library",
    description: "A vast collection of programming questions and detailed answers.",
};

export default async function QuestionsPage() {
    const sections = await getContent("plus-library.json");

    return <DashboardShell sections={sections} title="Q&A Library" />;
}
