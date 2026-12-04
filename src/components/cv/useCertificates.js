import { useEffect, useState } from "react";

/**
 * The certificates in public/data/certificates.json, for the CV page.
 * Returns `{ certificates, isLoading, error }`.
 */
export const useCertificates = () => {
  const [certificates, setCertificates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        const res = await fetch("/data/certificates.json", {
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Unable to load certificates");
        const payload = await res.json();
        setCertificates(
          Array.isArray(payload.certificates) ? payload.certificates : []
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error(err);
          setError("Unable to load certificates right now.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    load();
    return () => controller.abort();
  }, []);

  return { certificates, isLoading, error };
};

/* The 480px copy of a scan (scripts/build-thumbs.py). */
export const thumbOf = (image) =>
  image
    .replace("/images/certificates/", "/images/thumbs/certificates/")
    .replace(/\.[a-z]+$/i, ".jpg");

/* The data's categories are set in title case; the site is sentence case.
   A word with a capital inside it ("DevOps") is a name and keeps its case. */
export const sentence = (label) =>
  label
    .split(" ")
    .map((word, i) =>
      i === 0 || /[A-Z]/.test(word.slice(1)) ? word : word.toLowerCase()
    )
    .join(" ");
