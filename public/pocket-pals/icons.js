const paths={
 Smoke:'<path d="M6 10h12v11H6Zm3-3h6M6 6Q1 4 7 2m6 2q4-4 6 1t3 1M6 15h12"/>',
 Frag:'<rect x="5" y="8" width="14" height="14" rx="6"/><path d="M10 8V3h6l5 6M4 15h16M12 9v12"/><circle cx="7" cy="5" r="3"/>',
 Recon:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5"/><path d="M12 12l8-8M7 17h.1"/>',
 Mine:'<path d="M2 17l4-5h12l4 5v3H2zM10 12V8h4v4M5 8 2 5M12 4V2M19 8l3-3"/>',
 wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5"/>',
 play:'<path fill="currentColor" d="M6 4.5C6 3 7.4 2.4 8.6 3l12 7.5q1.7 1.5 0 3L8.6 21Q6 22.5 6 19.5Z"/>',
 friends:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4.5a3.7 3.7 0 0 1 0 7M18 14q4 1 4 6"/>',
 bot:'<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 7V3M11 3h2M1 12v3M23 12v3M9 12v2M15 12v2"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M8.8 9a3.2 3 0 1 1 4.5 2.4c-1 .6-1.3 1-1.3 2M12 17v.1"/>',
 sound:'<path d="M4 9H2v6h4l6 5V4L6 9H4Z" fill="currentColor"/><path d="M16 9q3 3 0 6M19 5q7 7 0 14"/>',
 mute:'<path d="M4 9H2v6h4l6 5V4L6 9H4Z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6"/>',
 shrink:'<path d="M3 8h5V3M16 3v5h5M3 16h5v5M21 16h-5v5"/>',
 full:'<path d="M3 9V4h6M15 4h6v5M3 15v5h6M21 15v5h-6"/>',
 left:'<path d="M14 5l-7 7 7 7"/>',
 swap:'<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
 close:'<path d="M6 6l12 12M18 6L6 18"/>',
 edit:'<path d="M4 15L16 3q1.4-1 2.5.1l2.4 2.4Q22 7 21 8L9 20l-6 1ZM14 5l5 5"/>',
 camera:'<path d="M3 7h4l2-3h6l2 3h4q1 0 1 2v10q0 1-1 1H3q-1 0-1-1V9q0-2 1-2Z"/><circle cx="12" cy="13" r="4"/>',
 pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
 move:'<path d="M3 12h18M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
 aim:'<circle cx="12" cy="12" r="8"/><path d="M2 12h5M17 12h5M12 2v5M12 17v5M12 12h.1"/>',
 Roll:'<path d="M21 12a9 9 0 1 1-3-6.7L20 7M20 2v5h-5M9 8l4 4-4 4M14 10l2 2-2 2"/>',
 Dash:'<path d="M4 5l7 7-7 7M13 5l7 7-7 7" stroke-width="4"/>',
 Heal:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" fill="currentColor"/>',
 Shield:'<path d="M12 2q4 3 8 3v7q0 6-8 10-8-4-8-10V5q4 0 8-3Z" fill="currentColor"/>',
 Burst:'<path d="M14 2L5 14h6l-1 8 9-12h-6Z" fill="currentColor"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5q0-2-3-2H6Q3 3 3 6v7q0 3 2 3"/>',
 star:'<path d="M12 2l3 7 7 .6-5.4 5L18 22l-6-3.7L5.7 22 7 14.6l-5-5L9 9Z" fill="currentColor"/>',
 check:'<path d="M4 12l5.5 5.5 11-11" stroke-width="3.4"/>'
};
export const icon=id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[id]+'</svg>';

export function gunIcon(kit){
 const shapes=[
 'M0 7H8V4H36V6H55V8H65V12H48V14H35L39 23H31L28 14H19L16 23H9L12 14H7L0 17Z',
 'M0 8H20V5H62V8H31V10H58V14H33V16H26L20 13L14 15L1 21Z',
 'M0 8H12V5H21V4H16V1H36V4H29V5H41V8H58V6H67V11H56V10H42V12H29V17H23V12H18L15 20H9L11 12L0 17Z',
 'M0 7H10V4H21V2H36V4H44V7H51V4H63V17H51V14H43V18H27V15H19L16 23H8L11 14H0Z'
 ];
 return '<svg viewBox="0 0 68 24" aria-hidden="true"><path fill="currentColor" d="'+shapes[kit]+'"/></svg>';
}
