import { getContent } from "@/lib/data";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { Metadata } from "next";

export const metadata: Metadata = {
    title: "Web Development",
    description: "Full-stack web development curriculum including React, Next.js, and Node.js.",
};

export default async function WebDevelopmentPage() {
    const sections = await getContent("sigma-5-dev.json");

    return <DashboardShell sections={sections} title="Web Development" />;
}
