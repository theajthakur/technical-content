"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Code2, Database, MessageCircleQuestion, Home } from "lucide-react";
import { cn } from "@/lib/utils";

const pathways = [
    {
        title: "Web Development",
        icon: Code2,
        href: "/web-development",
        color: "text-blue-500",
    },
    {
        title: "DSA",
        icon: Database,
        href: "/dsa",
        color: "text-green-500",
    },
    {
        title: "Q&A",
        icon: MessageCircleQuestion,
        href: "/questions",
        color: "text-purple-500",
    },
];

export function PrimarySidebarMobile() {
    const pathname = usePathname();

    return (
        <nav className="flex sm:flex-col justify-center sm:justify-start pt-8 sm:pt-0 gap-4 w-full items-center">
            <Link
                href="/"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary/20"
            >
                <Home className="h-6 w-6" />
                <span className="sr-only">Home</span>
            </Link>

            {pathways.map((pathway) => {
                const isActive = pathname.startsWith(pathway.href);
                return (
                    <Link
                        key={pathway.href}
                        href={pathway.href}
                        className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-lg transition-all",
                            isActive ? "bg-accent text-accent-foreground shadow-sm ring-1 ring-ring" : "text-muted-foreground",
                            isActive && pathway.color
                        )}
                    >
                        <pathway.icon className="h-6 w-6" />
                        <span className="sr-only">{pathway.title}</span>
                    </Link>
                );
            })}
        </nav>
    );
}

export function PrimarySidebar() {
    const pathname = usePathname();

    return (
        <aside className="fixed left-0 top-0 z-40 hidden h-screen w-16 flex-col items-center border-r bg-background py-4 md:flex">
            <Link
                href="/"
                className="mb-8 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary/20"
            >
                <Home className="h-6 w-6" />
                <span className="sr-only">Home</span>
            </Link>

            <nav className="flex flex-1 flex-col gap-4">
                {pathways.map((pathway) => {
                    const isActive = pathname.startsWith(pathway.href);
                    return (
                        <Link
                            key={pathway.href}
                            href={pathway.href}
                            className={cn(
                                "flex h-10 w-10 items-center justify-center rounded-lg transition-all hover:bg-accent",
                                isActive ? "bg-accent text-accent-foreground shadow-sm ring-1 ring-ring" : "text-muted-foreground",
                                isActive && pathway.color
                            )}
                            title={pathway.title}
                        >
                            <pathway.icon className="h-6 w-6" />
                            <span className="sr-only">{pathway.title}</span>
                        </Link>
                    );
                })}
            </nav>
        </aside>
    );
}
