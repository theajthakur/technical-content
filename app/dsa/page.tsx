import { getContent } from "@/lib/data";
import { PathwayLayout } from "@/components/landing/PathwayLayout";

export default async function DsaPage() {
    const sections = await getContent("sigma-5.json");

    return <PathwayLayout sections={sections} title="Data Structures & Algorithms" />;
}
