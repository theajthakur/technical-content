import { getContent } from "@/lib/data";
import { PathwayLayout } from "@/components/landing/PathwayLayout";

export default async function QuestionsPage() {
    const sections = await getContent("plus-library.json");

    return <PathwayLayout sections={sections} title="Q&A Library" />;
}
