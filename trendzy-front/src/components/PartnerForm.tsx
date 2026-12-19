import { useId, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ctaClass } from "@/components/Cta";
import { businessApiFetch } from "@/lib/api";
import { trackPartnerEnquiry } from "@/lib/google-analytics";
import { BUDGETS, INTERESTS } from "@/lib/partners";

type Field = "brandName" | "website" | "instagram" | "contactName" | "email" | "interest" | "budget" | "message";

const FIELD_HELP: Record<Field, string> = {
  brandName: "Add your brand's name (2–100 characters).",
  website: "Add your store's address, like yourbrand.in.",
  instagram: "Add your Instagram handle, like @yourbrand.",
  contactName: "Add your name (2–100 characters).",
  email: "Add a work email we can reply to.",
  interest: "Choose what you're interested in.",
  budget: "Choose a budget band, or leave it empty.",
  message: "Keep the message under 3,000 characters.",
};

const inputClass = "min-h-11 rounded-xl bg-cream/50";
const selectClass = "min-h-11 w-full rounded-xl border border-input bg-cream/50 px-3 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The /partners enquiry: sent to hello@trendxee.com and kept, same protections as the contact form. */
export function PartnerForm() {
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<Set<Field>>(new Set());
  const [sentTo, setSentTo] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const get = (name: string) => String(values.get(name) || "").trim();
    const payload = {
      brandName: get("brandName"), website: get("website"), instagram: get("instagram"), contactName: get("contactName"),
      email: get("email"), interest: get("interest"), budget: get("budget"), message: get("message"), officeFax: get("officeFax"),
    };
    setPending(true); setError(""); setInvalid(new Set()); setSentTo("");
    try {
      const response = await businessApiFetch("/api/contact/partners", { method: "POST", body: JSON.stringify(payload), signal: AbortSignal.timeout(20000) });
      if (response.status === 429) { setError("Please wait 15 minutes before sending another enquiry."); return; }
      if (response.status === 400) {
        const body = await response.json().catch(() => ({}));
        const fields = new Set<Field>(Array.isArray(body?.fields) ? body.fields : []);
        setInvalid(fields);
        setError(fields.size ? "Please check the highlighted fields." : "Please check the form and try again.");
        return;
      }
      if (!response.ok) throw new Error("Enquiry service unavailable");
      trackPartnerEnquiry(payload.interest, payload.budget);
      form.reset();
      setSentTo(payload.email);
    } catch {
      setError("We couldn't confirm your enquiry was sent. Please try again later, or email hello@trendxee.com.");
    } finally {
      setPending(false);
    }
  };

  const field = (name: Field) => ({
    id: `${id}-${name}`,
    name,
    "aria-invalid": invalid.has(name) || undefined,
    "aria-describedby": invalid.has(name) ? `${id}-${name}-error` : undefined,
  });
  const fieldError = (name: Field) =>
    invalid.has(name) ? <p id={`${id}-${name}-error`} className="text-xs text-clay-ink">{FIELD_HELP[name]}</p> : null;

  if (sentTo) {
    return (
      <div role="status" className="rounded-2xl bg-cream/60 p-6 ring-1 ring-border">
        <p className="font-display text-2xl">Thank you. We've got it.</p>
        <p className="mt-3 text-[15px] leading-relaxed text-ink/75">
          We'll reply to <strong>{sentTo}</strong> with ideas for your brand. Nothing is booked or charged until you agree to it.
        </p>
        <button type="button" onClick={() => setSentTo("")} className="mt-5 text-sm font-semibold underline underline-offset-4">Send another enquiry</button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={submit} className="flex flex-col gap-5" aria-label="Partnership enquiry">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${id}-brandName`}>Brand name</Label>
          <Input required minLength={2} maxLength={100} autoComplete="organization" className={inputClass} {...field("brandName")} />
          {fieldError("brandName")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-website`}>Website</Label>
          <Input required maxLength={200} inputMode="url" autoComplete="url" placeholder="yourbrand.in" className={inputClass} {...field("website")} />
          {fieldError("website")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-instagram`}>Instagram handle</Label>
          <Input required maxLength={120} autoCapitalize="none" spellCheck={false} placeholder="@yourbrand" className={inputClass} {...field("instagram")} />
          {fieldError("instagram")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-contactName`}>Your name</Label>
          <Input required minLength={2} maxLength={100} autoComplete="name" className={inputClass} {...field("contactName")} />
          {fieldError("contactName")}
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-email`}>Work email</Label>
          <Input required type="email" maxLength={254} autoComplete="email" placeholder="you@yourbrand.in" className={inputClass} {...field("email")} />
          {fieldError("email")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-interest`}>Interested in</Label>
          <select required defaultValue="" className={selectClass} {...field("interest")}>
            <option value="" disabled>Choose one</option>
            {INTERESTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {fieldError("interest")}
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-budget`}>Budget <span className="font-normal text-ink/60">(optional)</span></Label>
          <select defaultValue="" className={selectClass} {...field("budget")}>
            <option value="">Prefer not to say</option>
            {BUDGETS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {fieldError("budget")}
        </div>
      </div>
      <div className="hidden" aria-hidden><label>Leave this blank<input name="officeFax" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-message`}>Message <span className="font-normal text-ink/60">(optional)</span></Label>
        <Textarea rows={5} maxLength={3000} placeholder="A drop you're launching, the pieces you'd like seen, dates…" className="rounded-xl bg-cream/50" {...field("message")} />
        {fieldError("message")}
      </div>
      <p className="text-xs leading-relaxed text-ink/65">
        We use these details only to reply about a partnership. We keep enquiries for 12 months and delete yours sooner if you ask at hello@trendxee.com.
        Read our <Link to="/privacy" className="underline underline-offset-4">privacy policy</Link>.
      </p>
      <noscript><p className="text-sm">Please email hello@trendxee.com if JavaScript is disabled.</p></noscript>
      {error && <p role="alert" className="text-sm text-clay-ink">{error}</p>}
      <button type="submit" disabled={pending} aria-busy={pending} className={`${ctaClass("primary", "lg")} w-full disabled:opacity-60`}>
        {pending ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}
