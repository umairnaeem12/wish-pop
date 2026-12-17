import type { Metadata } from "next";
import { Poppy } from "@/components/poppy";
import { Button, ButtonLink } from "@/components/ui/button";
import { verifyUnsubscribe } from "@/lib/email/unsubscribe";
import { confirmUnsubscribe } from "./actions";

export const metadata: Metadata = { title: "Gift emails", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const COPY = {
  done: {
    mood: "wink",
    title: "Gift emails are off",
    body: "We won't email you about gifts any more. You'll still see every update in your notifications on Wishpop.",
  },
  invalid: {
    mood: "sad",
    title: "That link didn't work",
    body: "It may be incomplete or out of date, so nothing was changed. You can turn gift emails off in Settings instead.",
  },
  error: {
    mood: "sad",
    title: "Something went wrong",
    body: "We couldn't update your email setting just now. Please try the link again, or switch gift emails off in Settings.",
  },
} as const;

export default async function UnsubscribedPage({ searchParams }: Props) {
  const { status, u, t } = await searchParams;
  const user = typeof u === "string" ? u : null;
  const token = typeof t === "string" ? t : null;

  if (!status && user && token && verifyUnsubscribe(user, token)) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:py-24">
        <Poppy size={140} mood="wink" />
        <div className="sticker mt-8 w-full p-6 sm:p-8">
          <h1 className="text-4xl font-bold">Turn off gift emails?</h1>
          <p className="mt-4 text-lg text-ink-soft">
            You&apos;ll stop getting emails when someone promises, sends or confirms a gift. Every update still shows in your
            notifications on Wishpop.
          </p>
          <form action={confirmUnsubscribe} className="mt-8 flex flex-wrap justify-center gap-3">
            <input type="hidden" name="u" value={user} />
            <input type="hidden" name="t" value={token} />
            <Button type="submit">Turn off gift emails</Button>
            <ButtonLink href="/" variant="white">
              Keep them on
            </ButtonLink>
          </form>
        </div>
      </div>
    );
  }

  const copy = status === "invalid" || status === "error" ? COPY[status] : COPY.done;
  const done = copy === COPY.done;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:py-24">
      <Poppy size={140} mood={copy.mood} />
      <div className="sticker mt-8 w-full p-6 sm:p-8">
        <h1 className="text-4xl font-bold">{copy.title}</h1>
        <p className="mt-4 text-lg text-ink-soft">{copy.body}</p>
        {done ? (
          <p className="mt-4 font-semibold">Changed your mind? You can turn them back on any time in Settings.</p>
        ) : null}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/settings#emails" variant="sky">
            {done ? "Turn emails back on" : "Open Settings"}
          </ButtonLink>
          <ButtonLink href="/" variant="white">
            Go home
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
