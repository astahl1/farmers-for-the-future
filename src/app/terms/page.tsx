import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactEmail, Section } from "@/components/legal/LegalPage";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms",
  description: `The terms for using ${BRAND.name}.`,
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro={
        <p>
          These terms are an agreement between you and {LEGAL.businessName} (&ldquo;we&rdquo;), which runs {BRAND.name}. By creating an account or
          using the app, you agree to them. If you don&apos;t agree, please don&apos;t use it.
        </p>
      }
    >
      <Section title="Your account">
        <p>
          You must be at least 18 and, if you sign up for a farm or business, allowed to act for it. Give accurate details, keep your
          password to yourself, and tell us if you think someone else has used your account. You are responsible for what is done with it.
        </p>
      </Section>

      <Section title="Your records belong to you">
        <p>
          You own the information and photos you put in. You let us store, process and display them only as needed to run the app for you, as the{" "}
          <Link href="/privacy">privacy policy</Link> describes. Only add information and photos you have the right to use. Keep your own copy of
          anything you can&apos;t afford to lose, such as tax or spray records.
        </p>
      </Section>

      <Section title="Information about your workers">
        <p>
          You are responsible for having the right to enter your workers&apos; details and for following employment and privacy law. Text a
          worker from the app only if that person has agreed to get texts from you.
        </p>
      </Section>

      <Section title="Estimates and advice">
        <p>
          The app is a planning tool. It isn&apos;t professional farming, financial, tax, legal or surveying advice, and the decisions are
          yours. In particular:
        </p>
        <ul>
          <li>
            <strong>Pesticides and other products:</strong> always follow the product label and the law. The label wins over anything in the app.
          </li>
          <li>
            <strong>Weather and planting dates</strong> are forecasts and can be wrong. Check conditions in the field first.
          </li>
          <li>
            <strong>Maps, acres, parcels, soils and wetlands</strong> are approximate. They aren&apos;t a survey or an official determination, so
            don&apos;t use them to set a property line or decide whether land is regulated.
          </li>
          <li>
            <strong>Profit, cost and milk income figures</strong> depend on what you enter and can leave out some costs.
          </li>
          <li>
            <strong>Market prices</strong> come from USDA reports for other places and dates, and aren&apos;t offers to buy or sell.
          </li>
          <li>
            <strong>Grant listings</strong> can be incomplete or out of date. Confirm rules and deadlines with the agency. We don&apos;t
            promise that you qualify or will be funded.
          </li>
          <li>
            <strong>Details read from photos by AI</strong> can be wrong. Check them before you save.
          </li>
        </ul>
      </Section>

      <Section title="Using the app fairly">
        <p>
          Don&apos;t break the law with the app, try to get into other people&apos;s accounts, disrupt or overload the service, copy its data
          in bulk with automated tools, or resell it without our written permission.
        </p>
      </Section>

      <Section title="Our name and software">
        <p>
          The app, its design, and the {BRAND.name} name and logo belong to us or to the people who license them to us. These terms let you use
          the app, not our name or logo.
        </p>
      </Section>

      <Section title="Price">
        <p>
          The app is free to use today. If we start charging, we will tell you the price first, and you won&apos;t be charged unless you agree
          to it.
        </p>
      </Section>

      <Section title="Changes and closing accounts">
        <p>
          We may change or stop parts of the app. You can stop using it at any time, and ask us to close your account by writing to{" "}
          <ContactEmail />. We may suspend or close an account that breaks these terms or puts the service or other people at risk. When it is
          reasonable to, we will warn you first and give you a chance to get a copy of your records.
        </p>
        <p>
          If we change these terms, we will post the new version here with a new date. If the change is a big one, we will also tell you in the
          app or by email before it takes effect. Using the app after that means you accept the new terms.
        </p>
      </Section>

      <Section title="No warranty">
        <p>
          The app is provided &ldquo;as is&rdquo; and &ldquo;as available.&rdquo; To the extent the law allows, we make no warranties, express or
          implied, including warranties of merchantability, fitness for a particular purpose, accuracy, and non-infringement. We don&apos;t
          promise that it will always be available or free of mistakes.
        </p>
      </Section>

      <Section title="Limit on what we owe">
        <p>
          To the extent the law allows, we aren&apos;t liable for indirect or consequential losses, or for lost crops, yield, profit, grants or
          data, that come from using the app. Our total liability for all claims is limited to the larger of what you paid us in the 12 months
          before the claim or $100. Nothing in these terms limits liability that the law doesn&apos;t allow us to limit.
        </p>
      </Section>

      <Section title="Law and disputes">
        <p>
          New York law applies to these terms. Please write to us first so we can try to settle a problem. If we can&apos;t, it will be decided
          in the state or federal courts in New York, unless the law gives you the right to go elsewhere. If one part of these terms can&apos;t
          be enforced, the rest still applies.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Write to {LEGAL.businessName} at <ContactEmail />.
        </p>
      </Section>
    </LegalPage>
  );
}
