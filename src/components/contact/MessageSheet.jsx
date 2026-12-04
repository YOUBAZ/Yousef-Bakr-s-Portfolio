import { useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { BRAND } from "../../config/brand";
import { prefersReducedMotion } from "../../utils/scroll";
import { link } from "../world/link";
import { PROMPTS } from "./useContactForm";

/**
 * The message as a sheet: a spec sheet standing beside the form that fills in
 * as the form is written. It has two faces. A change of subject turns it over
 * to the other face, set for that subject. The row for the field in focus
 * carries the signal marker, the sheet leans a little towards the pointer,
 * and the world's Merge Y beside it turns to the field being written (the
 * "letter" pose, link.lookX/lookY).
 *
 * Sending plays one scene (SendScene): the sheet folds in three, goes into an
 * envelope in the shape of a paper plane, and the plane flies off; a receipt
 * of what went out then arrives where the sheet stood.
 *
 * It is a picture of the form, hidden from assistive tech: everything on it
 * is in the form. Styles: THE CONTACT PAGE in index.css. Under reduced motion
 * it stands still, changes face at once and nothing flies.
 */

const LEAN = 5; // degrees the sheet leans towards the pointer, at most
const SCENE = 3800; // ms from the fold to the receipt, as in index.css
const AWAY = [-0.2, 0.5]; // where the Y looks while the plane leaves
/* Where the Y looks for each field, in radians: up for the first field, down
   for the last, and always round towards the form. */
const LOOK = {
  name: [-0.12, -0.22],
  email: [0, -0.22],
  message: [0.14, -0.22],
};

const day = (date) =>
  date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
const time = (date) =>
  date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const Row = ({ label, value, empty, on }) => (
  <div className="ybz-ct__row" data-on={on ? "" : undefined}>
    <dt>{label}</dt>
    <dd data-empty={value ? undefined : ""}>{value || empty}</dd>
  </div>
);
Row.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string,
  empty: PropTypes.string,
  on: PropTypes.bool,
};

/* One face: the message as it stands, or the receipt of one that was sent. */
const Face = ({ side, view, data, field }) => {
  const { sent } = view;
  const shown = sent || { ...data, topic: view.topic };
  const today = day(sent ? sent.at : new Date());
  return (
    <div className="ybz-ct__face" data-side={side}>
      <p className="ybz-ct__strip">
        <span>{BRAND.name}</span>
        <span>
          {sent ? "Receipt" : "Message"} · {today}
        </span>
      </p>
      <p className="ybz-ct__kind">{shown.topic}</p>
      <hr className="ybz-rule" />
      <dl className="ybz-ct__rows">
        <Row label="To" value={`${BRAND.name}, ${BRAND.role}`} />
        <Row
          label="From"
          value={shown.name}
          empty="Your name"
          on={!sent && field === "name"}
        />
        <Row
          label="Reply to"
          value={shown.email}
          empty="Your email"
          on={!sent && field === "email"}
        />
      </dl>
      <div
        className="ybz-ct__body"
        data-on={!sent && field === "message" ? "" : undefined}
        data-empty={shown.message ? undefined : ""}
      >
        {/* A long message shows its last lines: the ones being written. */}
        <p>{shown.message || PROMPTS[shown.topic]}</p>
      </div>
      <p className="ybz-ct__foot">
        <span>{sent ? `Sent ${time(sent.at)}` : "Not sent yet"}</span>
        <span>{shown.message.length} characters</span>
      </p>
    </div>
  );
};
Face.propTypes = {
  side: PropTypes.string.isRequired,
  view: PropTypes.object.isRequired,
  data: PropTypes.object.isRequired,
  field: PropTypes.string,
};

/* The sheet, cut in three along its folds: each third shows its own part of
   the message and has a blank back. The middle third is the one the others
   fold onto. */
const Third = ({ part, row, message, children }) => (
  <div className="ybz-ct__third" data-part={part}>
    <div className="ybz-ct__cut">
      <div className="ybz-ct__whole" style={{ "--row": row }}>
        <Face
          side="a"
          view={{ topic: message.topic, sent: null }}
          data={message}
        />
      </div>
    </div>
    {part !== "mid" && <span className="ybz-ct__back" />}
    {children}
  </div>
);
Third.propTypes = {
  part: PropTypes.string.isRequired,
  row: PropTypes.number.isRequired,
  message: PropTypes.object.isRequired,
  children: PropTypes.node,
};

/* What sending looks like: the message folds in three, goes into an envelope
   in the shape of a paper plane, and the plane flies. The timeline is CSS
   (ybz-ct-* keyframes); this is only the parts. */
const SendScene = ({ message }) => (
  <div className="ybz-ct__send">
    <div className="ybz-ct__plane">
      <span className="ybz-ct__keel" />
      <span className="ybz-ct__wing" data-side="l" />
      <span className="ybz-ct__wing" data-side="r" />
    </div>
    <div className="ybz-ct__packet">
      <Third part="mid" row={1} message={message}>
        <Third part="foot" row={2} message={message} />
        <Third part="top" row={0} message={message} />
      </Third>
    </div>
  </div>
);
SendScene.propTypes = { message: PropTypes.object.isRequired };

const same = (a, b) => a.topic === b.topic && a.sent === b.sent;

const MessageSheet = ({ form, field }) => {
  const stageRef = useRef(null);
  const { topic, sent, data } = form;

  /* The two faces and how many times the sheet has turned. The face showing
     is faces[turns % 2]; a new subject, a send or "another message" is set on
     the other face and the sheet turns to it. */
  const [flip, setFlip] = useState(() => ({
    turns: 0,
    faces: [
      { topic, sent },
      { topic, sent },
    ],
  }));
  useLayoutEffect(() => {
    const view = { topic, sent };
    const flies = Boolean(sent) && !prefersReducedMotion();
    setFlip((before) => {
      const showing = before.turns % 2;
      if (same(before.faces[showing], view)) return before;
      const faces = [...before.faces];
      // Sent: the scene carries the message off, and the receipt arrives on
      // the same face, without a turn.
      if (flies && !before.faces[showing].sent) {
        faces[showing] = view;
        return { turns: before.turns, faces };
      }
      const turns = before.turns + 1;
      faces[turns % 2] = view;
      return { turns, faces };
    });
  }, [topic, sent]);

  /* The send scene: what was sent, for as long as the scene runs. */
  const [sending, setSending] = useState(null);
  useLayoutEffect(() => {
    if (!sent || prefersReducedMotion()) {
      setSending(null);
      return undefined;
    }
    setSending(sent);
    const timer = window.setTimeout(() => setSending(null), SCENE);
    return () => window.clearTimeout(timer);
  }, [sent]);

  /* The Y turns to the field being written, and after the plane as it goes. */
  useEffect(() => {
    const [x, y] = sending ? AWAY : (!sent && LOOK[field]) || [0, 0];
    link.lookX = x;
    link.lookY = y;
    return () => {
      link.lookX = 0;
      link.lookY = 0;
    };
  }, [field, sent, sending]);

  /* The lean: eased towards the pointer, written straight to the stage. */
  useEffect(() => {
    const stage = stageRef.current;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (prefersReducedMotion() || !fine.matches) return undefined;

    let frame = 0;
    let aimX = 0;
    let aimY = 0;
    let x = 0;
    let y = 0;
    const tick = () => {
      frame = 0;
      x += (aimX - x) * 0.08;
      y += (aimY - y) * 0.08;
      stage.style.setProperty("--lean-y", `${(x * LEAN).toFixed(2)}deg`);
      stage.style.setProperty("--lean-x", `${(-y * LEAN).toFixed(2)}deg`);
      if (Math.abs(aimX - x) + Math.abs(aimY - y) > 0.002) {
        frame = requestAnimationFrame(tick);
      }
    };
    const onMove = (event) => {
      aimX = (event.clientX / window.innerWidth - 0.5) * 2;
      aimY = (event.clientY / window.innerHeight - 0.5) * 2;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div
      className="ybz-ct__doc"
      aria-hidden="true"
      data-scene={sending ? "send" : undefined}
    >
      <div className="ybz-ct__stage" ref={stageRef}>
        <div className="ybz-ct__lean">
          <div className="ybz-ct__sheet" style={{ "--turn": flip.turns }}>
            <Face side="a" view={flip.faces[0]} data={data} field={field} />
            <Face side="b" view={flip.faces[1]} data={data} field={field} />
          </div>
          {sending && <SendScene message={sending} />}
        </div>
      </div>
      <p className="ybz-meta ybz-ct__note">
        {sending
          ? "On its way"
          : sent
            ? "The receipt of what was sent"
            : "What is sent, as it is written · the sheet turns over when the subject changes"}
      </p>
    </div>
  );
};

MessageSheet.propTypes = {
  /** What useContactForm returns. */
  form: PropTypes.object.isRequired,
  /** The field in focus: "name", "email", "message" or null. */
  field: PropTypes.string,
};

export default MessageSheet;
