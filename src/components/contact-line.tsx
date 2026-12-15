import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/env";

export function ContactLine({ topic }: { topic: string }) {
  if (SUPPORT_EMAIL) {
    return (
      <p>
        {topic} Email us at{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="font-bold underline">
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
    );
  }
  return (
    <p>
      {topic} Use the 🚩 Report button on any wish for anything about a wish, and{" "}
      <Link href="/settings" className="font-bold underline">
        Settings
      </Link>{" "}
      to change your details. Our support address will be listed here.
    </p>
  );
}
