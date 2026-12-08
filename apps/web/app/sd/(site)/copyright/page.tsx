import type { Metadata } from 'next';
import { Legal } from '@/shots/ui/legal';
import { CONTACT } from '@/shots/ui/site';

export const metadata: Metadata = {
  title: 'Copyright and removal requests',
  description: 'How rights holders ask for stills to be removed from Stillroom.',
  alternates: { canonical: '/copyright' },
};

export default function Copyright() {
  return (
    <Legal title="Copyright and removal requests" intro="The stills in Stillroom belong to the people who made the films. They are shown in small numbers, with credits, as reference for study and planning. If you hold the rights and want something removed, we will do it.">
      <h2>1. Asking for removal</h2>
      <p>Write to <a href={`mailto:${CONTACT}?subject=Stillroom%20removal%20request`}>{CONTACT}</a> with:</p>
      <ul>
        <li>the film, and links to the stills or the film page in Stillroom (or say “all stills from this film”);</li>
        <li>who you are and your connection to the rights (for example the producer, distributor or their representative);</li>
        <li>a way to reach you.</li>
      </ul>
      <p>We aim to answer within five working days. While we look into a clear request, we hide the stills from the public library.</p>

      <h2>2. What happens to the uploader</h2>
      <p>We tell the person who sent the pack that it was removed and why. Accounts that keep sending material they have been told to stop sending lose the right to send packs.</p>

      <h2>3. If you think a removal was a mistake</h2>
      <p>Write to the same address and explain why you have the right to share the stills. We will look at it again.</p>

      <h2>4. Credits</h2>
      <p>If a credit or a technical detail on a film is wrong, the same address works. People who worked on a film can also be added as reviewers for it.</p>
    </Legal>
  );
}
