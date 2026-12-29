import { Container } from "./Container";

/** Full-page notice for errors and missing pages. */
export function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Container className="flex flex-col items-start gap-4 py-20">
      <h1 className="font-display text-4xl font-semibold tracking-tight">{title}</h1>
      {children}
    </Container>
  );
}
