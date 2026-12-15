"use client";

import { motion } from "motion/react";
import { Poppy } from "@/components/poppy";

export function CheckEmail({ email, what }: { email: string; what: string }) {
  return (
    <motion.div
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className="flex flex-col items-center gap-3 py-4 text-center"
      role="status"
    >
      <Poppy size={110} mood="wow" />
      <h2 className="text-2xl font-bold">Check your inbox! 📬</h2>
      <p className="max-w-sm text-ink-soft">
        We sent {what} to <strong className="text-ink">{email}</strong>. Open it on this device to continue.
      </p>
      <p className="text-sm text-ink-soft">Nothing there after a minute? Peek in your spam folder.</p>
    </motion.div>
  );
}
