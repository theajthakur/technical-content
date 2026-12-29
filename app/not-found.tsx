import Link from "next/link";
import { buttonStyles } from "@/components/site/button-styles";
import { Message } from "@/components/site/Message";

export default function NotFound() {
  return (
    <Message title="We can’t find that page">
      <p>The course or lesson may have moved, or it isn’t open yet.</p>
      <Link href="/" className={buttonStyles()}>See all courses</Link>
    </Message>
  );
}
