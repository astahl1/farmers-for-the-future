import type { Metadata } from "next";
import LegalPage, { ContactEmail, Section } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy",
  description: `What ${BRAND.name} collects, what it is used for, and who it is shared with.`,
};

// Keep this in step with what the app stores (src/db/schema.ts) and the services it calls.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={
        <p>
          {BRAND.name} is run by {LEGAL.businessName} (&ldquo;we&rdquo;). Your farm records are yours. We use them to run the app for you. We
          don&apos;t sell them, and there are no ads.
        </p>
      }
    >
      <Section title="What we collect">
        <p>Most of what we hold is what you type in or upload:</p>
        <ul>
          <li>
            <strong>Your account:</strong> your name, email address, password and, if you add one, a profile picture. The password is stored
            only in scrambled (hashed) form, so we can&apos;t read it.
          </li>
          <li>
            <strong>Your farm:</strong> its name, type, legal name, phone number and address.
          </li>
          <li>
            <strong>Your land:</strong> field boundaries, tax parcels and the owner&apos;s name on the public parcel record.
          </li>
          <li>
            <strong>Your records:</strong> crops, seed, fertilizer, sprays, hours, yields, costs, prices, plans, tasks, herd counts and milk.
          </li>
          <li>
            <strong>Your equipment:</strong> photos, serial numbers, hours, values and notes. Photos are redrawn in your browser before they
            upload, which removes the location a phone stores in them.
          </li>
          <li>
            <strong>Your workers:</strong> the names, phone numbers, email addresses and certifications you enter, and whether each person
            agreed to text messages.
          </li>
        </ul>
        <p>
          Like any website, ours also receives your internet (IP) address and basic details about your browser and the pages you ask for. We
          use the IP address to slow down people guessing passwords, and our hosting company keeps request logs to run and protect the
          service.
        </p>
      </Section>

      <Section title="Cookies and tracking">
        <p>
          We use one cookie. It keeps you signed in for up to 30 days and is removed when you sign out. We don&apos;t use advertising
          or analytics trackers, and we don&apos;t follow you across other websites. Because of that, the site works the same way whether
          or not your browser sends a &ldquo;Do Not Track&rdquo; signal.
        </p>
      </Section>

      <Section title="How we use it">
        <p>
          We use your information to show you your records, work out things like profit per acre and planting advice, keep your account
          secure, fix problems, answer you when you write to us, and meet legal duties. We look at an account&apos;s records only when we
          need to for one of those reasons.
        </p>
      </Section>

      <Section title="Who else receives it">
        <p>These services help run the app. Each gets only what its job needs:</p>
        <ul>
          <li>
            <strong>Vercel</strong> hosts the site, and <strong>Neon</strong> hosts the database where your records are kept.
          </li>
          <li>
            <strong>Anthropic</strong>, which makes the Claude AI, receives an equipment photo when you ask the app to fill in the details from
            it. We don&apos;t send your name or your farm&apos;s name with it, but anything visible in the photo is included.
          </li>
          <li>
            <strong>Open-Meteo</strong> receives the approximate location of your farm or fields to return the weather.
          </li>
          <li>
            <strong>The USDA soil survey</strong> receives a field&apos;s outline, <strong>the U.S. Census Bureau</strong> receives a ZIP code or
            a point on your farm, and <strong>New York State&apos;s parcel map</strong> (or another parcel data provider for land it
            doesn&apos;t cover) receives the tax map ID you look up. None of them gets your name from us.
          </li>
          <li>
            <strong>Map pictures and lettering</strong> load straight from the U.S. Geological Survey, the U.S. Fish and Wildlife Service, New
            York State and MapLibre. As with any website, they can see your IP address, and the map services can see the area you are looking
            at.
          </li>
        </ul>
        <p>
          We may also share information if the law requires it, to protect people or the service from harm, or with a new owner if the
          business is sold. A new owner would have to honor this policy for the information it receives. Otherwise we don&apos;t share it
          unless you ask us to.
        </p>
      </Section>

      <Section title="Information about your workers">
        <p>
          You decide what to enter about the people who work for you, so please let them know you keep it here. When you remove a worker, the
          phone number, email address and certifications are erased, and the name stays on past tasks. The app doesn&apos;t send text messages
          itself; it opens a message in your own phone&apos;s messaging app.
        </p>
      </Section>

      <Section title="Seeing, correcting and deleting it">
        <p>
          You can see and correct your information in the app at any time, and delete most records there yourself. To get a copy of your
          information, or to close your account and delete its records, write to <ContactEmail /> from the email address on the account. We
          may need to check that the request is really from you.
        </p>
        <p>
          We keep your information while your account is open. After you ask us to delete it, copies can remain in backups and logs for a
          limited time, and we may keep what the law requires.
        </p>
      </Section>

      <Section title="Keeping it safe">
        <p>
          Connections to the site are encrypted, passwords are hashed, and the app shows a farm&apos;s records only to the account that owns
          it. No system is perfectly secure. If a breach affects your information, we will tell you as the law requires.
        </p>
      </Section>

      <Section title="Children">
        <p>{BRAND.name} is for people running a farm business. It isn&apos;t meant for anyone under 18, and we don&apos;t knowingly open accounts for them.</p>
      </Section>

      <Section title="Changes and questions">
        <p>
          If we change this policy, we will post the new version here and change the date at the top. If the change is a big one, we will also
          tell you in the app or by email before it takes effect.
        </p>
        <p>
          Questions? Write to {LEGAL.businessName} at <ContactEmail />.
        </p>
      </Section>
    </LegalPage>
  );
}
