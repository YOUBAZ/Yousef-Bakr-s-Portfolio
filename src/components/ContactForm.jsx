import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { AlertCircle, Check, Loader2, Send } from "lucide-react";
import { BRAND } from "../config/brand";
import { PROMPTS, TOPICS } from "./contact/useContactForm";
import { Button, TextLink } from "./ui";

/**
 * The Contact page's form. Its state lives in useContactForm, so the sheet
 * beside it (contact/MessageSheet) can show the message as it is written.
 * `onField` is told which field has focus ("name", "email", "message") and
 * null when none has.
 */

/* What the reader should know before writing, by what they are writing about.
   These lines were two cards beside the form. */
const Context = ({ topic }) => {
  if (topic === "Hiring") {
    return (
      <>
        <p className="ybz-body">
          The CV has the dates, the stack and the links. The case studies show
          how I work on a real system.
        </p>
        <p className="mt-2 flex flex-wrap gap-x-6">
          <TextLink to="/cv">CV</TextLink>
          <TextLink to="/projects">Case studies</TextLink>
        </p>
      </>
    );
  }
  if (topic === "A project") {
    return (
      <p className="ybz-body">
        Production work in TypeScript, NestJS, Next.js and PostgreSQL: the API,
        the data model and the front end on top of it.
      </p>
    );
  }
  return null;
};
Context.propTypes = { topic: PropTypes.string.isRequired };

const ContactForm = ({ form, onField }) => {
  const { topic, setTopic, data, change, submit, isSubmitting } = form;
  const labelClass = "block text-sm font-medium text-bone";
  const focus = (name) => ({
    onFocus: () => onField?.(name),
    onBlur: () => onField?.(null),
  });

  /* Sent: the sheet has turned over to the receipt; the form steps back. The
     button that had focus is gone, so focus moves to the confirmation, and
     back to the first field when another message is started. */
  const doneRef = useRef(null);
  const nameRef = useRef(null);
  const wasSent = useRef(false);
  const sent = Boolean(form.sent);
  useEffect(() => {
    if (sent) doneRef.current?.focus({ preventScroll: true });
    else if (wasSent.current) nameRef.current?.focus({ preventScroll: true });
    wasSent.current = sent;
  }, [sent]);

  if (form.sent) {
    return (
      <div
        className="space-y-6 outline-none"
        ref={doneRef}
        tabIndex={-1}
        role="status"
      >
        <p className="flex items-start gap-3 text-base leading-7 text-bone">
          <Check
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className="mt-1 shrink-0 text-accent"
          />
          <span>
            Sent. I read every one of these and reply to the ones I can be
            useful on.
          </span>
        </p>
        <Button variant="secondary" onClick={form.again}>
          Write another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset className="space-y-2">
        <legend className={labelClass}>What is this about?</legend>
        <div className="flex flex-wrap gap-2 pt-1">
          {TOPICS.map((t) => (
            <label
              key={t}
              className="ybz-chip cursor-pointer has-[:checked]:border-[var(--ybz-bone)] has-[:checked]:bg-card has-[:checked]:text-bone has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ybz-accent-rule)]"
            >
              <input
                type="radio"
                name="topic"
                value={t}
                checked={topic === t}
                onChange={() => setTopic(t)}
                className="sr-only"
              />
              {t}
            </label>
          ))}
        </div>
        <div className="pt-2" aria-live="polite">
          <Context topic={topic} />
        </div>
      </fieldset>

      <div className="space-y-2">
        <label htmlFor="name" className={labelClass}>
          Name
        </label>
        <input
          type="text"
          id="name"
          ref={nameRef}
          name="name"
          autoComplete="name"
          value={data.name}
          onChange={change}
          required
          className="ybz-input"
          {...focus("name")}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          type="email"
          id="email"
          name="email"
          autoComplete="email"
          value={data.email}
          onChange={change}
          required
          className="ybz-input"
          {...focus("email")}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="message" className={labelClass}>
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={5}
          value={data.message}
          onChange={change}
          required
          aria-describedby="message-hint"
          className="ybz-input resize-y"
          {...focus("message")}
        />
        <p id="message-hint" className="ybz-source">
          {PROMPTS[topic]}
        </p>
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        icon={isSubmitting ? Loader2 : Send}
        className={`w-full ${isSubmitting ? "[&>svg]:animate-spin" : ""}`}
      >
        {isSubmitting ? "Sending" : "Send"}
      </Button>

      {/* Section 3.5 rule 1 has no red and no green. State is carried by an
          icon and the wording, not by a colour outside the palette. */}
      <div aria-live="polite">
        {form.failed && (
          <p
            role="alert"
            className="flex items-start gap-3 text-sm leading-6 text-accent"
          >
            <AlertCircle
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="mt-1 shrink-0"
            />
            <span>
              That did not send. Try again, or email me directly at{" "}
              <a
                href={`mailto:${BRAND.email}`}
                className="underline underline-offset-4"
              >
                {BRAND.email}
              </a>
              .
            </span>
          </p>
        )}
      </div>
    </form>
  );
};

ContactForm.propTypes = {
  /** What useContactForm returns. */
  form: PropTypes.object.isRequired,
  onField: PropTypes.func,
};

export default ContactForm;
