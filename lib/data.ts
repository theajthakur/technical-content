import fs from "fs";
import path from "path";
import { Section } from "@/lib/types/content";

export async function getContent(filename: string): Promise<Section[]> {
    const filePath = path.join(process.cwd(), "public", "content", filename);
    const fileContents = fs.readFileSync(filePath, "utf8");
    return JSON.parse(fileContents);
}
