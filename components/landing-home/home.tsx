import "./landing.css";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";

import { siteFont } from "@/components/landing/fonts";
import { SiteFooter } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/hero/navbar";
import { PHOTOS, SHOTS } from "@/components/landing/media";
import { AROUND, ASSISTANT_EXAMPLES, CONNECTS, FAQ_ITEMS, PRICE_CHECKED, PRICE_ROWS, ROLE_ROWS, ROLES, SHOP_KINDS } from "./data";
import { RepairStory } from "./repair-story";
import { SignupForm } from "./signup-form";

/**
 * The public home page. Its look comes from the shop itself: photographs of
 * the bench, the blue of its mat, and the yellow of a claim tag, which is used
 * only for the tag and for the one button that starts a shop. One idea to a
 * section, few words, and one real screen at a time.
 */
export function LandingHome({ year }: { year: number }) {
  return (
    <div className={`${siteFont.className} ${siteFont.variable} hm`}>
      <a href="#main" className="hm-skip">
        Skip to content
      </a>
      <header className="contents">
        <Navbar />
      </header>
      <main id="main">
        <section id="top" className="photo-panel hm-hero" aria-labelledby="hero-title">
          <Image src={PHOTOS.heroPeople.src} alt={PHOTOS.heroPeople.alt} width={PHOTOS.heroPeople.width} height={PHOTOS.heroPeople.height} sizes="100vw" priority />
          <div className="site-wrap photo-panel-words">
            <h1 id="hero-title">Repair shop software that keeps up with the counter</h1>
            <p>Check a device in, quote it, fix it, take the payment and hand it back. The whole job stays on one ticket.</p>
            <SignupForm id="hero-email" note="Free during the beta. No credit card." />
            <Link href="/demo" className="hm-hero-demo">
              Or try the live demo
            </Link>
          </div>
          {/* The ticket in the photo, as the app shows it. Decorative: the same steps are told below. */}
          <div className="hm-float hm-float-ticket" aria-hidden="true">
            <strong>#1001 iPhone 14 Pro</strong>
            <span>Cracked screen</span>
            <em>
              <Check size={16} strokeWidth={3} /> Ready for pickup
            </em>
          </div>
        </section>

        <section className="site-wrap hm-connects" aria-labelledby="connects-title">
          <h2 id="connects-title">Connects to what you already use</h2>
          <ul>
            {CONNECTS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <Link href="/features/integrations-and-api">All integrations</Link>
        </section>

        <section id="explorer" className="hm-section hm-grey" aria-labelledby="story-title">
          <div className="site-wrap">
            <span id="customer-screens" />
            <RepairStory>
              <h2 id="story-title">Follow one repair through your shop</h2>
              <p>Pick a step on the tag. These are the real screens, with a demo shop’s records.</p>
            </RepairStory>
          </div>
        </section>

        <section id="approve" className="hm-section" aria-labelledby="approve-title">
          <div className="site-wrap">
            <div className="hm-approve">
              <div className="hm-approve-words">
                <h2 id="approve-title">Your customer says yes from wherever they are</h2>
                <p>
                  Send the quote as a link. They see every line, tap Approve and can sign it too. There is nothing to
                  install and no password, and the answer lands on the ticket.
                </p>
                <Link href="/features/customer-portal" className="hm-button">
                  See the customer side <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
              <Image className="hm-approve-person" src={PHOTOS.customer.src} alt={PHOTOS.customer.alt} width={PHOTOS.customer.width} height={PHOTOS.customer.height} sizes="(min-width: 1024px) 30vw, 80vw" />
              <div className="hm-approve-screen">
                <Image src={SHOTS.quotePhone.src} alt={SHOTS.quotePhone.alt} width={1170} height={2532} sizes="(min-width: 1024px) 18vw, 45vw" />
              </div>
            </div>
          </div>
        </section>

        <section id="shops" className="hm-section" aria-labelledby="shops-title">
          <div className="site-wrap">
            <h2 id="shops-title">Made for the bench you work at</h2>
            <ul className="hm-kinds">
              {SHOP_KINDS.map((kind) => (
                <li key={kind.href}>
                  <Link href={kind.href} className="hm-kind">
                    <Image src={kind.photo.src} alt="" width={kind.photo.width} height={kind.photo.height} sizes="(min-width: 1024px) 23vw, 50vw" />
                    <span>
                      {kind.name} <ArrowRight size={18} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="around" className="hm-section" aria-label="Payments and stock">
          <div className="site-wrap hm-around">
            {AROUND.map((item) => (
              <article key={item.href}>
                <div className="hm-shot">
                  <Image src={item.photo.src} alt={item.photo.alt} width={item.photo.width} height={item.photo.height} sizes="(min-width: 1024px) 52vw, 100vw" />
                  <p className="hm-float">
                    <span>{item.card.label}</span>
                    <strong>{item.card.value}</strong>
                    <span>{item.card.note}</span>
                  </p>
                </div>
                <div>
                  <h2>{item.title}</h2>
                  <p>{item.body}</p>
                  <Link href={item.href}>{item.link}</Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="devices" className="hm-section" aria-labelledby="devices-title">
          <div className="site-wrap">
            <div className="hm-devices">
              <div className="hm-devices-words">
                <h2 id="devices-title">The same shop on every screen</h2>
                <p>
                  Take repairs in on the counter tablet, check stock at the office computer and see the day from your
                  phone. It runs in the browser you already have, so there is nothing to install.
                </p>
                <Link href="/download" className="hm-devices-link">
                  What it runs on <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
              <div className="hm-devices-screens">
                <Image className="hm-screen-computer" src={SHOTS.stockDesktop.src} alt={SHOTS.stockDesktop.alt} width={2880} height={1800} sizes="(min-width: 1024px) 50vw, 90vw" />
                <Image className="hm-screen-phone" src={SHOTS.homePhone.src} alt={SHOTS.homePhone.alt} width={1170} height={2532} sizes="(min-width: 1024px) 15vw, 30vw" />
              </div>
            </div>
          </div>
        </section>

        <section id="roles" className="hm-section hm-grey" aria-labelledby="roles-title">
          <div className="site-wrap">
            <div className="hm-head">
              <h2 id="roles-title">One tablet, three kinds of staff</h2>
              <p>
                People switch with a six-digit PIN, and each one sees only what their job needs. Money a technician
                shouldn’t see is never sent to their screen.
              </p>
            </div>
            <ul className="hm-people">
              {ROLES.map((role) => (
                <li key={role.key}>
                  <Image src={role.photo.src} alt={role.photo.alt} width={role.photo.width} height={role.photo.height} sizes="(min-width: 1024px) 30vw, 100vw" />
                  <h3>{role.name}</h3>
                  <ul>
                    {ROLE_ROWS.map((row) => (
                      <li key={row.what} data-no={row[role.key] ? undefined : ""}>
                        {row[role.key] ? <Check size={18} strokeWidth={2.8} aria-hidden="true" /> : <Minus size={18} aria-hidden="true" />}
                        <span className="sr-only">{row[role.key] ? "Sees" : "Doesn’t see"}</span> {row.what}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="assistant" className="hm-section" aria-labelledby="assistant-title">
          <div className="site-wrap hm-assistant">
            <div className="hm-shot is-round">
              <Image src={PHOTOS.askAloud.src} alt={PHOTOS.askAloud.alt} width={PHOTOS.askAloud.width} height={PHOTOS.askAloud.height} sizes="(min-width: 1024px) 52vw, 100vw" />
              <p className="hm-say" aria-hidden="true">Which repairs are late?</p>
            </div>
            <div className="hm-head">
              <h2 id="assistant-title">Ask out loud when your hands are full</h2>
              <ul className="hm-asks">
                {ASSISTANT_EXAMPLES.map((ask) => (
                  <li key={ask}>“{ask}”</li>
                ))}
              </ul>
              <p>
                It answers from your shop’s own records and keeps to what that person is allowed to see. It asks before it
                removes anything. Typing works too, and the common questions work without an AI provider.
              </p>
              <Link href="/features/ai-assistant">What the assistant can and can’t do</Link>
            </div>
          </div>
        </section>

        <section id="pricing" className="hm-section hm-grey" aria-labelledby="pricing-title">
          <div className="site-wrap">
            <div className="hm-head">
              <h2 id="pricing-title">Free while we’re in beta, for your whole team</h2>
              <p>
                We’ll announce paid plans well before anything changes, and you can export your records at any time. For
                comparison, here is where others start when you pay monthly.
              </p>
            </div>
            <div className="hm-table-scroll" role="region" aria-labelledby="pricing-title" tabIndex={0}>
              <table className="hm-table hm-prices">
                <thead>
                  <tr>
                    <th scope="col">Software</th>
                    <th scope="col">From, a month</th>
                    <th scope="col">What that covers</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="hm-ours">
                    <th scope="row">Repairs helper</th>
                    <td>$0</td>
                    <td>All staff, all locations, no limit on tickets</td>
                  </tr>
                  {PRICE_ROWS.map((row) => (
                    <tr key={row.name}>
                      <th scope="row">
                        <Link href={row.href}>{row.name}</Link>
                      </th>
                      <td>{row.price}</td>
                      <td>
                        {row.per}, {row.catch}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="hm-small">
              From each company’s own pricing page, checked {PRICE_CHECKED}. RepairDesk’s page shows “$” without naming
              the currency. Card processing, text messages and AI are billed by the providers you connect.{" "}
              <Link href="/pricing">See what’s included</Link>
            </p>
          </div>
        </section>

        <section id="faq" className="hm-section" aria-labelledby="faq-title">
          <div className="site-wrap hm-split">
            <div className="hm-head">
              <h2 id="faq-title">Before you start</h2>
              <p>
                Something else? Write to <a href="mailto:support@repairshelper.com">support@repairshelper.com</a>.
              </p>
            </div>
            <div className="hm-faq">
              {FAQ_ITEMS.map((item) => (
                <details key={item.id}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="photo-panel hm-close" aria-labelledby="close-title">
          <Image src={PHOTOS.team.src} alt={PHOTOS.team.alt} width={PHOTOS.team.width} height={PHOTOS.team.height} sizes="100vw" />
          <div className="site-wrap photo-panel-words">
            <h2 id="close-title">Book in your next repair with it</h2>
            <SignupForm id="close-email" note="Free during the beta. No credit card." />
          </div>
        </section>
      </main>
      <SiteFooter year={year} />
    </div>
  );
}
