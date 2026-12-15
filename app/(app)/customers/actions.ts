"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { deleteBlockedReason } from "@/components/customers/format";
import { audit } from "@/lib/audit";
import { requireRole, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { duplicateCheck, findDuplicateCustomers, type DuplicateCustomer } from "@/lib/customers/duplicates";
import { mergeCustomers } from "@/lib/customers/merge";
import { emitCustomerEvent } from "@/lib/events";
import { fieldErrorsOf, firstIssueMessage } from "@/lib/form-errors";
import { phoneProblem } from "@/lib/customers/phone-check";

/**
 * Server actions for the Customers module.
 *
 * MULTI-TENANCY: every action resolves `shopId` from the session and either
 * filters on it directly (Customer, Asset — both carry `shopId`) or reaches the
 * row through an already-scoped parent (Contact, via `customer: { shopId }`).
 * A shopId is never read from the wire.
 */

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

/** Result shape for the dialog/inline actions the client awaits directly. */
export type ActionResult = { ok: true } | { ok: false; error: string };

/** `useActionState` shape for the full-page customer form. */
export type CustomerFormState =
  | {
      error?: string;
      fieldErrors?: Record<string, string>;
      duplicates?: DuplicateCustomer[];
      duplicateCheck?: string;
      /** Returned when the caller stays on the page (`noRedirect=1`, e.g. the till). */
      created?: {
        id: string;
        firstName: string;
        lastName: string;
        businessName: string | null;
        phone: string | null;
        mobile: string | null;
        email: string | null;
      };
    }
  | undefined;

// ---------------------------------------------------------------------------
// FormData helpers
// ---------------------------------------------------------------------------

/** Trimmed string, or undefined when the field was blank/absent. */
function text(formData: FormData, key: string): string | undefined {
  const raw = formData.get(key);
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** "Anna  Maria" and "Anna Maria" are the same name. */
function oneSpace(value: string): string {
  return value.trim().split(/\s+/).join(" ");
}

/** Radix Switch / native checkbox submit "on" only when checked. */
function flag(formData: FormData, key: string): boolean {
  const raw = formData.get(key);
  return raw === "on" || raw === "true" || raw === "1";
}


// ---------------------------------------------------------------------------
// Customer create / update
// ---------------------------------------------------------------------------

const customerSchema = z.object({
  firstName: z.string().max(80),
  lastName: z.string().max(80),
  businessName: z.string().max(120).optional(),
  email: z.email("Enter a full email address, like name@example.com, or leave it blank.").max(160).optional(),
  phone: z.string().max(40).optional(),
  mobile: z.string().max(40).optional(),
  address1: z.string().max(160).optional(),
  address2: z.string().max(160).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(40).optional(),
  postalCode: z.string().max(20).optional(),
  country: z.string().max(60).optional(),
  referredBy: z.string().max(120).optional(),
  notes: z.string().max(5000).optional(),
  smsOptIn: z.boolean(),
  emailOptIn: z.boolean(),
  taxExempt: z.boolean(),
  /** A TaxRate id, verified against this shop before it is stored. */
  taxRateId: z.string().max(40).optional(),
}).refine((c) => Boolean(c.firstName || c.lastName || c.mobile || c.phone), {
  path: ["name"],
  message: "Add a name or a phone number",
}).superRefine((c, ctx) => {
  for (const key of ["mobile", "phone"] as const) {
    const problem = phoneProblem(c[key]);
    if (problem) ctx.addIssue({ code: "custom", path: [key], message: problem });
  }
});

type CustomerInput = z.infer<typeof customerSchema>;

/**
 * The counter form sends one "name" box (people type "Sarah Patel", not two
 * fields); older callers still send firstName/lastName. A customer with only
 * a phone number is saved as "Customer" + the number so lists stay readable.
 */
function readName(
  formData: FormData,
  stored?: { firstName: string; lastName: string },
): { firstName: string; lastName: string } {
  const full = text(formData, "name");
  if (full !== undefined) {
    // Editing: the form shows first + last as one box. A name left alone keeps
    // its stored split — "Anna Maria" + "Lopez" must not come back as "Anna" +
    // "Maria Lopez", which would change where they sort.
    if (stored && oneSpace(full) === oneSpace(`${stored.firstName} ${stored.lastName}`)) {
      return { firstName: stored.firstName.slice(0, 80), lastName: stored.lastName.slice(0, 80) };
    }
    const parts = full.split(/\s+/);
    return { firstName: parts[0].slice(0, 80), lastName: parts.slice(1).join(" ").slice(0, 80) };
  }
  return { firstName: text(formData, "firstName") ?? "", lastName: text(formData, "lastName") ?? "" };
}

function readCustomer(formData: FormData, stored?: { firstName: string; lastName: string }) {
  const named = readName(formData, stored);
  const contact = text(formData, "mobile") ?? text(formData, "phone");
  const firstName = named.firstName || named.lastName ? named.firstName : contact ? "Customer" : "";
  const lastName = named.firstName || named.lastName ? named.lastName : (contact ?? "").slice(0, 80);
  return {
    firstName,
    lastName,
    businessName: text(formData, "businessName"),
    email: text(formData, "email")?.toLowerCase(),
    phone: text(formData, "phone"),
    mobile: text(formData, "mobile"),
    address1: text(formData, "address1"),
    address2: text(formData, "address2"),
    city: text(formData, "city"),
    state: text(formData, "state"),
    postalCode: text(formData, "postalCode"),
    country: text(formData, "country"),
    referredBy: text(formData, "referredBy"),
    notes: text(formData, "notes"),
    smsOptIn: flag(formData, "smsOptIn"),
    emailOptIn: flag(formData, "emailOptIn"),
    taxExempt: flag(formData, "taxExempt"),
    // Radix Select cannot hold an empty value, so "none" is the null sentinel.
    taxRateId:
      text(formData, "taxRateId") === "none"
        ? undefined
        : text(formData, "taxRateId"),
  };
}

/**
 * A tax rate id is only stored once it is confirmed to belong to this shop —
 * otherwise a forged value would pin a customer to another tenant's rate.
 * An exempt customer keeps no rate at all: 0% is not a rate, it is the absence
 * of one.
 */
async function validTaxRateId(
  shopId: string,
  taxRateId: string | undefined,
  taxExempt: boolean,
): Promise<string | null> {
  if (taxExempt || !taxRateId) return null;
  const rate = await db.taxRate.findFirst({
    where: { id: taxRateId, shopId },
    select: { id: true },
  });
  return rate?.id ?? null;
}

/**
 * Explicit nulls for every optional column — on update, `undefined` means
 * "leave unchanged" in Prisma, which would make clearing a field impossible.
 */
function customerData(input: CustomerInput) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    businessName: input.businessName ?? null,
    email: input.email ?? null,
    phone: input.phone ?? null,
    mobile: input.mobile ?? null,
    address1: input.address1 ?? null,
    address2: input.address2 ?? null,
    city: input.city ?? null,
    state: input.state ?? null,
    postalCode: input.postalCode ?? null,
    country: input.country ?? "US",
    referredBy: input.referredBy ?? null,
    notes: input.notes ?? null,
    smsOptIn: input.smsOptIn,
    emailOptIn: input.emailOptIn,
    taxExempt: input.taxExempt,
  };
}

export async function createCustomerAction(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const { shopId, role } = await requireUser();
  const noRedirect = flag(formData, "noRedirect");
  if (noRedirect && role !== "OWNER" && role !== "FRONT_DESK") {
    return { error: "Only front desk or the owner can add a customer at the till." };
  }

  const parsed = customerSchema.safeParse(readCustomer(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const check = duplicateCheck(parsed.data.phone, parsed.data.mobile);
  if (check && formData.get("confirmDuplicate") !== check) {
    const duplicates = await findDuplicateCustomers(shopId, check);
    if (duplicates.length) return { error: "This phone number already belongs to a customer.", duplicates, duplicateCheck: check };
  }

  const customer = await db.customer.create({
    data: {
      ...customerData(parsed.data),
      shopId,
      taxRateId: await validTaxRateId(
        shopId,
        parsed.data.taxRateId,
        parsed.data.taxExempt,
      ),
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      businessName: true,
      phone: true,
      mobile: true,
      email: true,
    },
  });

  await emitCustomerEvent(shopId, "customer.created", customer.id);

  revalidatePath("/customers");
  if (noRedirect) {
    revalidatePath("/pos");
    return {
      created: {
        id: customer.id,
        firstName: customer.firstName ?? parsed.data.firstName,
        lastName: customer.lastName ?? parsed.data.lastName,
        businessName: customer.businessName ?? parsed.data.businessName ?? null,
        phone: customer.phone ?? parsed.data.phone ?? null,
        mobile: customer.mobile ?? parsed.data.mobile ?? null,
        email: customer.email ?? parsed.data.email ?? null,
      },
    };
  }
  // redirect() throws — must stay outside any try/catch.
  redirect(`/customers/${customer.id}?flash=created`);
}

export async function updateCustomerAction(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const { shopId } = await requireUser();

  const id = text(formData, "id");
  if (!id) return { error: "Couldn’t find this customer. Go back to Customers and open them again." };

  const owned = await db.customer.findFirst({
    where: { id, shopId },
    select: { id: true, firstName: true, lastName: true },
  });
  if (!owned) return { error: "Customer not found." };

  const parsed = customerSchema.safeParse(readCustomer(formData, owned));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  await db.customer.update({
    where: { id },
    data: {
      ...customerData(parsed.data),
      // The form has no country box. Leave the stored one (an API client may
      // have set it) instead of resetting it to "US" on every edit.
      country: parsed.data.country,
      taxRateId: await validTaxRateId(
        shopId,
        parsed.data.taxRateId,
        parsed.data.taxExempt,
      ),
    },
  });

  revalidatePath("/customers");
  revalidatePath(`/customers/${id}`);
  redirect(`/customers/${id}?flash=updated`);
}

// ---------------------------------------------------------------------------
// Inline notes
// ---------------------------------------------------------------------------

export async function saveCustomerNotesAction(
  customerId: string,
  notes: string,
): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const trimmed = notes.trim();
  if (trimmed.length > 5000) {
    return { ok: false, error: "Notes are limited to 5,000 characters." };
  }

  const updated = await db.customer.updateMany({
    where: { id: customerId, shopId },
    data: { notes: trimmed === "" ? null : trimmed },
  });
  if (updated.count === 0) return { ok: false, error: "Customer not found." };

  revalidatePath(`/customers/${customerId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

const contactSchema = z.object({
  name: z.string().min(1, "Give this contact a name.").max(120),
  email: z.email("Enter a full email address, like name@example.com, or leave it blank.").max(160).optional(),
  phone: z.string().max(40).optional(),
  label: z.string().max(60).optional(),
});

function readContact(formData: FormData) {
  return {
    name: text(formData, "name") ?? "",
    email: text(formData, "email")?.toLowerCase(),
    phone: text(formData, "phone"),
    label: text(formData, "label"),
  };
}

export async function createContactAction(
  customerId: string,
  formData: FormData,
): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const parsed = contactSchema.safeParse(readContact(formData));
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  const owned = await db.customer.findFirst({
    where: { id: customerId, shopId },
    select: { id: true },
  });
  if (!owned) return { ok: false, error: "Customer not found." };

  await db.contact.create({
    data: {
      customerId,
      name: parsed.data.name,
      email: parsed.data.email ?? null,
      phone: parsed.data.phone ?? null,
      label: parsed.data.label ?? null,
    },
  });

  revalidatePath(`/customers/${customerId}`);
  return { ok: true };
}

export async function updateContactAction(
  contactId: string,
  formData: FormData,
): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const parsed = contactSchema.safeParse(readContact(formData));
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  // Contact has no shopId of its own — scope through its customer.
  const contact = await db.contact.findFirst({
    where: { id: contactId, customer: { shopId } },
    select: { id: true, customerId: true },
  });
  if (!contact) return { ok: false, error: "Contact not found." };

  await db.contact.update({
    where: { id: contactId },
    data: {
      name: parsed.data.name,
      email: parsed.data.email ?? null,
      phone: parsed.data.phone ?? null,
      label: parsed.data.label ?? null,
    },
  });

  revalidatePath(`/customers/${contact.customerId}`);
  return { ok: true };
}

export async function deleteContactAction(contactId: string): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const contact = await db.contact.findFirst({
    where: { id: contactId, customer: { shopId } },
    select: { id: true, customerId: true },
  });
  if (!contact) return { ok: false, error: "Contact not found." };

  await db.contact.delete({ where: { id: contactId } });

  revalidatePath(`/customers/${contact.customerId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Assets (customer devices)
// ---------------------------------------------------------------------------

const assetSchema = z.object({
  type: z.string().min(1, "Pick what kind of device it is, like Phone or Laptop.").max(60),
  make: z.string().max(60).optional(),
  model: z.string().max(80).optional(),
  serial: z.string().max(80).optional(),
  password: z.string().max(80).optional(),
  notes: z.string().max(1000).optional(),
});

function readAsset(formData: FormData) {
  return {
    type: text(formData, "type") ?? "",
    make: text(formData, "make"),
    model: text(formData, "model"),
    serial: text(formData, "serial"),
    password: text(formData, "password"),
    notes: text(formData, "notes"),
  };
}

function assetData(input: z.infer<typeof assetSchema>) {
  return {
    type: input.type,
    make: input.make ?? null,
    model: input.model ?? null,
    serial: input.serial ?? null,
    password: input.password ?? null,
    notes: input.notes ?? null,
  };
}

export async function createAssetAction(
  customerId: string,
  formData: FormData,
): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const parsed = assetSchema.safeParse(readAsset(formData));
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  const owned = await db.customer.findFirst({
    where: { id: customerId, shopId },
    select: { id: true },
  });
  if (!owned) return { ok: false, error: "Customer not found." };

  await db.asset.create({
    data: { ...assetData(parsed.data), customerId, shopId },
  });

  revalidatePath(`/customers/${customerId}`);
  return { ok: true };
}

export async function updateAssetAction(
  assetId: string,
  formData: FormData,
): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const parsed = assetSchema.safeParse(readAsset(formData));
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  const asset = await db.asset.findFirst({
    where: { id: assetId, shopId },
    select: { id: true, customerId: true },
  });
  if (!asset) return { ok: false, error: "Device not found." };

  await db.asset.update({ where: { id: assetId }, data: assetData(parsed.data) });

  revalidatePath(`/customers/${asset.customerId}`);
  return { ok: true };
}

export async function deleteAssetAction(assetId: string): Promise<ActionResult> {
  const { shopId } = await requireUser();

  const asset = await db.asset.findFirst({
    where: { id: assetId, shopId },
    select: { id: true, customerId: true, _count: { select: { tickets: true } } },
  });
  if (!asset) return { ok: false, error: "Device not found." };

  if (asset._count.tickets > 0) {
    return {
      ok: false,
      error: `This device is attached to ${asset._count.tickets} repair${
        asset._count.tickets === 1 ? "" : "s"
      } and can't be deleted.`,
    };
  }

  await db.asset.delete({ where: { id: assetId } });

  revalidatePath(`/customers/${asset.customerId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Delete customer (OWNER only, and only when nothing references them)
// ---------------------------------------------------------------------------

export async function deleteCustomerAction(customerId: string): Promise<ActionResult> {
  // Hard role guard — redirects a non-owner rather than deleting.
  const { shopId, userId } = await requireRole("OWNER");

  const customer = await db.customer.findFirst({
    where: { id: customerId, shopId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      _count: { select: { tickets: true, invoices: true, estimates: true } },
    },
  });
  if (!customer) return { ok: false, error: "Customer not found." };

  const blocked = deleteBlockedReason(customer._count);
  if (blocked) return { ok: false, error: blocked };

  // Contacts, assets, attachments, comms and portal tokens cascade from Customer.
  await db.customer.delete({ where: { id: customerId } });

  await audit({
    shopId,
    userId,
    action: "customer.deleted",
    entity: "customer",
    entityId: customerId,
    summary: `Deleted customer ${customer.firstName} ${customer.lastName}`,
  });

  revalidatePath("/customers");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Merge a duplicate (owner and front desk; lib/customers/merge.ts)
// ---------------------------------------------------------------------------

/**
 * The confirm button on /customers/<keep>/merge?with=<duplicate>. Everything
 * the duplicate has moves to the kept customer in one transaction, then the
 * duplicate is removed and the audit log says so.
 */
export async function mergeCustomersAction(formData: FormData): Promise<void> {
  const { shopId, userId, role } = await requireUser();
  const keepId = String(formData.get("keepId") ?? "");
  const duplicateId = String(formData.get("duplicateId") ?? "");
  if (role !== "OWNER" && role !== "FRONT_DESK") redirect(`/customers/${keepId}`);

  const result = await mergeCustomers({ shopId, userId, keepId, duplicateId });
  if (!result.ok) redirect(`/customers/${keepId}/merge?with=${encodeURIComponent(duplicateId)}&error=gone`);

  revalidatePath("/customers");
  revalidatePath(`/customers/${keepId}`);
  redirect(`/customers/${keepId}?flash=merged`);
}
