"use client";

import Image from "next/image";
import Link from "next/link";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { ImagePlus, Trash2 } from "lucide-react";
import { useActionState, useRef, useState, type ChangeEvent } from "react";
import { createWish, type PostWishState } from "@/app/wishes/new/actions";
import { CATEGORIES, MAX_WISH_CENTS, MIN_WISH_CENTS, categoryOf, cityIsOtherCountry, countryFlag, countryName, type CategoryId } from "@/lib/config";
import { formatUsd } from "@/lib/money";
import { createClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FormError, Input, Label, Textarea } from "@/components/ui/field";
import { WishArt } from "@/components/wish-art";
import { Poppy } from "@/components/poppy";
import { charCount } from "@/lib/text";

const STEPS = ["Your wish", "Your story", "The cost", "Pop it!"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function PostWishForm({ userId, credits, country }: { userId: string; credits: number; country: string }) {
  const [state, action, pending] = useActionState<PostWishState, FormData>(createWish, null);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId | "">("");
  const [story, setStory] = useState("");
  const [amount, setAmount] = useState("");
  const [city, setCity] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [preview, setPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const amountCents = Math.round(Number(amount || 0) * 100);

  function validate(s: number) {
    if (s === 0) {
      if (charCount(title.trim()) < 5) return "Give your wish a title of at least 5 characters.";
      if (!category) return "Pick a category for your wish.";
    }
    if (s === 1) {
      if (charCount(story.trim()) < 30) return "Tell us a little more: at least 30 characters.";
      if (uploading) return "Hang on, your photo is still uploading.";
    }
    if (s === 2) {
      if (!Number.isFinite(amountCents) || amountCents < MIN_WISH_CENTS)
        return `Wishes start at ${formatUsd(MIN_WISH_CENTS, { compact: true })}.`;
      if (amountCents > MAX_WISH_CENTS) return `Wishes can be up to ${formatUsd(MAX_WISH_CENTS, { compact: true })}.`;
    }
    return "";
  }

  function go(to: number) {
    if (to > step) {
      const problem = validate(step);
      if (problem) {
        setError(problem);
        return;
      }
    }
    setError("");
    setDir(to > step ? 1 : -1);
    setStep(to);
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ext = PHOTO_TYPES[file.type];
    if (!ext) return setError("Photos must be JPG, PNG or WebP.");
    if (file.size > MAX_PHOTO_BYTES) return setError("That photo is over 5 MB. Try a smaller one.");

    setError("");
    setUploading(true);
    setPreview(URL.createObjectURL(file));
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from("wish-images")
      .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
    setUploading(false);
    if (uploadError) {
      setPreview("");
      setError("The photo did not upload. You can try again or skip it.");
      return;
    }
    setImageUrl(supabase.storage.from("wish-images").getPublicUrl(path).data.publicUrl);
  }

  function removePhoto() {
    setImageUrl("");
    setPreview("");
  }

  const cat = category ? categoryOf(category) : null;
  const shownError = error || (state && !state.ok ? state.message : "");

  return (
    <form
      action={action}
      className="sticker overflow-hidden"
      noValidate
      onSubmit={(e) => {
        // Spending a credit only ever happens from the review step.
        if (step < STEPS.length - 1) e.preventDefault();
      }}
      onKeyDown={(e) => {
        // Enter moves to the next step instead of submitting half a wish.
        if (e.key === "Enter" && step < STEPS.length - 1 && !(e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
          go(step + 1);
        }
      }}
    >
      <div className="flex items-center gap-3 border-b-3 border-ink bg-sunny px-5 py-4 sm:px-8">
        <ol className="flex flex-1 items-center gap-2" aria-label="Steps">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-1 items-center gap-2">
              <motion.span
                animate={{ scale: i === step ? 1.15 : 1 }}
                className={clsx(
                  "grid size-8 shrink-0 place-items-center rounded-full border-3 border-ink font-display text-sm font-bold",
                  i < step ? "bg-mint" : i === step ? "bg-bubblegum" : "bg-paper",
                )}
                aria-current={i === step ? "step" : undefined}
              >
                {i < step ? "✓" : i + 1}
              </motion.span>
              <span className={clsx("hidden font-display text-sm font-bold sm:block", i !== step && "opacity-60")}>{label}</span>
              {i < STEPS.length - 1 ? <span className="h-1 flex-1 rounded-full bg-ink/20" /> : null}
            </li>
          ))}
        </ol>
      </div>

      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="story" value={story} />
      <input type="hidden" name="amount" value={amount} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="image_url" value={imageUrl} />

      <div className="relative overflow-hidden p-5 sm:p-8">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div
            key={step}
            custom={dir}
            initial={{ x: dir * 60, opacity: 0, rotate: dir * 1.5 }}
            animate={{ x: 0, opacity: 1, rotate: 0 }}
            exit={{ x: dir * -60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            {step === 0 ? (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="wish-title" hint={`${charCount(title)}/90`}>
                    What do you wish for?
                  </Label>
                  <Input
                    id="wish-title"
                    maxLength={90}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="A laptop so I can finish my course"
                    autoFocus
                  />
                </div>
                <fieldset>
                  <legend className="mb-3 font-display text-base font-semibold">Pick a category</legend>
                  <div className="flex flex-wrap gap-2.5">
                    {CATEGORIES.map((c) => (
                      <motion.button
                        key={c.id}
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setCategory(c.id)}
                        aria-pressed={category === c.id}
                        className={clsx(
                          "rounded-full border-3 border-ink px-4 py-2 font-display font-semibold transition",
                          category === c.id ? "-translate-y-0.5 shadow-pop" : "bg-paper shadow-pop-sm hover:-translate-y-0.5",
                        )}
                        style={category === c.id ? { backgroundColor: c.color } : undefined}
                      >
                        {c.emoji} {c.label}
                      </motion.button>
                    ))}
                  </div>
                </fieldset>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="wish-story" hint={`${charCount(story)}/3000`}>
                    Tell your story
                  </Label>
                  <Textarea
                    id="wish-story"
                    maxLength={3000}
                    value={story}
                    onChange={(e) => setStory(e.target.value)}
                    className="min-h-48"
                    placeholder="Who you are, why this matters, and what will change when it is granted. Honest and simple works best."
                    autoFocus
                  />
                  <p className="mt-2 text-sm text-ink-soft">Tip: wishes with a clear reason and a specific item get granted faster.</p>
                </div>
                <div>
                  <p className="mb-2 font-display text-base font-semibold">
                    Add a photo <span className="font-sans text-sm font-normal text-ink-soft">(optional)</span>
                  </p>
                  <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onPhoto} aria-label="Upload a photo" />
                  {preview ? (
                    <div className="relative aspect-16/10 w-full max-w-sm overflow-hidden rounded-2xl border-3 border-ink shadow-pop-sm">
                      <Image src={preview} alt="Your wish photo" fill unoptimized className="object-cover" />
                      {uploading ? (
                        <div className="absolute inset-0 grid place-items-center bg-paper/70 font-display font-bold">Uploading...</div>
                      ) : (
                        <button
                          type="button"
                          onClick={removePhoto}
                          aria-label="Remove photo"
                          className="absolute right-2 top-2 grid size-10 place-items-center rounded-full border-3 border-ink bg-paper shadow-pop-sm"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full max-w-sm flex-col items-center gap-2 rounded-2xl border-3 border-dashed border-ink bg-cloud/50 px-4 py-8 font-semibold transition hover:bg-cloud"
                    >
                      <ImagePlus size={30} />
                      Choose a photo
                      <span className="text-xs font-normal text-ink-soft">JPG, PNG or WebP, up to 5 MB</span>
                    </button>
                  )}
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-6">
                <div>
                  <Label htmlFor="wish-amount" hint={`${formatUsd(MIN_WISH_CENTS, { compact: true })} to ${formatUsd(MAX_WISH_CENTS, { compact: true })}`}>
                    How much does it cost? (USD)
                  </Label>
                  <div className="relative max-w-xs">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-xl font-bold">$</span>
                    <Input
                      id="wish-amount"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                      className="pl-9 font-display text-2xl font-bold"
                      placeholder="150"
                      autoFocus
                    />
                  </div>
                  <p className="mt-2 text-sm text-ink-soft">
                    Granters send money straight to you using your payment details. Wishpop takes no fee from gifts.
                  </p>
                </div>
                <div>
                  <Label htmlFor="wish-city" hint="Optional">
                    City or town
                  </Label>
                  <Input id="wish-city" maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} placeholder="Lahore" className="max-w-xs" />
                  <p className="mt-2 text-sm text-ink-soft">Just your city or town. Your country comes from your Settings.</p>
                  {cityIsOtherCountry(city, country) ? (
                    <p role="status" className="mt-2 rounded-2xl border-2 border-ink bg-tangerine/40 px-3 py-2 text-sm font-semibold">
                      &ldquo;{city.trim()}&rdquo; is a country, not a city. Your wish will show {countryFlag(country)} {countryName(country)} as
                      the country. If that is wrong, change it in{" "}
                      <Link href="/settings" target="_blank" rel="noopener" className="underline">
                        Settings
                      </Link>{" "}
                      (opens in a new tab) before you post.
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm text-ink-soft">
                    Shown as {countryFlag(country)} {city ? `${city}, ` : ""}
                    {countryName(country)}
                  </p>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="grid items-start gap-6 md:grid-cols-[1fr_0.8fr]">
                <article className="overflow-hidden rounded-3xl border-3 border-ink bg-paper shadow-pop">
                  <div className="relative aspect-16/10 border-b-3 border-ink">
                    {preview ? <Image src={preview} alt="" fill unoptimized className="object-cover" /> : <WishArt category={category || "other"} />}
                    {cat ? (
                      <div className="absolute left-3 top-3">
                        <Badge color={cat.color}>
                          {cat.emoji} {cat.label}
                        </Badge>
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-2 p-5">
                    <h3 className="text-xl font-bold leading-tight">{title}</h3>
                    <p className="text-sm font-semibold text-ink-soft">
                      {countryFlag(country)} {city ? `${city}, ` : ""}
                      {countryName(country)}
                    </p>
                    <p className="line-clamp-4 text-sm">{story}</p>
                    <p className="font-display text-2xl font-bold">{formatUsd(amountCents)}</p>
                  </div>
                </article>
                <div className="flex flex-col items-center gap-3 rounded-3xl border-3 border-dashed border-ink p-5 text-center">
                  <Poppy size={90} mood="wow" />
                  <p className="font-display text-xl font-bold">Ready to pop?</p>
                  <p className="text-sm font-semibold">
                    Uses <strong>1 credit</strong>. You have <strong>{credits}</strong>.
                  </p>
                  <p className="text-xs text-ink-soft">Your wish goes live straight away. You can track it from your dashboard.</p>
                </div>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>

        <div className="mt-6">
          <FormError>{shownError}</FormError>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          {step > 0 ? (
            <Button type="button" variant="white" onClick={() => go(step - 1)} disabled={pending}>
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            // Distinct keys stop React reusing this node as the submit button mid-click.
            <Button key="next" type="button" onClick={() => go(step + 1)} disabled={uploading}>
              Next
            </Button>
          ) : (
            <Button key="submit" type="submit" size="lg" disabled={pending || uploading}>
              {pending ? "Popping..." : "✨ Post my wish"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
