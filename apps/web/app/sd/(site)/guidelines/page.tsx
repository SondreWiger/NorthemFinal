import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/shots/ui/legal';
import { CONTACT } from '@/shots/ui/site';

export const metadata: Metadata = {
  title: 'Guidelines',
  description: 'What belongs in Stillroom, how packs are reviewed, and how to write notes others will read.',
  alternates: { canonical: '/guidelines' },
};

export default function Guidelines() {
  return (
    <Legal title="Guidelines" intro="Stillroom works because the library is clean and the details are right. These are the rules reviewers use, and the ones we ask everyone to keep to.">
      <h2>1. What a good pack looks like</h2>
      <ul>
        <li><b>Clean frames.</b> No player controls, subtitles, logos, watermarks, black bars added by a player, or screenshots of screens.</li>
        <li><b>Full quality.</b> Use the best source you have. Grab frames from the file itself (the frame generator does this) rather than screenshotting.</li>
        <li><b>One film per pack.</b> Every still must be from the film it is filed under.</li>
        <li><b>Details you know are true.</b> Leave a field empty rather than guess. If you worked on the film, say so in the pack note.</li>
        <li><b>Say where the stills come from</b> in the pack note: your own production, a press kit, a disc, a screener.</li>
        <li><b>Not too many.</b> Pick the frames that teach something: the key setups, not every shot.</li>
      </ul>

      <h2>2. What we don’t accept</h2>
      <ul>
        <li>Pictures that aren’t from a film, series, ad, music video or other moving-picture work.</li>
        <li>Sexual content involving minors, real gore, or anything illegal to share. These are removed and reported.</li>
        <li>Material you have been asked not to share, such as an unreleased film under embargo.</li>
        <li>Private or company stills filed as public. Use private or company visibility for work in progress.</li>
      </ul>

      <h2>3. How review works</h2>
      <p>Packs for public films wait for a reviewer from Northem. Most are looked at within a few days. A reviewer either approves the pack, which puts its stills in the public library, or rejects it with a reason you can read under Submissions. You can fix what was wrong and send it again. Private and company films skip review because only you or your company see them.</p>

      <h2>4. Notes on stills</h2>
      <ul>
        <li>Notes are private unless you tick <b>Share</b>. Shared notes are read by everyone who can see the still.</li>
        <li>Shared notes are for craft: how a shot was lit, which lens, why it works. Be specific and kind.</li>
        <li>No ads, no personal information about other people, nothing hateful. Reviewers remove shared notes that break these rules.</li>
      </ul>

      <h2>5. Rights</h2>
      <p>Stills are shared as reference for study, criticism and planning. If you hold the rights to a film and want stills removed, see <Link href="/copyright">Copyright</Link> or write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </Legal>
  );
}
