import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Code2, Database, MessageCircleQuestion } from "lucide-react";

const pathways = [
  {
    title: "Web Development",
    description: "Master full-stack web development with modern technologies.",
    icon: Code2,
    href: "/web-development",
    color: "text-blue-500",
  },
  {
    title: "Data Structures & Algorithms",
    description: "Ace your coding interviews with comprehensive DSA patterns.",
    icon: Database,
    href: "/dsa",
    color: "text-green-500",
  },
  {
    title: "Q&A Library",
    description: "Explore a vast library of programming questions and answers.",
    icon: MessageCircleQuestion,
    href: "/questions",
    color: "text-purple-500",
  },
];

export default function Page() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50/50 p-6 dark:bg-zinc-950">
      <div className="mx-auto max-w-5xl space-y-8 text-center">
        <div className="space-y-4">
          <h2 className="text-xl font-medium text-primary">TCM Technical Content Manager</h2>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            Choose Your Learning Path
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
            Select a comprehensive curriculum to start your journey. Each pathway
            is designed to take you from basics to advanced concepts.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pathways.map((pathway) => (
            <Link key={pathway.title} href={pathway.href} className="group">
              <Card className="h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:border-primary/50">
                <CardHeader>
                  <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-secondary/50 ${pathway.color} group-hover:bg-secondary transition-colors`}>
                    <pathway.icon className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-xl">{pathway.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base">
                    {pathway.description}
                  </CardDescription>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
