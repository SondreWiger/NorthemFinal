'use client';
import { useRouter } from 'next/navigation';

export function SortSelect({ value, hrefs }: { value: 'new' | 'film' | 'focal'; hrefs: Record<'new' | 'film' | 'focal', string> }) {
  const router = useRouter();
  return (
    <select value={value} aria-label="Sort" onChange={(e) => router.push(hrefs[e.target.value as keyof typeof hrefs], { scroll: false })}>
      <option value="new">Newest first</option>
      <option value="film">By film</option>
      <option value="focal">By focal length</option>
    </select>
  );
}
