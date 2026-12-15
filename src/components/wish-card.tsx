"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "motion/react";
import { categoryOf, countryFlag, countryName } from "@/lib/config";
import type { Wish } from "@/lib/types";
import { Badge } from "./ui/badge";
import { ProgressJar } from "./progress-jar";
import { WishArt } from "./wish-art";

const TILTS = [-1.2, 0.8, -0.6, 1.1, -0.9, 0.5];

export function WishCard({ wish, index = 0 }: { wish: Wish; index?: number }) {
  const cat = categoryOf(wish.category);
  const granted = wish.status === "granted";

  return (
    <motion.article
      initial={{ opacity: 0, y: 24, rotate: 0 }}
      whileInView={{ opacity: 1, y: 0, rotate: TILTS[index % TILTS.length] }}
      viewport={{ once: true, margin: "-40px" }}
      whileHover={{ y: -6, rotate: 0, scale: 1.02 }}
      transition={{ type: "spring", stiffness: 260, damping: 18, delay: (index % 6) * 0.05 }}
      className="sticker group relative flex flex-col overflow-hidden"
    >
      <Link href={`/wish/${wish.id}`} className="absolute inset-0 z-10" aria-label={wish.title} />
      <div className="relative aspect-[16/10] border-b-3 border-ink">
        {wish.image_url ? (
          <Image src={wish.image_url} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        ) : (
          <WishArt category={wish.category} />
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <Badge color={cat.color}>
            {cat.emoji} {cat.label}
          </Badge>
        </div>
        {granted ? (
          <span className="absolute right-3 top-3 rotate-6 rounded-xl border-3 border-ink bg-mint px-3 py-1 font-display text-sm font-bold shadow-pop-sm">
            POPPED! 🎉
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 text-xl font-bold leading-tight">{wish.title}</h3>
        <p className="text-sm font-semibold text-ink-soft">
          {wish.owner?.display_name ?? "A wisher"} · {countryFlag(wish.country)} {wish.city ? `${wish.city}, ` : ""}
          {countryName(wish.country)}
        </p>
        <div className="mt-auto pt-2">
          <ProgressJar raised={wish.raised_cents} goal={wish.amount_cents} size="sm" />
        </div>
      </div>
    </motion.article>
  );
}
