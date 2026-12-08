import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/shots/ui/legal';
import { CONTACT } from '@/shots/ui/site';

export const metadata: Metadata = { title: 'Privacy policy', alternates: { canonical: '/privacy' } };

export default function Privacy() {
  return (
    <Legal title="Privacy policy" intro="What Stillroom stores about you, why, who helps us run it, and what you can ask of us.">
      <h2>Who is responsible</h2>
      <p>Northem runs Stillroom and is responsible for the personal data in it. Questions and requests go to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>What we store</h2>
      <ul>
        <li><b>Your Northem account:</b> name, email address and a securely hashed password. The account is shared with the other Northem tools.</li>
        <li><b>Your profile:</b> the name and profile picture you choose. They are shown next to your shared notes and to reviewers.</li>
        <li><b>What you add:</b> films, stills, the details you fill in, notes and marks on stills, collections and their share links, and a record of what you sent to Cinderra. For each uploaded file we also keep a fingerprint (a hash) so the same still isn’t added to a film twice.</li>
        <li><b>Sign-in data:</b> the cookies that keep you signed in (see the <Link href="/cookies">cookie policy</Link>).</li>
        <li><b>Technical logs:</b> our hosting provider keeps short-lived request logs (IP address, time, page) to run and protect the service.</li>
      </ul>
      <p>We don’t use advertising or tracking tools, and we don’t sell data.</p>
      <p><b>Videos in the frame generator</b> are read in your browser and never uploaded; only the frames you pick are. To read unusual video and picture formats, your browser downloads a video decoder (ffmpeg) from jsDelivr or unpkg, two public file hosts, which see your IP address like any website you load. When you open a YouTube link, our server sends the video’s address to YouTube to get its stream; YouTube sees our server, not you.</p>

      <h2>Why we use it</h2>
      <ul>
        <li>To give you the service you signed up for: your account, your library, collections and Cinderra boards (contract).</li>
        <li>To keep the service secure and fix problems (legitimate interest).</li>
        <li>To send emails about your account, such as confirming your address or resetting your password, and to tell you when a pack you sent has been reviewed (contract).</li>
      </ul>

      <h2>Who sees your content</h2>
      <p>You decide per film and per collection: only you, the members of your company on Northem, or everyone. Before a film or a pack of stills goes public, Northem reviewers see it together with your name and the note you wrote. In the public library, other people can see the stills and details you added. Approved public films have a public page with a few stills and credits. Shared notes show your name to everyone who can see the still. Collection share links show the collection to anyone with the link until you turn it off. Stills are stored as files with long random addresses so that Cinderra boards and share links can show them; anyone with such an address can open the file. When you send stills to Cinderra, the stills and their details go to a board in your Cinderra account.</p>

      <h2>Who helps us</h2>
      <p>We use Supabase (database, sign-in and file storage), Vercel (hosting) and Resend (account emails). They process data only on our instructions. Some of them may process data outside the EEA; when they do, they use the safeguards the GDPR requires, such as the EU standard contractual clauses.</p>

      <h2>How long we keep it</h2>
      <p>We keep your content while your account exists or until you delete it. You can download all your Stillroom data, or delete all your Stillroom content, from your <Link href="/account">account page</Link>. If you ask us to delete your Northem account, we delete it and its content within 30 days, except where the law requires us to keep something.</p>

      <h2>Your rights</h2>
      <p>You can ask for a copy of your data, have it corrected or deleted, get it in a portable format, and object to or restrict how we use it. Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. You can also complain to the Norwegian Data Protection Authority (Datatilsynet) or the data protection authority where you live.</p>

      <h2>Changes</h2>
      <p>If this policy changes in a way that matters, we tell you in Stillroom or by email.</p>
    </Legal>
  );
}
