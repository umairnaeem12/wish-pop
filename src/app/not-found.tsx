import { Poppy } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <Poppy size={150} mood="sad" />
      <h1 className="mt-6 text-5xl font-bold">Oops, this wish floated away</h1>
      <p className="mt-4 text-lg text-ink-soft">We couldn&apos;t find that page. It may have been moved, hidden or never existed.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Go home</ButtonLink>
        <ButtonLink href="/explore" variant="sky">
          Explore wishes
        </ButtonLink>
      </div>
    </div>
  );
}
