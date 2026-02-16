import { getContent } from "@/lib/data";
import { PathwayLayout } from "@/components/landing/PathwayLayout";

export default async function WebDevelopmentPage() {
    const sections = await getContent("sigma-5-dev.json");

    return <PathwayLayout sections={sections} title="Web Development Results" />;
}
