import { useState } from "react";
import emailjs from "@emailjs/browser";
import emailConfig from "../../config/email";

/* Who is writing, so a recruiter has a path as clear as a client's. The choice
   is prefixed onto the message, so the email template needs no new field. */
export const TOPICS = ["Hiring", "A project", "Something else"];

/* What each kind of message should say. Shown under the message field and, in
   its place on the sheet, until something is typed. */
export const PROMPTS = {
  Hiring: "The team, the stack and where it is based.",
  "A project": "What it does and where it is stuck.",
  "Something else": "What it is, and what you need from me.",
};

const EMPTY = { name: "", email: "", message: "" };

/**
 * The Contact page's form as state, so the form (ContactForm) and the sheet
 * that previews it (MessageSheet) read the same thing.
 *
 * `sent` is what went out and when, once a message has been sent; `again`
 * clears it for another one.
 */
export const useContactForm = () => {
  const [topic, setTopic] = useState(TOPICS[0]);
  const [data, setData] = useState(EMPTY);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(null);

  const change = (event) => {
    const { name, value } = event.target;
    setData((before) => ({ ...before, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFailed(false);
    try {
      await emailjs.send(
        emailConfig.serviceId,
        emailConfig.templateId,
        { ...data, message: `[${topic}] ${data.message}` },
        emailConfig.publicKey
      );
      setSent({ ...data, topic, at: new Date() });
      setData(EMPTY);
    } catch (error) {
      console.error("Failed to send message:", error);
      setFailed(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const again = () => {
    setSent(null);
    setFailed(false);
  };

  return {
    topic,
    setTopic,
    data,
    change,
    submit,
    again,
    isSubmitting,
    failed,
    sent,
  };
};
