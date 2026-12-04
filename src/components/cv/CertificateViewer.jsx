import { useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { X } from "lucide-react";
import { TextLink } from "../ui";
import { sentence } from "./useCertificates";

/**
 * One certificate at full size, as issued (in colour), over the page. Closes
 * on Escape, on the button and on a click outside the sheet; focus goes to
 * the button when it opens and back to where it was when it closes.
 */
const CertificateViewer = ({ certificate, onClose }) => {
  const closeRef = useRef(null);
  const boxRef = useRef(null);
  const closeFn = useRef(onClose);
  closeFn.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") closeFn.current();
      if (event.key !== "Tab") return;
      // Focus stays inside the sheet.
      const items = [...boxRef.current.querySelectorAll("button, a[href]")];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink px-4 py-10"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={certificate.title}
    >
      <div
        ref={boxRef}
        className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-lg border border-edge bg-ink p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          ref={closeRef}
          className="absolute right-6 top-6 z-10 inline-flex h-10 w-10 items-center justify-center rounded-sm border border-edge bg-card text-bone transition-colors hover:border-hairline"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className="ybz-frame rounded-sm border-b-0">
          <img
            src={certificate.image}
            alt={certificate.title}
            className="mx-auto max-h-[70vh]"
          />
        </div>
        <div className="mt-4 space-y-1">
          <p className="ybz-meta">{sentence(certificate.category)}</p>
          <h3 className="ybz-title">{certificate.title}</h3>
          <p className="ybz-source">{certificate.issuer}</p>
          {certificate.credentialUrl && (
            <TextLink href={certificate.credentialUrl} className="mt-2">
              Verify credential
            </TextLink>
          )}
        </div>
      </div>
    </div>
  );
};

CertificateViewer.propTypes = {
  certificate: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default CertificateViewer;
