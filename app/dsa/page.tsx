import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Data Structures & Algorithms",
    description: "Comprehensive DSA patterns and problem-solving strategies for interview preparation.",
};

export default async function DsaPage() {
    const sections = await getContent("sigma-5.json");

    return <DashboardShell sections={sections} title="Data Structures & Algorithms" />;
}
