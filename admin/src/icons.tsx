// Line icons (no emoji as icons). One small set, drawn on a 24-unit grid, coloured by the text around them.
const P: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5',
  users: 'M16 19.5v-1.2a3.8 3.8 0 0 0-3.8-3.8H7.3a3.8 3.8 0 0 0-3.8 3.8v1.2M9.8 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM20.5 19.5v-1.2a3.8 3.8 0 0 0-2.8-3.6M15.2 4.2a3.5 3.5 0 0 1 0 6.7',
  flag: 'M5 21V4M5 4.5c5-2.5 8 2.5 14 0v9c-6 2.5-9-2.5-14 0',
  wallet: 'M3.5 7.5A2.5 2.5 0 0 1 6 5h11.5v3M3.5 7.5V17A2.5 2.5 0 0 0 6 19.5h14.5V8H6a2.5 2.5 0 0 1-2.5-.5ZM16.5 13.800h.01',
  gift: 'M4 11.5h16v8.5H4zM3 7.5h18v4H3zM12 7.5v12.5M12 7.5S10.5 3 8 3.5 6.5 7.5 12 7.5ZM12 7.5s1.5-4.5 4-4 1.5 4-4 4Z',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.5 3.800 5.5 3.800 9S14.5 18.5 12 21c-2.5-2.5-3.800-5.5-3.800-9S9.5 5.5 12 3Z',
  sliders: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4',
  shield: 'M12 21s7.5-3.5 7.5-9.5V5.5L12 3 4.5 5.5v6C4.5 17.5 12 21 12 21ZM9 12l2.200 2.200L15.200 10',
  list: 'M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01',
  lock: 'M6.5 11h11A1.5 1.5 0 0 1 19 12.5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-6.5A1.5 1.5 0 0 1 6.5 11ZM8 11V8a4 4 0 0 1 8 0v3',
  menu: 'M4 6.5h16M4 12h16M4 17.5h16',
  side: 'M4.5 4.5h15v15h-15zM9.5 4.5v15',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M4.600 4.600 6 6M18 18l1.400 1.400M2.5 12h2M19.5 12h2M4.600 19.400 6 18M18 6l1.400-1.400',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  screen: 'M4 5h16v11H4zM9 20h6M12 16v4',
  out: 'M9.5 20H6a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 6 4h3.5M15.5 16.5 20 12l-4.5-4.5M20 12H9.5',
  x: 'M6 6l12 12M18 6 6 18',
  cap: 'M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5ZM6.5 11.5v4.5c1.5 1.5 3.5 2 5.5 2s4-.5 5.5-2v-4.5',
  star: 'M12 3.5l2.600 5.300 5.900.9-4.300 4.100 1 5.800L12 16.900 6.800 19.600l1-5.800L3.5 9.700l5.900-.9L12 3.5Z',
  check: 'M4.5 12.5l5 5 10-11',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2',
  mail: 'M3.5 6h17v12h-17zM3.5 7l8.5 6.5L20.5 7',
  edit: 'M4 20h4L19.5 8.5l-4-4L4 16v4ZM13.5 6.5l4 4',
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] ?? P.list} /></svg>;
}
