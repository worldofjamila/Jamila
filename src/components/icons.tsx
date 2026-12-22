/* Icônes et logo du grimoire (sprite SVG). Utilisation : <svg><use href="#i-enc" /></svg> */
const SYMBOLS = `<symbol id="logo" viewBox="0 0 60 142"><g transform="translate(0.5 2) scale(0.2135)" fill="none" stroke="currentColor"><g stroke-width="24" stroke-linecap="round"><path d="M141 30V290M141 128 80 68M141 128 202 68M141 343V630M141 527 78 600M141 527 204 600"/></g><g stroke-width="24" stroke-linecap="butt"><path d="M49 135H244M42 527H240"/></g><g stroke-width="14" stroke-linecap="butt"><path d="M113 318 172 293M113 352 172 327"/></g><circle cx="141" cy="525" r="74" stroke-width="13"/></g></symbol>
<symbol id="i-enc" viewBox="0 0 24 24"><path d="M2 5.5c3-1.3 6.5-1.3 10 .8 3.5-2.1 7-2.1 10-.8V19c-3-1.2-6.5-1.2-10 .8-3.5-2-7-2-10-.8z"/><path d="M12 6.3v13.5"/><path d="M5 9.5c1.6-.4 3.2-.3 4.6.3M5 13c1.6-.4 3.2-.3 4.6.3M14.4 9.8c1.4-.6 3-.7 4.6-.3"/></symbol>
<symbol id="i-ecr" viewBox="0 0 24 24"><path d="M20 3c-6 1-11 6-13 13l-1.5 5"/><path d="M20 3c.5 5-3 10-9 12H7"/><path d="M15 7.5c-1.5.3-3 .8-4.5 1.8"/></symbol>
<symbol id="i-per" viewBox="0 0 24 24"><path d="M12 2.5 5 5.5v6c0 4.5 3 8 7 10 4-2 7-5.5 7-10v-6z"/><circle cx="12" cy="10" r="2.6"/><path d="M8 16.5c.8-2 2.3-3 4-3s3.2 1 4 3"/></symbol>
<symbol id="i-apr" viewBox="0 0 24 24"><path d="M6 3h10a2 2 0 0 1 2 2v14a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2z"/><path d="M6 3a2 2 0 0 0-2 2v2h2"/><circle cx="12" cy="8.5" r=".6" fill="currentColor"/><path d="M12 11.5v5"/></symbol>
<symbol id="i-cpt" viewBox="0 0 24 24"><circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M17 6l2.5 2.5M14.5 8.5 16.5 10.5"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></symbol>
<symbol id="i-edit" viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></symbol>
<symbol id="i-dice" viewBox="0 0 24 24"><path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10"/><circle cx="12" cy="7" r=".9" fill="currentColor"/><circle cx="7.5" cy="13" r=".9" fill="currentColor"/><circle cx="16.5" cy="13" r=".9" fill="currentColor"/></symbol>
<symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s-6-5.7-6-11a6 6 0 0 1 12 0c0 5.3-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></symbol>
<symbol id="i-obj" viewBox="0 0 24 24"><path d="M7 4h10l4 5.5L12 21 3 9.5z"/><path d="M3 9.5h18M7 4l5 17M17 4l-5 17"/></symbol>
<symbol id="i-time" viewBox="0 0 24 24"><path d="M3 12h18"/><circle cx="7" cy="12" r="2"/><circle cx="14" cy="12" r="2"/><path d="M7 6v4M14 14v4M19 8v8"/></symbol>
<symbol id="i-car" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-map" viewBox="0 0 24 24"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></symbol>
<symbol id="i-doc" viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></symbol>
<symbol id="i-tree" viewBox="0 0 24 24"><rect x="3" y="3" width="6" height="5" rx="1"/><rect x="15" y="10" width="6" height="5" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M6 8v11h9M6 12.5h9"/></symbol>
<symbol id="i-dot" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></symbol>
<symbol id="i-img" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></symbol>
<symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2"/></symbol>
<symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></symbol>
<symbol id="i-law" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15 9.5a3.5 3.5 0 1 0 0 5"/></symbol>
<symbol id="i-ai" viewBox="0 0 24 24"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 14l1.2-4h1.6l1.2 4M10.5 12.5h3"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></symbol>
<symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
<symbol id="i-expand" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></symbol>
`;

export function SvgSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: SYMBOLS }} />
    </svg>
  );
}

export function Icon({ id, className = "ic", style }: { id: string; className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} aria-hidden="true">
      <use href={`#${id}`} />
    </svg>
  );
}

export function Logo({ style }: { style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 60 142" style={style} aria-hidden="true">
      <use href="#logo" />
    </svg>
  );
}
