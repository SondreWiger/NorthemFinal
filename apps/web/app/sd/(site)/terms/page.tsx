import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/shots/ui/legal';
import { CONTACT } from '@/shots/ui/site';

export const metadata: Metadata = { title: 'Terms of service', alternates: { canonical: '/terms' } };

export default function Terms() {
  return (
    <Legal title="Terms of service" intro="These terms cover your use of Stillroom at sd.northem.group. By making an account or using Stillroom you agree to them.">
      <h2>1. Who runs Stillroom</h2>
      <p>Stillroom is a tool made and run by Northem. You can reach us at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>2. Your account</h2>
      <p>Stillroom signs you in with a Northem account, the same account used by the Northem portal and the other Northem tools. You need to be at least 16 to make one. Keep your password to yourself; you are responsible for what happens under your account. Tell us straight away if you think someone else has used it.</p>

      <h2>3. What you add</h2>
      <p>You keep every right you have in the films, stills, notes and collections you add. You give us permission to store them, show them to the people you share them with, and send them to Cinderra when you ask us to, only so that Stillroom works for you. That permission ends when you delete the content, apart from backups that expire on their own.</p>
      <p>Stillroom is free to use. Each film and collection has a visibility setting: only you, your company, or everyone. Films and stills meant for everyone go through review first: a Northem reviewer checks each pack you send and approves or rejects it, with a reason if it is rejected. Approved stills stay in the public library until you or we remove them. We may also edit details that are clearly wrong. Stills are stored as files with long random addresses so that a Cinderra board can show them; anyone who has such an address can open that file.</p>
      <p>Approved films also get a public page anyone can see without an account, with a handful of their stills and the credits, so people can find them through search engines. The full set of stills and the search need an account. What reviewers accept is described in the <Link href="/guidelines">guidelines</Link>.</p>
      <p><b>Notes.</b> Notes on stills are private unless you choose to share them. Shared notes are shown to everyone who can see the still, with your name. Keep them to the guidelines; reviewers may remove shared notes that break them.</p>
      <p><b>Share links.</b> When you turn on a share link for a collection, anyone with the link can see its stills without an account. Turning the link off ends access straight away.</p>

      <h2>4. Other people’s pictures</h2>
      <p>Film stills belong to the people who made the films. Stillroom is a reference and planning tool. Only add pictures you have the right to use, or that the law lets you use for reference, study or criticism. Don’t use Stillroom to publish other people’s work. If you hold the rights to a picture on Stillroom and want it removed, follow the steps on the <Link href="/copyright">copyright page</Link>. We take it down when the claim is reasonable.</p>

      <h2>5. The frame generator</h2>
      <p>The frame generator reads video files in your browser; the video is not uploaded, only the frames you pick. For a YouTube link, our server asks YouTube for the video’s stream and passes it to your browser so you can pick frames. Use it only for videos you are allowed to take reference frames from, and follow YouTube’s terms. YouTube can refuse these requests, so the feature may not always work.</p>

      <h2>6. Fair use of the service</h2>
      <ul>
        <li>Don’t upload anything illegal, hateful, sexual content involving minors, or other people’s private information.</li>
        <li>Don’t try to get round the access settings, read other people’s private content, or break or overload the service.</li>
        <li>Don’t scrape Stillroom or copy the library in bulk with scripts.</li>
        <li>Don’t resell access or use Stillroom to send spam.</li>
      </ul>
      <p>We may remove content or suspend an account that breaks these rules. Where we can, we tell you first and explain why.</p>

      <h2>7. The service</h2>
      <p>Stillroom is new and still changing. We work to keep it running and your content safe, but we can’t promise it will always be available or free of mistakes, and we provide it as it is. Keep your own copies of anything you can’t afford to lose. As far as the law allows, we are not liable for indirect losses or for losing content. Nothing in these terms limits rights you have under consumer law.</p>

      <h2>8. Ending</h2>
      <p>You can stop using Stillroom at any time. You can download or delete your Stillroom content from your <Link href="/account">account page</Link>. To delete the Northem account itself, use the portal or write to us. We may end the service with reasonable notice, and you will have time to take your content out.</p>

      <h2>9. Changes and law</h2>
      <p>If we change these terms in a way that matters, we tell you in Stillroom or by email before the change applies. Norwegian law governs these terms.</p>
    </Legal>
  );
}
