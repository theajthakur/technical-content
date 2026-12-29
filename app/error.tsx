"use client";

import { useEffect } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { Message } from "@/components/site/Message";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Message title="Courses didn’t load">
      <p>Something went wrong on our side. Reload to try again.</p>
      <button type="button" onClick={() => window.location.reload()} className={buttonStyles()}>Reload</button>
    </Message>
  );
}
