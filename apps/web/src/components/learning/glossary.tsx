"use client";
// /academy/glossary: every term the lessons introduce, in both languages, with the lesson that explains it.
import Link from "next/link";
import { useState } from "react";
import terms from "@/content/learn/terms.json";
import { lessonHome } from "@/lib/learning/content";
import { LearnShell } from "./shell";

const plain = (s: string) => s.toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

export function Glossary() {
  const [q, setQ] = useState("");
  const hit = terms.filter((t) => plain(`${t.ar} ${t.en}`).includes(plain(q.trim())));
  return (
    <LearnShell>
      <h1 className="text-3xl font-bold">المصطلحات</h1>
      <label className="mt-5 block max-w-md">
        <span className="mb-1.5 block">ابحث بالعربية أو الإنجليزية</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="ps-focus h-12 w-full rounded-xl border border-ps-rule-strong bg-ps-card px-4" />
      </label>
      <p role="status" className="ps-tnum mt-3 text-sm text-ps-ink-2">{hit.length ? `${hit.length} مصطلحاً` : "لا نتيجة. جرّب كلمة أقصر."}</p>
      <ul className="mt-3 divide-y divide-ps-rule rounded-2xl border border-ps-rule bg-ps-card empty:hidden">
        {hit.map((t) => (
          <li key={t.en}>
            <Link href={`/academy/lesson?id=${t.lesson}`} className="ps-focus grid gap-x-4 px-5 py-3 hover:bg-ps-paper-2 sm:grid-cols-[1fr_1fr_1.2fr] sm:items-center">
              <span className="font-semibold">{t.ar}</span>
              <bdi dir="ltr" className="text-start text-ps-ink-2 sm:text-end">{t.en}</bdi>
              <span className="text-sm text-ps-ink-2">درس: {lessonHome(t.lesson)?.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </LearnShell>
  );
}
