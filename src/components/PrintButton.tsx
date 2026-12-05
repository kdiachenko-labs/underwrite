"use client";
export function PrintButton() {
  return <button className="btn-primary py-1.5" onClick={() => window.print()}>Print / Save as PDF</button>;
}
