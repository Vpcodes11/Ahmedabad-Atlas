'use client';
export default function PrintButton() { return <button onClick={() => window.print()} className="no-print rounded border px-3 py-1 text-xs">Print / save PDF</button>; }
