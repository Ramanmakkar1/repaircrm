import type { Faq } from "@/lib/seo/schema";

import type { Point } from "./features";

/**
 * Guides under /guides/<slug>: practical answers for people running a repair
 * shop. Each opens with a short answer that stands on its own, so a reader (or
 * an answer engine) gets the point from the first paragraph.
 *
 * Rules for this file: no invented statistics or survey numbers, worked
 * examples are labelled as examples, legal topics say "check the law where you
 * operate", and the "In Repairs helper" part uses only product facts that also
 * appear on the feature pages.
 */

export type GuideSection = {
  /** The h2; its anchor id is derived from it. */
  heading: string;
  body: string[];
  /** A bulleted list after the paragraphs. */
  list?: string[];
  /** Numbered steps after the paragraphs. */
  steps?: Point[];
  /** Sample wording to copy, shown as a quote. */
  sample?: string;
  /** "Read next" links shown at the end of the section. */
  links?: { href: string; label: string }[];
};

/** The printable blank sheets, served bare at /templates/<kind>. */
export type TemplateKind = "repair-work-order" | "repair-invoice";

export type Guide = {
  slug: string;
  /** Short name for cards and the breadcrumb. */
  name: string;
  /** One line for the /guides index card. */
  summary: string;
  metaTitle: string;
  metaDescription: string;
  /** Search query this guide is written to answer. */
  query: string;
  h1: string;
  /** The short answer at the top of the page. */
  answer: string;
  /** ISO dates. */
  published: string;
  updated: string;
  sections: GuideSection[];
  inApp: string[];
  faqs: Faq[];
  /** Feature page slugs. */
  related: string[];
  /** Guide slugs for the related cards. Defaults to the next guide. */
  relatedGuides?: string[];
  /** A guide that is a printable template shows the blank sheet and a print link. */
  template?: TemplateKind;
};

export const GUIDES: Guide[] = [
  {
    slug: "what-is-repair-shop-software",
    name: "What is repair shop software?",
    summary: "What it does, who uses it, how it is priced and a checklist for choosing one.",
    metaTitle: "What Is Repair Shop Software? How to Choose | Repairs helper",
    metaDescription:
      "Repair shop software explained: what it does for phone, computer and electronics repair shops, how it is priced, and a checklist for choosing one.",
    query: "what is repair shop software",
    h1: "What is repair shop software?",
    answer:
      "Repair shop software is the system a repair business uses to check devices in, track each repair from intake to pickup, quote and invoice, sell over the counter, keep parts in stock and keep customers updated. It replaces paper tickets, a separate till and spreadsheets with one record for each customer and device.",
    published: "2026-11-01",
    updated: "2026-11-01",
    sections: [
      {
        heading: "What it does",
        body: [
          "Most repair shop software is built around the repair ticket: one record that follows a device from the counter to the bench and back. Around it sit the other jobs a shop does every day.",
        ],
        list: [
          "Repair tickets: intake details, the fault, status steps, notes, photos, parts used and time spent.",
          "Estimates and invoices: quotes the customer approves, deposits, part payments and receipts.",
          "Point of sale: accessories and repairs on one bill, cash and card, and a cash drawer count at the end of the day.",
          "Inventory: parts and accessories with stock levels, suppliers, purchase orders and serial numbers.",
          "Customer updates: texts and emails when a repair changes status, and a page where customers can check for themselves.",
          "Reports: money in, repairs in and out, time to fix and best sellers.",
          "Connections: accounting software, card processors and, for developers, an API.",
        ],
      },
      {
        heading: "Who uses it",
        body: [
          "Independent phone repair shops, computer and laptop repair shops, electronics and game console repair shops, and chains with several locations. The front desk uses it to check devices in and take payment; technicians use it to see what to work on next and to record parts and time; owners use it to see what the shop earned and what is late.",
        ],
      },
      {
        heading: "How it is priced",
        body: [
          "Most products publish monthly plans that differ by the number of users, the number of locations or the features included, and some charge separately for text messages. Card processing is usually billed by the payment provider on top.",
          "For example, on their own pricing pages RepairShopr listed monthly plans from $69.99 to $149.99 USD (checked October 28, 2026), RepairDesk listed $99 and $149 per store per month for its two priced plans, and Orderry listed plans starting at $39, $69, $99 and $199 a month with fees for extra employees and locations (both checked November 1, 2026). Repairs helper is free during early access, with every staff account included and no credit card.",
          "To compare like with like, price each option for your own number of staff and locations, then add message and card fees.",
        ],
      },
      {
        heading: "How to choose repair shop software",
        body: ["Run through these checks before you commit, and test the shortlist with real repairs."],
        steps: [
          {
            title: "Match it to your devices",
            body: "Check the intake asks for what your repairs need: IMEI or serial, passcode, condition, accessories left, a signature.",
          },
          {
            title: "Count seats and locations",
            body: "Write down how many people sign in and how many stores you run, and price every plan for that number.",
          },
          {
            title: "Check your card machine",
            body: "Find out whether the POS can send the amount to your card reader, or whether staff will key it in twice.",
          },
          {
            title: "Price your messages",
            body: "Ask how texts and emails are sent and billed. Status updates are one of the main reasons shops buy this kind of software.",
          },
          {
            title: "Plan the move",
            body: "Ask what can be imported (customers, products, open repairs, history) and how you can export your data if you leave.",
          },
          {
            title: "Try it on a busy hour",
            body: "Check a device in, sell an accessory and hand over a paid repair on the tablet or phone you will really use.",
          },
        ],
      },
      {
        heading: "Signs you have outgrown paper and spreadsheets",
        body: ["If any of these happen every week, a system will pay for the time it takes to set up."],
        list: [
          "Customers call to ask whether their device is ready.",
          "A repair is late and nobody noticed until the customer did.",
          "A part was ordered twice, or not at all.",
          "The cash at closing does not match the day's sales.",
          "You cannot say which repairs make the shop money.",
        ],
      },
    ],
    inApp: [
      "Repairs helper is repair shop software for independent phone, computer and electronics repair shops, built by Town Media Labs in Edmonton, Canada. It covers repair tickets, estimates and invoices, a point of sale with card terminal support, inventory with serial numbers and purchase orders, a customer portal and check-in desk, and an AI assistant.",
      "It runs in the browser on a phone, tablet or computer, and is free during early access with no credit card.",
    ],
    faqs: [
      {
        q: "What is the difference between repair shop software and a POS?",
        a: "A POS rings up sales. Repair shop software also tracks each repair from check-in to pickup: the device, the fault, the status, parts on order, time spent and messages to the customer. Repair shop software usually includes a POS for counter sales as well.",
      },
      {
        q: "Is there free repair shop software?",
        a: "Repairs helper is free during early access, with every staff account included and no credit card. With any free option, check what it leaves out and what happens when a free period ends.",
      },
      {
        q: "Does a one-person repair shop need software?",
        a: "Not on day one, but even a single technician gains from keeping devices, promised dates, parts on order and payments in one place, and from customers checking status without calling.",
      },
      {
        q: "Can repair shop software run on a phone or tablet?",
        a: "Browser-based software runs on any device with a modern browser. Repairs helper works on phones, tablets and computers, and its Easy mode uses large buttons for counter work.",
      },
    ],
    related: ["repair-ticket-management", "point-of-sale", "inventory-management"],
    relatedGuides: ["how-much-do-repairs-cost", "how-to-start-a-phone-repair-business"],
  },
  {
    slug: "repair-intake-checklist",
    name: "Repair intake checklist",
    summary: "What to record when a customer drops a device off, so the bench has what it needs and pickup has no surprises.",
    metaTitle: "Repair Intake Checklist: What to Record | Repairs helper",
    metaDescription:
      "A repair intake checklist for phone, computer and electronics shops: customer details, condition, accessories, passcodes, spending limits and a signature.",
    query: "repair intake checklist",
    h1: "Repair intake checklist: what to record when a device is dropped off",
    answer:
      "At check-in, record who the customer is and how to reach them, exactly which device it is (make, model, serial or IMEI), its condition before anyone works on it, the fault in the customer's words, what was left with it, whether you may unlock it to test, how much you may spend without asking, the deposit and the promised date. Then get a signature on your repair terms. Photos of the device take seconds and settle most disputes later.",
    published: "2026-11-01",
    updated: "2026-11-01",
    sections: [
      {
        heading: "Why intake matters",
        body: [
          "Check-in is the only moment you and the customer look at the device together. A dent, a lifted screen or a missing screw that is not written down then becomes your word against theirs at pickup.",
          "A good intake also saves the bench a phone call. The technician knows the fault, whether the device can be unlocked and how much they can spend before they open it.",
        ],
      },
      {
        heading: "The checklist",
        body: ["Ask in the same order every time, so nothing is skipped when the counter is busy."],
        steps: [
          {
            title: "Customer",
            body: "Name, mobile number, and how they would like to hear from you: text, email or a call.",
          },
          {
            title: "Device",
            body: "Type, make, model and colour, plus the serial number or IMEI. On most phones, dialling *#06# shows the IMEI.",
          },
          {
            title: "Condition before work",
            body: "Note and photograph cracks, dents, scratches, a bent frame, a swollen battery, missing screws and signs of liquid. Note whether it powers on.",
          },
          {
            title: "The fault, in the customer's words",
            body: "What happened, what they see, and what they have already tried. “Dropped it, screen black but it still vibrates” helps the bench more than “screen”.",
          },
          {
            title: "Quick tests at the counter",
            body: "If it powers on, check the screen and touch, buttons, cameras, speakers, microphone, charging and Wi-Fi, and write down what already fails.",
          },
          {
            title: "What came with it",
            body: "Cases, SIM and memory cards, chargers, cables, controllers and styluses. List them, or hand them back before the customer leaves.",
          },
          {
            title: "Passcode and data",
            body: "Ask whether you may have the passcode or login to test the device; if not, note that some tests wait until pickup. Ask whether the data is backed up and record the answer.",
          },
          {
            title: "Price and spending limit",
            body: "Agree the quoted price or a range, and the amount you may spend without asking. Anything above it waits for the customer's approval.",
          },
          {
            title: "Deposit and promised date",
            body: "Take a deposit if you are ordering a part, write down the promised date, and say how you will update the customer if it slips.",
          },
          {
            title: "Terms, signature and tag",
            body: "Have the customer sign your repair terms, give them a ticket number or receipt, and label the device and its bag with the same number.",
          },
        ],
      },
      {
        heading: "Keeping it fast at a busy counter",
        links: [{ href: "/guides/repair-work-order-template", label: "Free printable repair work order template" }],
        body: [
          "Make only the essentials required (name, phone number, device and fault) and keep everything else optional, so a queue does not form while someone types an email address.",
          "Record condition with photos rather than long notes, and use a fixed list of common problems, such as cracked screen, battery or charging port, so tickets read the same way and reports make sense later.",
        ],
      },
      {
        heading: "What your intake terms should cover",
        body: ["Short, plain terms printed on the ticket do more than a long contract nobody reads."],
        list: [
          "Existing damage: faults and damage noted at check-in were there before the repair.",
          "Data: back up before drop-off; say whether the repair could erase data.",
          "Approval: work above the agreed amount needs the customer's OK.",
          "Warranty: what is covered, for how long, and what voids it.",
          "Unclaimed devices: how long you keep a finished repair and what happens after your reminders.",
          "Payment: devices are released when the bill is paid.",
        ],
      },
      {
        heading: "Check your terms locally",
        body: [
          "Consumer protection rules differ between provinces, states and countries. Have a lawyer or your local business association check your terms against the rules where you operate.",
        ],
      },
    ],
    inApp: [
      "New repair in Repairs helper is four short steps: find or add the customer, pick the device and the problem from picture boxes, record make, model, serial and unlock code, and sign. Email, passcode and IMEI are optional, so a busy desk is not held up.",
      "The customer can sign on screen, a deposit can be taken at the same time, photos can be added to the ticket, and a checklist template such as a pre-repair inspection can be attached and ticked off. Walk-ins can also check themselves in from a QR code or a tablet in kiosk mode.",
    ],
    faqs: [
      {
        q: "Should I ask for the customer's passcode?",
        a: "Ask, but do not insist. With the passcode you can test the device fully before and after the repair. If the customer would rather not share it, note that on the ticket, test what you can, and check the rest with them at pickup.",
      },
      {
        q: "Do I need to take photos at check-in?",
        a: "It is the fastest way to record condition. A few photos of the front, back and edges, taken before any work, settle most disagreements about scratches and dents at pickup.",
      },
      {
        q: "What should a customer sign at drop-off?",
        a: "Your repair terms: existing damage, data, approval for extra work, warranty, how long you keep unclaimed devices, and payment before release. Keep a copy with the ticket.",
      },
      {
        q: "What is the minimum needed to check a device in?",
        a: "A name, a phone number, the device and the fault. Everything else is useful, but those four are enough to start the repair and reach the customer.",
      },
    ],
    related: ["repair-ticket-management", "customer-portal", "estimates-and-invoices"],
    relatedGuides: ["repair-work-order-template", "check-iphone-battery-health-and-replaced-parts"],
  },
  {
    slug: "how-to-price-repairs",
    name: "How to price repairs",
    summary: "Landed part cost, labour at a real shop rate and a margin, with a worked example.",
    metaTitle: "How to Price Phone and Computer Repairs | Repairs helper",
    metaDescription:
      "A simple way to price repairs: landed part cost, labour time at your shop rate and a margin, with a worked example and when to quote a range instead.",
    query: "how to price phone repairs",
    h1: "How to price phone and computer repairs",
    answer:
      "Price each repair from three pieces: the landed cost of the part (its price plus shipping, duties and an allowance for parts that fail), the time the job really takes multiplied by what an hour at your bench costs, and a margin on top. Check the result against what nearby shops charge, and quote a range instead of a fixed price until the fault is diagnosed.",
    published: "2026-11-01",
    updated: "2026-11-01",
    sections: [
      {
        heading: "Start from the landed cost of the part",
        body: [
          "The price on the supplier's website is not your cost. Add shipping, duties and payment fees, and allow for parts that arrive dead or fail early. If, say, one screen in twenty comes back under warranty, part of that cost belongs in the price of the other nineteen.",
        ],
      },
      {
        heading: "Work out what an hour at the bench costs",
        body: [
          "Add up a month of costs: wages (including your own), rent, tools, software, insurance and utilities. Divide by the hours actually spent repairing in that month, not the hours the shop is open. That is your bench cost per hour.",
          "Then time your common repairs from start to finish, including testing, cleaning and paperwork, not just the part swap.",
        ],
      },
      {
        heading: "A worked example",
        body: ["These numbers are an example to show the method, not a suggested price."],
        steps: [
          {
            title: "Landed part cost: $44",
            body: "A $38 screen, plus $4 shipping and duties, plus a $2 allowance for parts that fail.",
          },
          {
            title: "Labour cost: $50",
            body: "40 minutes at a bench cost of $75 an hour (for example, $7,500 of monthly costs over 100 repair hours).",
          },
          {
            title: "Total cost: $94",
            body: "What this repair costs you before any profit.",
          },
          {
            title: "Price at a 30% margin: $135",
            body: "Divide cost by 1 minus the margin: $94 ÷ 0.70 = $134.29, rounded up to $135.",
          },
        ],
      },
      {
        heading: "Markup and margin are not the same",
        body: [
          "Markup is profit as a share of cost; margin is profit as a share of the price. A part that costs $100 and sells for $150 has a 50% markup but a 33% margin. Decide which one your targets mean, or prices slowly drift too low.",
        ],
      },
      {
        heading: "Quote a range until you have diagnosed",
        body: [
          "For faults that need the device opened (no power, liquid damage, board faults), quote a diagnostic fee and a price range, then get approval for the final number before you go ahead.",
          "Agree an amount you may spend without asking, so a small surprise does not stop the job while you wait for a call back.",
        ],
      },
      {
        heading: "Price part grades separately",
        body: [
          "If you stock more than one grade of a part, such as original and aftermarket screens, price each on its own landed cost and warranty, let the customer choose, and write the grade on the invoice.",
        ],
      },
      {
        heading: "Check the market, then review regularly",
        links: [
          { href: "/guides/how-much-do-repairs-cost", label: "What decides the price of a repair, for customers" },
          { href: "/guides/repair-invoice-template", label: "Free printable repair invoice template" },
        ],
        body: [
          "Look at what shops near you publish for common repairs, but do not copy a price that does not cover your own costs. Review prices whenever a part's cost changes noticeably, and go through the full list every few months.",
        ],
      },
    ],
    inApp: [
      "In Repairs helper, repairs can be set up as products with a cost and a price, and added to an estimate, invoice or counter sale. Technicians log time on a ticket, and billable time becomes labour lines at your labour rate when you invoice.",
      "Estimates go to the customer by private link for approval with an optional signature, and Reports show money in, best-selling products and time to fix.",
    ],
    faqs: [
      {
        q: "How much should a repair shop charge per hour?",
        a: "Enough to cover what an hour at the bench costs you (wages, rent, tools, software, insurance and utilities, divided by the hours actually spent repairing) plus your profit. There is no single right number; work it out from your own costs, then compare with local shops.",
      },
      {
        q: "Should I charge for diagnosis?",
        a: "You can charge a diagnostic fee for faults that need the device opened, and take it off the repair price if the customer goes ahead. Say so before you start and put it on the estimate.",
      },
      {
        q: "What is the difference between markup and margin?",
        a: "Markup is profit divided by cost; margin is profit divided by price. A part that costs $100 and sells for $150 has a 50% markup and a 33% margin.",
      },
      {
        q: "How often should I change my repair prices?",
        a: "Whenever a part's landed cost changes noticeably, plus a full review of the price list every few months.",
      },
    ],
    related: ["estimates-and-invoices", "repair-ticket-management", "inventory-management"],
    relatedGuides: ["how-much-do-repairs-cost", "repair-invoice-template"],
  },
  {
    slug: "repair-warranty-policy",
    name: "Repair warranty policy",
    summary: "What a repair warranty should cover, how long it lasts, what voids it, and sample wording.",
    metaTitle: "Repair Warranty Policy, With Sample Wording | Repairs helper",
    metaDescription:
      "How to write a repair warranty for a phone, computer or electronics shop: what it covers, how long it lasts, what voids it, and sample wording to adapt.",
    query: "repair shop warranty policy",
    h1: "How to write a repair warranty policy (with a sample)",
    answer:
      "A repair warranty should say what is covered (the part you fitted and your workmanship), for how long (counted from the invoice date), what is not covered (new physical or liquid damage, other faults, someone else opening the device, software and data), and what the customer gets if a claim is accepted: a repair, a replacement part or a refund. Print it on the invoice so the dates are never in doubt.",
    published: "2026-11-01",
    updated: "2026-11-01",
    sections: [
      {
        heading: "What to cover",
        body: [
          "Cover the part you fitted and the work you did, not the whole device. A warranty on a new charging port should not turn into free repairs for an unrelated camera fault.",
        ],
      },
      {
        heading: "How long it should last",
        body: [
          "Choose a period you can stand behind for the grade of part you use; some shops give longer cover on premium parts than on economy ones. Count it from the invoice or pickup date and print the end date if you can.",
          "Consumer law where you operate may give customers rights beyond your written warranty, and your policy cannot take those away. Check the rules for your province, state or country.",
        ],
      },
      {
        heading: "What voids it",
        body: ["List the exclusions plainly, so the conversation at the counter is short."],
        list: [
          "New physical damage, such as drops, cracks or pressure marks.",
          "Liquid exposure after the repair.",
          "The device being opened or repaired by someone else afterwards.",
          "Software, data and settings.",
          "Faults in parts you did not replace.",
          "Normal battery wear, as opposed to a defective battery.",
        ],
      },
      {
        heading: "How claims work",
        body: [
          "Ask the customer to bring the device and the invoice. Test it, confirm the fault is in the part or work you covered, then repair or replace it, or refund the repair if you cannot.",
          "Record the claim against the original repair, so you can see which parts and suppliers cause the most returns.",
        ],
      },
      {
        heading: "Sample warranty wording to adapt",
        body: [
          "Change the period and the details to suit your shop, and have the final wording checked against the consumer rules where you operate.",
        ],
        sample:
          "We guarantee the parts we fit and our workmanship for 90 days from the invoice date. If the repaired part fails in normal use during that time, we will repair or replace it at no charge, or refund the repair if we cannot. This warranty does not cover new physical or liquid damage, faults in parts we did not replace, devices opened or repaired by anyone else after our repair, software or data, or normal battery wear. Please bring the device and your invoice. This warranty does not affect your rights under consumer law.",
      },
    ],
    inApp: [
      "In Repairs helper, warranty days can be set on a product, including repair products. The number is copied onto each invoice line at the time of sale and counted from the invoice date, so you can check whether cover is still active.",
      "A repair can be marked as warranty work and linked to the invoice line it covers.",
    ],
    faqs: [
      {
        q: "How long should a repair warranty be?",
        a: "Long enough that you can stand behind the part you used, and never shorter than local consumer law requires. Whatever you choose, state the period and count it from the invoice date.",
      },
      {
        q: "Does a repair warranty cover the whole device?",
        a: "Normally no. It covers the part you fitted and the work you did. A different fault is a new repair.",
      },
      {
        q: "What voids a repair warranty?",
        a: "Common exclusions are new physical or liquid damage, someone else opening or repairing the device after you, software and data problems, and normal battery wear. List them in the policy.",
      },
      {
        q: "Do I have to give a warranty on repairs?",
        a: "Consumer protection law in many places gives customers rights whether or not you offer a written warranty. A clear written policy sets expectations and makes claims quicker to settle.",
      },
    ],
    related: ["estimates-and-invoices", "repair-ticket-management", "point-of-sale"],
    relatedGuides: ["repair-invoice-template", "unclaimed-repairs-policy"],
  },
  {
    slug: "unclaimed-repairs-policy",
    name: "Unclaimed repairs",
    summary: "How to prevent devices being left behind, a reminder schedule, and what to check before disposing of anything.",
    metaTitle: "When Customers Don't Pick Up Their Repairs | Repairs helper",
    metaDescription:
      "How repair shops prevent and handle unclaimed devices: clear terms at drop-off, deposits, a reminder schedule, a final notice and checking local law.",
    query: "customer not picking up repaired device",
    h1: "What to do when customers don't pick up their repairs",
    answer:
      "Prevent it at drop-off: put a pickup period and what happens after it in the terms the customer signs, take a deposit on ordered parts, and confirm a working phone number. When the repair is ready, send reminders on a fixed schedule, log every attempt, then send a final written notice. What you may do with the device after that depends on the law where you operate, so check it before you sell, recycle or dispose of anything.",
    published: "2026-11-01",
    updated: "2026-11-01",
    sections: [
      {
        heading: "Prevent it at drop-off",
        body: ["Most unclaimed repairs are easier to prevent than to resolve."],
        list: [
          "State a pickup period in the terms the customer signs, such as 30, 60 or 90 days after you tell them it is ready, and what happens after it.",
          "If you charge storage after that period, say so in the terms before the work starts.",
          "Take a deposit that covers any part you order.",
          "Confirm the phone number at the counter, and ask how the customer prefers to be contacted.",
        ],
      },
      {
        heading: "An example reminder schedule",
        body: ["Pick a schedule, write it down and follow it for every customer, so nobody is treated differently."],
        steps: [
          { title: "Ready", body: "Tell the customer the repair is ready, with the amount due and your opening hours." },
          { title: "After 3 days", body: "Send a friendly reminder by the same channel." },
          { title: "After 7 days", body: "Phone the customer, and try email if they do not answer." },
          { title: "After 14 days", body: "Remind them of the pickup period in your terms and the date it ends." },
          {
            title: "Final notice",
            body: "Send a written notice that gives a last date to collect and says what will happen after it, as your terms and local law allow.",
          },
        ],
      },
      {
        heading: "Keep a record of every attempt",
        body: [
          "Write down the date, the channel and the result of every reminder on the repair ticket. If the customer turns up months later, or disputes what happened, that record is what you will rely on.",
        ],
      },
      {
        heading: "Before you sell, recycle or dispose of a device",
        body: [
          "Rules on goods left with a business, often called unclaimed, uncollected or abandoned goods, differ between provinces, states and countries. Some require written notice, a waiting period, or a sale process that credits the customer with any money raised. Check the rules where you operate, or ask a lawyer, and follow your signed terms.",
          "Never go through the customer's data. If a device is eventually disposed of, erase it or use a recycler that destroys data.",
        ],
      },
      {
        heading: "Keep the pickup shelf moving",
        body: [
          "Keep finished repairs on their own shelf, in order of the date they were ready, so old ones stand out. Go through it once a week and send whatever reminder is due.",
        ],
      },
    ],
    inApp: [
      "Repairs helper lists finished repairs on the Ready for pickup screen, showing whether each one is invoiced and paid. When you mark a ticket Ready for Pickup you can send the customer an update by text or email if a sender is set up, and public updates on the ticket keep a record of what was sent.",
      "A deposit taken at check-in is held as the customer's store credit and applied to the invoice when the repair is billed.",
    ],
    faqs: [
      {
        q: "How long should I keep an unclaimed repair?",
        a: "Long enough to be fair and to meet the rules where you operate, and stated in the terms the customer signs. Pick a period, such as 30, 60 or 90 days after you tell the customer it is ready, and apply it to everyone.",
      },
      {
        q: "Can I sell a device that was never picked up?",
        a: "Only if the law where you operate allows it and you have followed its steps, which can include written notice and a waiting period. Check before you do, and keep a record of every reminder.",
      },
      {
        q: "Can I charge storage fees?",
        a: "Only if your terms said so before the work started and local consumer rules allow it. A clear fee in the terms also gives customers a reason to collect on time.",
      },
      {
        q: "What should I do with the data on an abandoned device?",
        a: "Do not look at it. If the device is eventually disposed of under your terms and local law, erase it or use a recycler that destroys data.",
      },
    ],
    related: ["customer-portal", "point-of-sale", "repair-ticket-management"],
    relatedGuides: ["repair-work-order-template", "repair-warranty-policy"],
  },
  {
    slug: "how-much-do-repairs-cost",
    name: "How much do repairs cost?",
    summary: "What decides the price of a phone, computer or console repair, why quotes differ, and how to get an accurate one.",
    metaTitle: "How Much Do Phone and Laptop Repairs Cost? | Repairs helper",
    metaDescription:
      "What decides the price of a phone, computer or console repair: the part and its grade, labour time, diagnosis and warranty, and how shops set their prices.",
    query: "how much does it cost to get something repaired",
    h1: "How much do phone, computer and console repairs cost?",
    answer:
      "There is no single price list. A repair costs what the part costs the shop, plus the time the job takes at that shop's hourly cost, plus its margin, and all three change with the exact model, the part grade and where the shop is. The quickest way to a real number is a written estimate for your exact model and fault that says which part grade and what warranty the price includes.",
    published: "2026-12-14",
    updated: "2026-12-14",
    sections: [
      {
        heading: "Why there is no single price",
        body: [
          "Two phones that look alike can take different screens. One laptop's battery is screwed in and another's is glued. A console's HDMI port can be the only fault or the first of several. That is why a fair shop quotes your model and your fault, not a device category. The price moves with:",
        ],
        list: [
          "The exact model: newer and higher-end models usually use more expensive parts.",
          "The part grade: a new original part, an original part taken from another device, or an aftermarket part, each with its own cost, quality and warranty.",
          "Labour time: a glued-in battery or a board-level repair takes far longer than a part swap.",
          "Diagnosis: faults that need the device opened (no power, liquid damage) are often quoted only after a diagnostic.",
          "Warranty: a longer warranty means more returns for the shop to absorb, and that is priced in.",
          "Where the shop is: rent, wages, shipping and duties differ from city to city and country to country.",
        ],
      },
      {
        heading: "What goes into a repair price",
        body: [
          "Shops that price carefully build each repair from three pieces. The part's landed cost is its price plus shipping, duties and an allowance for parts that fail. Labour is the time the job really takes, multiplied by what an hour at the bench costs the shop once wages, rent, tools, software and insurance are counted. The margin on top is what keeps the shop open.",
          "Our guide for shops works through the method with an example, including the difference between markup and margin.",
        ],
        links: [{ href: "/guides/how-to-price-repairs", label: "How to price phone and computer repairs" }],
      },
      {
        heading: "Phone repairs",
        body: ["The common jobs, and what changes the price of each:"],
        list: [
          "Screen: the model, whether it is an OLED or LCD panel, and the grade of the replacement. Some screens also carry the earpiece or sensors, which have to be moved across.",
          "Battery: the part is usually cheaper than a screen, but some models need adhesive removed and replaced, which adds time.",
          "Charging port: on some phones it is a separate flex cable, on others it is soldered to the board, which is slower and riskier.",
          "Back glass: some models are built so the glass can be replaced alone, others need the whole rear housing changed.",
          "Liquid damage: priced after a diagnosis, and rarely with a guaranteed outcome.",
        ],
      },
      {
        heading: "Computer and laptop repairs",
        body: [
          "Software work, such as a clean-up or a reinstall, is usually priced by time. Hardware work is usually priced as the part plus time.",
        ],
        list: [
          "No power or no boot: most shops charge a diagnostic fee first, then quote the repair.",
          "Screen: the panel type, its size and whether it is a touch screen.",
          "Keyboard: on some laptops the keyboard is one part, on others it comes with the whole top case.",
          "Battery: internal batteries vary a lot in how long they take to reach.",
          "Drive replacement and data transfer: the drive itself plus the time to copy the data, which depends on how much there is and its condition.",
        ],
      },
      {
        heading: "Game console repairs",
        body: ["Console repairs are often a mix of soldering and cleaning:"],
        list: [
          "HDMI port: a soldered part, so the price depends on the time and on whether the board around it is damaged.",
          "Controller stick drift: a stick module replacement is labour plus a small part, and sometimes a new controller is the better buy.",
          "Overheating and fan noise: cleaning and new thermal paste or pads, priced mostly by time.",
          "Disc drive faults: the fix and its price vary by model and by which part of the drive has failed.",
          "No power: a diagnostic first, then a quote.",
        ],
      },
      {
        heading: "When a repair is not worth it",
        body: [
          "Compare the quote with what the device is worth working, not with what it cost new. An older phone that needs a screen and a battery may be worth less than both together. Ask the shop for its honest view, and if the data matters more than the device, ask about recovering it first.",
        ],
      },
      {
        heading: "How to get an accurate quote",
        body: ["Bring or send these, and ask these questions:"],
        steps: [
          { title: "Know the exact model", body: "The model number from Settings, the label or the box, not just the name." },
          { title: "Describe what happened", body: "When it started, whether it was dropped or got wet, and what you have already tried." },
          { title: "Ask what the price includes", body: "The part grade, the warranty and its length, and whether a diagnostic fee is taken off the repair price." },
          { title: "Set a spending limit", body: "Tell the shop the most it may spend without calling you, in case it finds a second fault." },
          { title: "Get it in writing", body: "A written or emailed estimate you approve avoids surprises at pickup." },
        ],
      },
    ],
    inApp: [
      "In Repairs helper, shops set up common repairs as products with their own price, send estimates customers approve by private link with an optional signature, and charge a diagnostic fee as an estimate or invoice line.",
      "Customers can ask for a price from a shop's own page with the Get a price button, which arrives in the shop as a lead with the device and the problem.",
    ],
    faqs: [
      {
        q: "Why do repair shops charge a diagnostic fee?",
        a: "Finding a fault that needs the device opened takes bench time whether or not the customer goes ahead. Many shops take the fee off the repair price if the repair goes ahead. Ask before you leave the device.",
      },
      {
        q: "Why is one shop cheaper than another for the same repair?",
        a: "Usually the part grade, the warranty or the shop's costs. A lower price with an aftermarket part and a short warranty is not the same offer as a higher price with an original part and a longer one, so compare what each quote includes.",
      },
      {
        q: "Do I pay if the shop cannot fix it?",
        a: "Policies differ. Many shops charge only the diagnostic fee, and some charge nothing if they cannot fix it. Ask at drop-off and make sure it is written on your intake paperwork.",
      },
      {
        q: "Is it cheaper to repair or replace?",
        a: "For a newer device a repair is often far cheaper than a replacement. For an older one, compare the quote with what the device is worth working, and remember that a repair keeps your data and set-up in place.",
      },
    ],
    related: ["estimates-and-invoices", "customer-portal"],
    relatedGuides: ["how-to-price-repairs", "repair-invoice-template"],
  },
  {
    slug: "check-iphone-battery-health-and-replaced-parts",
    name: "Check iPhone battery health and replaced parts",
    summary: "Where iOS shows battery health, charge cycles and parts history, what the numbers mean, and how a repair shop records them.",
    metaTitle: "iPhone Battery Health and Replaced Parts | Repairs helper",
    metaDescription:
      "Where an iPhone shows battery health, charge cycles and Parts and Service History, what the numbers mean, and how repair shops check and record them.",
    query: "how to check iphone battery health and replaced parts",
    h1: "How to check iPhone battery health and whether parts were replaced",
    answer:
      "Battery health is in Settings > Battery > Battery Health (Battery Health & Charging on iPhone 11 to 14), shown as maximum capacity against when the battery was new. Replaced parts are in Settings > General > About, where a Parts and Service History section appears if the iPhone has been repaired, with a label for each part. A shop can read capacity and cycles over USB, but parts history only on the phone itself.",
    published: "2026-12-14",
    updated: "2026-12-14",
    sections: [
      {
        heading: "Check battery health on the iPhone",
        body: [
          "Open Settings, tap Battery, then tap Battery Health. On iPhone 11 to iPhone 14 the last item is called Battery Health & Charging. Maximum capacity is the charge the battery holds now compared with when it was new. A new phone can show slightly under 100%, depending on how long it sat between being made and being activated.",
          "On iPhone 15 models and later with iOS 17.4 or later, the same screen also shows the cycle count, when the battery was made and when it was first used.",
        ],
      },
      {
        heading: "What the numbers mean",
        body: [
          "Apple designs iPhone 14 and earlier batteries to keep 80% of their original capacity at 500 complete charge cycles under ideal conditions, and iPhone 15 and later batteries to keep 80% at 1,000 cycles. One cycle is a full battery's worth of use, spread over any number of charges.",
          "Below about 80%, a battery runs down noticeably sooner and the phone may slow itself or shut off under load. That is the usual point to replace it, though a customer who notices the difference sooner may want it done earlier.",
        ],
      },
      {
        heading: "Check for replaced parts",
        body: [
          "On iOS 15.2 and later, open Settings, tap General, then tap About. If the iPhone has been repaired, a Parts and Service History section lists the parts that were serviced. Depending on the model, it can cover the battery, display, cameras, logic board and Touch ID.",
          "Each part carries a label. Genuine means Apple parts and processes were used. Unknown means the part is not genuine, has not been verified and linked to the iPhone, is not working as expected or has been modified. Used means the part was installed in another iPhone before. Unverified is shown for a logic board replaced in an earlier repair, and Finish Repair shows until a repair is completed with Apple's Repair Assistant.",
          "Only the most recent service of each part is listed, and older models cover fewer parts, so a missing section is not proof that nothing was ever changed.",
        ],
        list: [
          "Unknown is not the same as faulty: an aftermarket screen can work well. It does tell you the part was changed outside Apple's process.",
          "On a phone you are about to repair, write the labels down before you open it, so nobody later blames your repair for a part that was already replaced.",
        ],
      },
      {
        heading: "What a computer can and cannot read",
        body: [
          "Over USB, a computer can read an iPhone's current and original battery capacity, cycle count, temperature and charge, its model, serial number and IMEI, its storage and whether it is activated. iOS does not share Parts and Service History with a computer, so read that list on the phone itself.",
        ],
      },
      {
        heading: "How a repair shop should record it",
        body: ["Make it part of check-in for any phone you will open:"],
        steps: [
          { title: "Read the battery", body: "Note maximum capacity and, on iPhone 15 and later, the cycle count." },
          { title: "Read Parts and Service History", body: "Write down each listed part and its label, or that the section is not there." },
          { title: "Test what software cannot", body: "Touch across the whole screen, cameras, speakers, microphone, buttons, charging and Face ID or Touch ID." },
          { title: "Save it with the repair", body: "Keep the readings on the ticket and give the customer a copy, so the state the phone arrived in is not in dispute later." },
        ],
        links: [{ href: "/guides/repair-intake-checklist", label: "The full repair intake checklist" }],
      },
    ],
    inApp: [
      "The Repairs helper PC app for Windows reads an iPhone's battery health, cycle count, temperature, storage, serial and IMEI over USB, marks parts history as Not read, and gives staff a check to read Parts and Service History on the phone along with the hands-on tests.",
      "The report is saved to the repair, prints as a one-page device health report and shows in the customer's portal. The PC app is not a public download yet.",
    ],
    faqs: [
      {
        q: "What battery health percentage is bad on an iPhone?",
        a: "Apple's design target is 80% of original capacity after 500 cycles (iPhone 14 and earlier) or 1,000 cycles (iPhone 15 and later). Below about 80% the battery runs down noticeably sooner, and most shops treat that as the point to replace it.",
      },
      {
        q: "Where do I find the cycle count on an iPhone?",
        a: "On iPhone 15 models and later with iOS 17.4 or later, in Settings > Battery > Battery Health. Earlier models do not show it there, but a repair shop can read it over USB.",
      },
      {
        q: "What does Unknown Part mean on an iPhone?",
        a: "The part is not genuine, has not been verified and linked to that iPhone, is not working as expected or has been modified. It does not always mean the part is faulty.",
      },
      {
        q: "Can a shop tell if a screen was replaced by plugging the iPhone into a computer?",
        a: "No. iOS shows Parts and Service History only on the phone, in Settings > General > About. A computer can read battery and device details, but not that list.",
      },
    ],
    related: ["phone-diagnostics", "repair-ticket-management"],
    relatedGuides: ["repair-intake-checklist", "repair-warranty-policy"],
  },
  {
    slug: "how-to-start-a-phone-repair-business",
    name: "How to start a phone repair business",
    summary: "A checklist from skills and tools to suppliers, prices, terms and software, in the order you will need them.",
    metaTitle: "Start a Phone Repair Business: A Checklist | Repairs helper",
    metaDescription:
      "A practical checklist for starting a phone repair business: skills, tools, parts suppliers, pricing, warranty, paperwork, a counter routine and software.",
    query: "how to start a phone repair business",
    h1: "How to start a phone repair business: a checklist",
    answer:
      "Start with the repair skill and a small set of tools, then line up two parts suppliers, set prices from your real costs, write your warranty and intake terms, register and insure the business as your local rules require, and set up one system for repairs, payments and stock before the first customer arrives. Most new shops start with screens, batteries and charging ports on popular models.",
    published: "2026-12-14",
    updated: "2026-12-14",
    sections: [
      {
        heading: "Decide what you will fix first",
        body: [
          "A narrow list done well beats a long list done nervously. Screens, batteries, charging ports and back glass on the phones people around you actually carry are the everyday walk-in jobs, and they need the least specialist equipment. Board-level work, liquid damage and data recovery can come later, once you have the training and the tools.",
          "Write the list down with the models you will cover. It decides your tools, your first stock order and your price list.",
        ],
      },
      {
        heading: "Learn on phones that do not matter",
        body: [
          "Buy broken phones for parts and practise on them until a screen or battery swap is routine. Time yourself from the first screw to the final test: that number goes straight into your prices. Repair courses and published repair guides can shorten the learning curve, but nothing replaces repetitions on real devices.",
        ],
      },
      {
        heading: "Tools and a bench",
        body: ["A starter bench for screens, batteries and ports usually has:"],
        list: [
          "Precision screwdrivers with the bits your models use, plus spudgers, opening picks and suction cups.",
          "A heat source for adhesive (a heat plate or a hot-air station) and fresh adhesive strips.",
          "Fine tweezers, a magnifier or microscope, and good light.",
          "An anti-static mat and wrist strap.",
          "Isopropyl alcohol and lint-free cloths for cleaning.",
          "A known-good charger and cables for testing, and a tray to keep screws in order.",
        ],
      },
      {
        heading: "Find two parts suppliers",
        body: [
          "One supplier is a single point of failure: stock runs out, shipping slips, a batch arrives faulty. Open accounts with two, compare their part grades, warranty and return terms as carefully as their prices, and ask each for a price list you can search.",
          "Start with a small stock of your most common parts and order the rest per repair, taking a deposit when you order for a customer.",
        ],
        links: [{ href: "/features/parts-ordering", label: "Searching supplier price lists and ordering in Repairs helper" }],
      },
      {
        heading: "Set prices from your own costs",
        body: [
          "Work out what an hour at the bench costs you, add the landed cost of each part, and put a margin on top. Then check the result against shops near you, but do not copy a price that does not cover your own costs.",
        ],
        links: [
          { href: "/guides/how-to-price-repairs", label: "How to price repairs, with a worked example" },
          { href: "/guides/how-much-do-repairs-cost", label: "What customers are paying for in a repair price" },
        ],
      },
      {
        heading: "Write your terms before your first repair",
        body: [
          "Decide your warranty, what you record at check-in, what happens to data and passcodes, how deposits work and what you do when a device is never collected. Put them on your work order and your invoice so the customer sees them before you start.",
        ],
        links: [
          { href: "/guides/repair-warranty-policy", label: "Repair warranty policy, with sample wording" },
          { href: "/guides/repair-intake-checklist", label: "Repair intake checklist" },
          { href: "/guides/unclaimed-repairs-policy", label: "When customers do not pick up their repairs" },
        ],
      },
      {
        heading: "Register, insure and check the rules",
        body: [
          "Check the law where you operate. Depending on where you are, that can include registering the business, collecting sales tax on parts and labour, insurance for customer devices in your care and for your premises, consumer rules on repairs and warranties, and records you must keep if you buy or sell used phones. An accountant or your local business office can tell you what applies.",
        ],
      },
      {
        heading: "Set up your counter routine",
        body: ["Decide how every repair will run before the first one walks in:"],
        steps: [
          { title: "Check in", body: "Record the customer, the device, its IMEI or serial, the fault, existing damage and a spending limit, and get a signature." },
          { title: "Test before and after", body: "Test the phone at check-in and again before handover, so you can show what changed." },
          { title: "Keep the customer posted", body: "Tell them when the part is ordered, when it is ready and what it costs." },
          { title: "Invoice and hand over", body: "Parts and labour on separate lines, the warranty on the invoice, payment taken, phone returned." },
        ],
        links: [
          { href: "/guides/repair-work-order-template", label: "Free printable work order template" },
          { href: "/guides/repair-invoice-template", label: "Free printable invoice template" },
        ],
      },
      {
        heading: "Choose software before you are busy",
        body: [
          "Paper works for the first few repairs a week. After that, lost tickets, forgotten deposits and stock that never gets counted start to cost real money. Look for check-in built for a counter, estimates and invoices, a point of sale, stock with supplier ordering, and customer updates, and try it on real repairs before you rely on it.",
        ],
        links: [
          { href: "/guides/what-is-repair-shop-software", label: "What repair shop software does and how to choose" },
          { href: "/free-repair-shop-software", label: "Free repair shop software" },
        ],
      },
      {
        heading: "Get your first customers",
        body: [
          "Set up a Google Business Profile with your hours, the repairs you do and real photos of your bench. Ask happy customers for a review after pickup. Tell nearby businesses that do not repair phones what you fix, and make your prices easy to find.",
        ],
      },
    ],
    inApp: [
      "Repairs helper is free during early access, with every staff account included: check-in with a signature, estimates and invoices, a point of sale, stock with supplier price lists and purchase orders, and a customer portal.",
      "With the Windows PC app, phones get a USB battery and device health report at check-in. The PC app is not a public download yet.",
    ],
    faqs: [
      {
        q: "Do I need a licence or certification to repair phones?",
        a: "It depends on where you are. Business registration, tax and consumer rules apply almost everywhere, and some places regulate buying and selling used phones. Check the law where you operate. Training certificates are optional but can help customers trust a new shop.",
      },
      {
        q: "How much does it cost to start a phone repair business?",
        a: "It depends on premises, tools and first stock, which vary too much by place to give one figure. List your one-time costs (tools, fit-out, first stock) and your monthly costs (rent, insurance, software, marketing), then price your repairs so a normal month covers the monthly total.",
      },
      {
        q: "Which repairs should a new phone repair shop offer first?",
        a: "Screens, batteries, charging ports and back glass on the most common models near you. They need the least specialist equipment and are the everyday walk-in jobs. Add board-level and liquid damage work once you are trained and equipped for it.",
      },
      {
        q: "What software does a phone repair shop need?",
        a: "Something that covers check-in, repair status, estimates and invoices, a till, stock and supplier orders, and customer updates. Try it with a few real repairs before you depend on it.",
      },
    ],
    related: ["repair-ticket-management", "parts-ordering"],
    relatedGuides: ["how-to-price-repairs", "repair-intake-checklist"],
  },
  {
    slug: "repair-work-order-template",
    name: "Repair work order template",
    summary: "A free printable repair ticket for the counter: customer, device, fault, condition, spending limit, signatures and a claim check.",
    metaTitle: "Free Repair Work Order Template (Printable) | Repairs helper",
    metaDescription:
      "A free printable repair work order and ticket template for phone, computer and electronics shops, with what each field is for and how to use it.",
    query: "repair work order template",
    h1: "Free printable repair work order template",
    answer:
      "Print the blank repair work order below, or save it as a PDF, and fill one in for every device you check in. It has room for the customer, the device and its serial or IMEI, the fault in the customer's words, the condition at drop-off, what was left with it, a spending limit, technician notes, two signatures and a tear-off claim check the customer keeps.",
    published: "2026-12-14",
    updated: "2026-12-14",
    template: "repair-work-order",
    sections: [
      {
        heading: "What is on the template, and why",
        body: ["Every field answers a question that otherwise comes up at the worst moment:"],
        list: [
          "Work order number: written on both halves, so the device and the customer's claim check match.",
          "Customer name, phone and email: who to call, and who may collect.",
          "Device, make and model, serial or IMEI: which device this is, even if two identical ones are on the shelf.",
          "Passcode, or a note that it was declined: whether you can test the device after the repair.",
          "Condition at drop-off: scratches, cracks and dents that were already there.",
          "Left with the device: SIM card, case, charger, memory card.",
          "The fault in the customer's words: what to fix, and what was not mentioned.",
          "Spending limit and diagnostic fee: what you may do without calling.",
          "Technician notes: what was found, what was done and which parts were used.",
          "Signatures: agreement to the terms at drop-off, and who collected the device.",
        ],
      },
      {
        heading: "How to use it at the counter",
        body: ["Fill it in with the customer still at the counter, not after they have left:"],
        steps: [
          { title: "Fill in the top half together", body: "Read the fault and condition back to the customer, agree the spending limit and get the drop-off signature." },
          { title: "Tear off the claim check", body: "The customer keeps the bottom strip with the work order number and your phone number." },
          { title: "Keep the sheet with the device", body: "Bag the device with the sheet so the bench always has the details." },
          { title: "Write down the work", body: "Note what you found, what you did and the parts used, then raise the invoice." },
          { title: "Sign it out", body: "At pickup, the person collecting signs and dates the Released to line." },
        ],
        links: [{ href: "/guides/repair-intake-checklist", label: "What to record at check-in, in more detail" }],
      },
      {
        heading: "Terms worth printing on it",
        body: [
          "The template carries short sample terms. Adapt them to your shop and check the law where you operate before you rely on them.",
        ],
        sample:
          "I authorise the repair described above, up to the spending limit shown. The shop is not responsible for loss of data; please back up your device. Existing damage is recorded above. Devices not collected after our final notice may be recycled or sold to cover charges, where local law allows.",
        links: [
          { href: "/guides/repair-warranty-policy", label: "Repair warranty policy, with sample wording" },
          { href: "/guides/unclaimed-repairs-policy", label: "What to do when nobody collects a device" },
        ],
      },
      {
        heading: "When paper stops working",
        body: [
          "A paper work order is fine for a handful of repairs a week. As the shelf fills up it gets harder to see what is late, what is waiting on a part and who has paid a deposit, and a lost sheet is a lost record. That is usually the point to move the counter to repair shop software.",
        ],
      },
    ],
    inApp: [
      "Every repair in Repairs helper prints as a one-page work order with your shop's name and logo, the customer and device, the fault, charges so far, room for technician notes, the drop-off signature captured on screen, and a claim check with a barcode the counter can scan at pickup.",
      "The passcode prints as On file unless you choose to show it, because the sheet travels around the shop.",
    ],
    faqs: [
      {
        q: "Is the template free to use?",
        a: "Yes. Print it or save it as a PDF and use it in your shop, with no sign-up.",
      },
      {
        q: "What paper size does it print on?",
        a: "It is laid out to fit one US Letter or A4 page. Choose your paper in the print dialog.",
      },
      {
        q: "Can I add my shop's name and logo?",
        a: "The blank version has a box at the top to write or stamp your details. Repairs helper prints the same kind of work order with your name, logo and terms already filled in.",
      },
      {
        q: "Is a work order the same as an invoice?",
        a: "No. The work order records what came in and what was agreed before the work. The invoice is the bill at the end, with parts, labour, tax and payment.",
      },
    ],
    related: ["repair-ticket-management", "estimates-and-invoices"],
    relatedGuides: ["repair-invoice-template", "repair-intake-checklist"],
  },
  {
    slug: "repair-invoice-template",
    name: "Repair invoice template",
    summary: "A free printable repair invoice with parts and labour lines, tax, deposit, balance due, payment and warranty.",
    metaTitle: "Free Repair Invoice Template (Printable) | Repairs helper",
    metaDescription:
      "A free printable repair invoice template for repair shops: parts and labour lines, tax, deposit and balance due, warranty and terms, and how to fill it in.",
    query: "repair invoice template",
    h1: "Free printable repair invoice template",
    answer:
      "Print the blank repair invoice below, or save it as a PDF. It has room for your shop's details, the customer, the device and work order number, parts and labour on separate lines, tax, any deposit already paid, the balance due, how the customer paid, and the warranty and terms. Fill one in for each repair at pickup and keep a copy for your records.",
    published: "2026-12-14",
    updated: "2026-12-14",
    template: "repair-invoice",
    sections: [
      {
        heading: "What a repair invoice should include",
        body: ["A repair invoice is a bill, a receipt and a warranty record in one:"],
        list: [
          "Your shop's name, address, phone and any tax number your local rules require.",
          "A unique invoice number and the date.",
          "The customer's name and contact details.",
          "The device, its serial or IMEI, and the work order number, so the invoice ties back to the repair.",
          "Each part and each piece of labour on its own line, with quantity, rate and amount.",
          "Subtotal, tax, total, any deposit already paid, and the balance due.",
          "How and when it was paid.",
          "The warranty: how long it lasts and what it covers.",
        ],
      },
      {
        heading: "Parts and labour on separate lines",
        body: [
          "Listing the screen and the labour to fit it separately shows the customer what they paid for, makes warranty claims easier (a warranty usually covers the part and the work, not the whole device), and helps if parts and labour are taxed differently where you are.",
        ],
      },
      {
        heading: "Deposits and part payments",
        body: [
          "If you took a deposit when you ordered the part, write it under the total and show the balance due. A customer who sees their deposit on the invoice does not need to be reminded they paid it.",
        ],
      },
      {
        heading: "A worked example",
        body: ["These numbers are an example to show the layout, not suggested prices."],
        steps: [
          { title: "Screen, aftermarket grade: $85.00", body: "One part line, with the grade written on it." },
          { title: "Labour, screen replacement: $50.00", body: "One labour line for fitting and testing." },
          { title: "Subtotal $135.00, tax $6.75, total $141.75", body: "Tax at 5% in this example; use the rate and rules where you operate." },
          { title: "Deposit $40.00, balance due $101.75", body: "The deposit taken when the screen was ordered comes off the total." },
        ],
      },
      {
        heading: "Tax, numbering and keeping copies",
        body: [
          "Check the law where you operate: whether you must charge sales tax on parts, labour or both, what an invoice must show, and how long you must keep copies. Number invoices in order without gaps so your records are easy to check.",
        ],
        links: [{ href: "/guides/how-to-price-repairs", label: "How to price the lines on the invoice" }],
      },
    ],
    inApp: [
      "Repairs helper raises the invoice from the repair: logged time becomes labour lines at your labour rate, a deposit is applied, and warranty days set on a product are copied onto the invoice line.",
      "Invoices print as a page with your shop's name and logo, can be emailed, and can be paid online from the customer portal when Stripe or Square is connected.",
    ],
    faqs: [
      {
        q: "Is the invoice template free?",
        a: "Yes. Print it or save it as a PDF and use it in your shop, with no sign-up.",
      },
      {
        q: "Do I need to charge tax on repairs?",
        a: "It depends on where you operate. In some places parts and labour are taxed the same, in others differently. Check with your tax authority or an accountant.",
      },
      {
        q: "Can I use it as a receipt?",
        a: "Yes. Fill in how and when the customer paid, show the balance due as zero, and give them a copy.",
      },
      {
        q: "Should the warranty go on the invoice?",
        a: "Yes. The invoice date is usually when the warranty starts, so writing its length and what it covers on the invoice gives the customer and you one record to check later.",
      },
    ],
    related: ["estimates-and-invoices", "point-of-sale"],
    relatedGuides: ["repair-work-order-template", "repair-warranty-policy"],
  },
];

export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

/** "Why intake matters" → "why-intake-matters", for in-page links. */
export function sectionId(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
