"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AtSign, Github, Linkedin } from "lucide-react";
import ContactGrain from "@/components/ContactGrain";
import styles from "./contact.module.css";
import { ArrowNE } from "@/components/Arrow";

const PROJECT_TYPES = ["Website", "Web app", "Dashboard", "Other"];

// Same icons as the nav menu. Threads' mark is a stylised "@", hence AtSign.
const ELSEWHERE = [
  { label: "GitHub", icon: Github, href: "https://github.com/dnishsyzwn" },
  { label: "LinkedIn", icon: Linkedin, href: "https://www.linkedin.com/in/danish-syazwan-109725339/" },
  { label: "Threads", icon: AtSign, href: "https://www.threads.com/@dnishdev" },
];

const EMPTY_FORM = { name: "", email: "", phone: "", service: "", message: "" };

function ContactPlanPrefill({ onPlan }: { onPlan: (message: string) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    const plan = searchParams.get("plan");
    if (plan) {
      onPlan(`Hi Danish, I'm reaching out regarding the "${plan}" plan. Let's discuss getting started!`);
    }
  }, [searchParams, onPlan]);
  return null;
}

export default function ContactPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const successRef = useRef<HTMLHeadingElement>(null);

  // Stable identity, so the prefill effect only reruns when the query changes.
  const [prefill] = useState(() => (message: string) => setForm((f) => ({ ...f, message })));

  const bind = (key: keyof typeof EMPTY_FORM) => ({
    id: `contact-${key}`,
    name: key,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
    className: styles.input,
  });

  // The submit button unmounts on success, so move focus to the confirmation.
  useEffect(() => {
    if (status === "success") successRef.current?.focus();
  }, [status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, subject: `Portfolio Message from ${form.name}` }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to send your message. Please try again.");
      }

      setStatus("success");
    } catch (err: unknown) {
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "Something went wrong while sending.");
    }
  };

  const handleReset = () => {
    setForm(EMPTY_FORM);
    setStatus("idle");
    setErrorMessage("");
  };

  return (
    <div className={styles.page}>
      <ContactGrain className={styles.grain} />

      <Suspense fallback={null}>
        <ContactPlanPrefill onPlan={prefill} />
      </Suspense>

      <h1 className={styles.headline}>
        Have something{" "}
        <br />
        in mind?
      </h1>

      <div className={styles.body}>
        <div className={styles.main}>
          {status === "success" ? (
            <div className={styles.success}>
              <h2 ref={successRef} tabIndex={-1}>
                Message sent.
              </h2>
              <p>
                Thank you, {form.name}. I&apos;ll reply to {form.email}.
              </p>
              <button type="button" onClick={handleReset} className={styles.submit}>
                Send another <span aria-hidden="true"><ArrowNE /></span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className={styles.field}>
                <label htmlFor="contact-name" className={styles.label}>
                  (Name)
                </label>
                <div className={styles.control}>
                  <input {...bind("name")} type="text" required autoComplete="name" placeholder="e.g. DANISH SYAZWAN" />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="contact-email" className={styles.label}>
                  (Email)
                </label>
                <div className={styles.control}>
                  <input {...bind("email")} type="email" required autoComplete="email" placeholder="you@example.com" />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="contact-phone" className={styles.label}>
                  (Phone)
                </label>
                <div className={styles.control}>
                  <input {...bind("phone")} type="tel" autoComplete="tel" placeholder="e.g. 012 345 6789" />
                  <span className={styles.hint}>Optional</span>
                </div>
              </div>

              <fieldset className={styles.field}>
                <legend className={styles.label}>(Project)</legend>
                <div className={styles.control}>
                  <div className={styles.chips}>
                    {PROJECT_TYPES.map((type) => (
                      <label key={type} className={styles.chip}>
                        <input
                          type="radio"
                          name="service"
                          value={type}
                          checked={form.service === type}
                          onChange={() => setForm((f) => ({ ...f, service: type }))}
                        />
                        <span>{type}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>

              <div className={`${styles.field} ${styles.messageField}`}>
                <label htmlFor="contact-message" className={styles.label}>
                  (Message)
                </label>
                <div className={styles.control}>
                  <textarea {...bind("message")} required rows={3} data-lenis-prevent placeholder="Tell me about it" />
                </div>
              </div>

              {status === "error" && (
                <p role="alert" className={styles.error}>
                  {errorMessage}
                </p>
              )}

              <div className={styles.actions}>
                <button type="submit" disabled={status === "submitting"} className={styles.submit}>
                  {status === "submitting" ? (
                    "Sending…"
                  ) : (
                    <>
                      Send message <span aria-hidden="true"><ArrowNE /></span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className={styles.aside}>
          <h2>(Elsewhere)</h2>
          {ELSEWHERE.map(({ label, icon: Icon, href }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer">
              <Icon size={18} aria-hidden="true" />
              {label} <ArrowNE />
            </a>
          ))}
        </aside>
      </div>
    </div>
  );
}
