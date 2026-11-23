export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    intake: 'M8 3h8v4H8z M8 5H5v16h14V5h-3 M8 12h8 M8 16h5',
    policy: 'M4 4h7v16H4z M14 4h6v16h-6 M7 8h1 M7 12h1 M17 8h1',
    shield: 'M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
    evidence: 'M3 6h7l2 3h9v11H3z M3 6V4h7l2 2h9v3',
    evaluations: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
    release: 'M9 3h6 M10 3v6l-6 11h16L14 9V3 M8 14h8',
    monitoring: 'M2 12h5l3-8 4 16 3-8h5',
    economics: 'M12 3v18 M17 6H9a3 3 0 000 6h6a3 3 0 010 6H6',
    audit: 'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h4',
    desk: 'M4 4h16v12H4z M8 21h8 M12 16v5 M8 8h8 M8 12h4',
    check: 'M5 12l4 4L19 6',
    clock: 'M12 8v5l3 2 M21 12a9 9 0 11-18 0 9 9 0 0118 0',
    search: 'M16 16l5 5 M18 10a8 8 0 11-16 0 8 8 0 0116 0',
    close: 'M6 6l12 12 M6 18L18 6',
    menu: 'M4 6h16 M4 12h16 M4 18h16',
    alert: 'M12 8v5 M12 17h.01 M12 3L2 21h20z',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] ?? paths.overview} /></svg>
}
