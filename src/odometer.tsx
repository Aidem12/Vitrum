import { useLayoutEffect, useRef, useState } from "react";

// The clock as an odometer: each digit is a column of numbers that rolls up to the next one. A digit
// always rolls forward (9 to 0 keeps going up through a second set of digits), so every change
// reads as time moving on. Other characters (":", "AM") stay put.

const DIGITS = Array.from({ length: 20 }, (_, index) => String(index % 10));

// A little longer than the roll itself (.75s, see styles.ts).
const ROLL_MS = 800;

/**
 * At rest a digit is only its own number, with no column and no shift: a shift rarely lands on a whole pixel of the
 * screen, and each digit was rounded to another height (the 3 of 32 sat a pixel lower than the 2). The column is
 * there only while it rolls.
 */
function Digit({ value }: { value: number }) {
  // Where the column stands and where it goes, while it rolls.
  const [roll, setRoll] = useState<{ from: number; to: number; going: boolean } | null>(null);
  const last = useRef(value);
  const strip = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const from = last.current;
    if (value === from) return;
    last.current = value;
    // Forward only: a smaller digit is reached through the second set.
    setRoll({ from, to: value > from ? value : value + 10, going: false });
    const timer = setTimeout(() => setRoll(null), ROLL_MS);
    return () => clearTimeout(timer);
  }, [value]);
  useLayoutEffect(() => {
    if (!roll || roll.going) return;
    // The column is laid out where it stands before it is told where to go, so it rolls there.
    void strip.current?.offsetHeight;
    setRoll({ ...roll, going: true });
  }, [roll]);
  if (!roll) return <span className="amv-odo-digit">{value}</span>;
  return (
    <span className="amv-odo-digit">
      <span className={roll.going ? "amv-odo-strip amv-odo-moving" : "amv-odo-strip"} ref={strip}
        style={{ transform: `translateY(${-(roll.going ? roll.to : roll.from) * 5}%)` }}>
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
