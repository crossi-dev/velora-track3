// src/lib/mcp/_lib/contact-leads.ts — pure lead classifier for list_contact_leads.
//
// There is NO Lead/ContactLead Prisma model or DB table in this repo, and adding one
// would be a new data-model/migration (out of scope). This operates ONLY on the contact
// list the caller passes in the tool call — never a live CRM/DB query. Callers typically
// source that list from find_customer first, then pass its results here to filter.

export interface ContactRecord {
  name: string;
  phone?: string;
  email?: string;
  /** True when this contact has an on-record purchase. Absent/false means not yet a customer. */
  hasPurchased?: boolean;
  tags?: string[];
}

export interface ListContactLeadsFilter {
  /** When true, only include leads that have a phone number on file. */
  requirePhone?: boolean;
  /** When true, only include leads that have an email on file. */
  requireEmail?: boolean;
  /**
   * Tag set (case-insensitive) that marks a contact as a lead regardless of
   * hasPurchased. Defaults to ["lead", "prospect"].
   */
  leadTags?: string[];
}

export interface LeadContact extends ContactRecord {
  /** Why this contact qualified as a lead. */
  leadReason: "not_purchased" | "tagged";
}

export interface ListContactLeadsResult {
  leads: LeadContact[];
  total: number;
  totalContacts: number;
}

const DEFAULT_LEAD_TAGS = ["lead", "prospect"];

/**
 * Classifies which of the GIVEN contacts qualify as leads: either they have not
 * purchased yet (hasPurchased !== true), or they carry an explicit lead/prospect tag
 * (case-insensitive). Optional filter narrows the result further (require phone/email,
 * or a custom tag set). Pure — no database access, operates only on the input array.
 */
export function classifyLeads(
  contacts: ContactRecord[],
  filter: ListContactLeadsFilter = {},
): ListContactLeadsResult {
  const leadTags = new Set((filter.leadTags ?? DEFAULT_LEAD_TAGS).map((t) => t.toLowerCase()));

  const leads: LeadContact[] = [];
  for (const contact of contacts) {
    const tags = (contact.tags ?? []).map((t) => t.toLowerCase());
    const isTagged = tags.some((t) => leadTags.has(t));
    const notPurchased = contact.hasPurchased !== true;

    if (!isTagged && !notPurchased) continue; // has purchased AND no lead tag — not a lead
    if (filter.requirePhone && !contact.phone) continue;
    if (filter.requireEmail && !contact.email) continue;

    leads.push({ ...contact, leadReason: isTagged ? "tagged" : "not_purchased" });
  }

  return { leads, total: leads.length, totalContacts: contacts.length };
}
