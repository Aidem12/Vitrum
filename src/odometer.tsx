import { useLayoutEffect, useRef, useState } from "react";

// The clock as an odometer: each digit is a column of numbers that rolls up to the next one. A digit
// always rolls forward (9 to 0 keeps going up through a second set of digits, then quietly jumps back
// to the first set), so every change reads as time moving on. Other characters (":", "AM") stay put.

const DIGITS = Array.from({ length: 20 }, (_, index) => String(index % 10));

// A little longer than the roll itself (.75s, see styles.ts).
const ROLL_MS = 800;

function Digit({ value }: { value: number }) {
  const [place, setPlace] = useState(value);
  const [moving, setMoving] = useState(false);
  const last = useRef(value);
  useLayoutEffect(() => {
    if (value === last.current) return;
    // Forward only: a smaller digit is reached through the second set.
    setMoving(true);
    setPlace(value > last.current ? value : value + 10);
    last.current = value;
  }, [value]);
  const settle = () => {
    setMoving(false);
    setPlace(last.current);
  };
  return (
    <span className="amv-odo-digit">
      <span
        className={moving ? "amv-odo-strip amv-odo-moving" : "amv-odo-strip"}
        style={{ transform: `translateY(${-place * 5}%)` }}
        onTransitionEnd={settle}
      >
        {DIGITS.map((digit, index) => <span key={index}>{digit}</span>)}
      </span>
    </span>
  );
}

/**
 * A word that rolls like the digits: when it changes (Thu to Fri) the old word rises out and the new one
 * comes up from below, and the space it takes eases to the new word's width.
 */
function Word({ text }: { text: string }) {
  const [shown, setShown] = useState([text]);
  const box = useRef<HTMLSpanElement>(null);
  const sizer = useRef<HTMLSpanElement>(null);
  const last = useRef(text);
  const settle = () => {
    if (box.current) box.current.style.width = "";
    setShown([last.current]);
  };
  useLayoutEffect(() => {
    if (text === last.current) return;
    const element = box.current;
    // Widths come from the layout (offsetWidth), not from the screen: the bar's items come in scaled down, and a
    // width measured then stayed too narrow for the word ("mié" lost half its last letter).
    const from = element?.offsetWidth ?? 0;
    last.current = text;
    setShown(current => [current[current.length - 1], text]);
    if (!element || !from || !sizer.current) return;
    element.style.width = `${from}px`;
    void element.offsetWidth;
    element.style.width = `${sizer.current.offsetWidth + 1}px`;
    // At rest the word has no width of its own, so it always fits its text, whatever the font or language.
    const timer = setTimeout(settle, ROLL_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const rolling = shown.length > 1;
  return (
    <span className={rolling ? "amv-odo-word amv-odo-rolling" : "amv-odo-word"} ref={box}>
      <span ref={sizer} className="amv-odo-sizer" aria-hidden="true">{text}</span>
      <span className={rolling ? "amv-odo-strip amv-odo-moving" : "amv-odo-strip"} style={{ transform: rolling ? "translateY(-50%)" : "none" }}>
        {shown.map((word, index) => <span key={shown.length - index}>{word}</span>)}
      </span>
    </span>
  );
}

/** `text` with every digit an odometer wheel and every word a rolling word (the date: "Thu 17"). */
export function RollingText({ text }: { text: string }) {
  const parts = text.match(/\d|\s+|[^\d\s]+/g) ?? [];
  return (
    <span className="amv-odo" aria-label={text}>
      {parts.map((part, index) => {
        const key = parts.length - index;
        if (/^\d$/.test(part)) return <Digit key={`d${key}`} value={Number(part)} />;
        if (/^\s+$/.test(part)) return <span key={`s${key}`} className="amv-odo-char">{part}</span>;
        return <Word key={`w${key}`} text={part} />;
      })}
    </span>
  );
}

/** `text` with its digits drawn as odometer wheels. Positions count from the right, so 9:59 to 10:00 keeps
 * the minutes' wheels in place and only adds one for the new hour digit. */
export function Odometer({ text }: { text: string }) {
  const characters = [...text];
  return (
    <span className="amv-odo" aria-label={text}>
      {characters.map((character, index) => {
        const key = characters.length - index;
        return /\d/.test(character)
          ? <Digit key={`d${key}`} value={Number(character)} />
          : <span key={`c${key}`} className="amv-odo-char">{character}</span>;
      })}
    </span>
  );
}
