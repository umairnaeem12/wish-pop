"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { canReceivePayouts, COUNTRY_OPTIONS, countryFlag, countryName } from "@/lib/config";

// Cartoon country dropdown with search, replacing the browser's native menu.
export function CountryPicker({
  id,
  name,
  value,
  onChange,
  required,
  disabled,
  placeholder = "Pick your country",
}: {
  id: string;
  name?: string;
  value: string;
  onChange: (code: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  // Only keyboard moves scroll the list; scrolling on hover makes it drift under the mouse.
  const scrollOnMove = useRef(false);

  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COUNTRY_OPTIONS;
    return COUNTRY_OPTIONS.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q);
  }, [query]);

  function openList() {
    if (disabled) return;
    const selected = COUNTRY_OPTIONS.findIndex((c) => c.code === value);
    setQuery("");
    setActive(Math.max(0, selected));
    scrollOnMove.current = true;
    setOpen(true);
  }

  function close(focusTrigger = true) {
    setOpen(false);
    if (focusTrigger) rootRef.current?.querySelector<HTMLButtonElement>("button[data-trigger]")?.focus();
  }

  function choose(code: string) {
    onChange(code);
    close();
  }

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onDown = (e: MouseEvent) => rootRef.current && !rootRef.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open || !scrollOnMove.current) return;
    scrollOnMove.current = false;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, options]);

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) scrollOnMove.current = true;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (options[active]) choose(options[active].code);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={clsx("relative", open && "z-40")}>
      {/* Carries the value for form posts and lets the browser enforce "required". */}
      <input
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        required={required}
        value={value}
        onChange={() => {}}
        onFocus={openList}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0"
      />
      <button
        id={id}
        type="button"
        data-trigger
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key) && !open) {
            e.preventDefault();
            openList();
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className={clsx(
          "flex h-13 w-full items-center gap-3 rounded-2xl border-3 border-ink bg-paper px-4 text-left text-base shadow-pop-sm transition",
          "focus:shadow-pop focus:outline-none focus:ring-4 focus:ring-sunny/70 disabled:cursor-not-allowed disabled:opacity-60",
          open && "shadow-pop ring-4 ring-sunny/70",
        )}
      >
        {value ? (
          <>
            <span className="text-xl leading-none" aria-hidden="true">
              {countryFlag(value)}
            </span>
            <span className="flex-1 truncate font-semibold">{countryName(value)}</span>
          </>
        ) : (
          <span className="flex-1 truncate text-ink-soft/70">{placeholder}</span>
        )}
        <span
          className={clsx("grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-sunny transition-transform duration-200", open && "rotate-180")}
          aria-hidden="true"
        >
          <ChevronDown size={18} strokeWidth={3} />
        </span>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
            className="sticker absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 origin-top overflow-hidden rounded-2xl"
          >
            <div className="border-b-3 border-ink bg-cream p-2">
              <label className="flex items-center gap-2 rounded-xl border-2 border-ink bg-paper px-3">
                <Search size={16} strokeWidth={3} aria-hidden="true" />
                <span className="sr-only">Search countries</span>
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                    scrollOnMove.current = true;
                  }}
                  onKeyDown={onSearchKey}
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={options[active] ? `${listId}-${options[active].code}` : undefined}
                  aria-autocomplete="list"
                  placeholder="Type to search..."
                  className="h-10 w-full bg-transparent text-base font-semibold placeholder:font-normal placeholder:text-ink-soft/60 focus:outline-none"
                />
              </label>
            </div>
            <ul ref={listRef} id={listId} role="listbox" aria-label="Countries" className="max-h-72 overflow-y-auto overscroll-contain p-1.5">
              {options.length === 0 ? (
                <li className="px-3 py-6 text-center font-semibold text-ink-soft">No country matches that 🤔</li>
              ) : (
                options.map((c, i) => {
                  const selected = c.code === value;
                  return (
                    <li
                      key={c.code}
                      id={`${listId}-${c.code}`}
                      data-index={i}
                      role="option"
                      aria-selected={selected}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(c.code)}
                      className={clsx(
                        "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 font-semibold",
                        i === active && "bg-sunny/60",
                        selected && "bg-sunny",
                      )}
                    >
                      <span className="text-xl leading-none" aria-hidden="true">
                        {countryFlag(c.code)}
                      </span>
                      <span className="flex-1 truncate">{c.name}</span>
                      {canReceivePayouts(c.code) ? (
                        <span className="rounded-full border-2 border-ink bg-mint px-2 text-[11px] font-extrabold" title="Wishers here can receive payouts">
                          Payouts
                        </span>
                      ) : null}
                      {selected ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : null}
                    </li>
                  );
                })
              )}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
