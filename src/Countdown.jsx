import React, { useEffect, useState } from "react";
import { deadline, nextDeadline, startDue } from "./tournament.js";

export function useAutoStart(db, set) {
  useEffect(() => {
    if (!db) return;
    const when = db.list.reduce(
      (time, t) => Math.min(time, nextDeadline(t)),
      Infinity,
    );
    if (!Number.isFinite(when)) return;
    let timer;
    function check() {
      clearTimeout(timer);
      const now = Date.now();
      if (now < when) {
        timer = setTimeout(check, when - now);
        return;
      }
      set((prev) => ({
        ...prev,
        list: prev.list.map((t) => startDue(t, now)),
      }));
    }
    check();
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [db, set]);
}
export function Countdown({ t, g }) {
  const until = deadline(t, g);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!Number.isFinite(until)) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [until]);
  if (!Number.isFinite(until)) return null;
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  return (
    <span className="countdown">
      Start in {Math.floor(seconds / 60)}:
      {String(seconds % 60).padStart(2, "0")}
    </span>
  );
}
