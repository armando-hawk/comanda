const paths = {
  chef: '<path d="M8 20h8M12 16v4M6 16h12a2 2 0 0 0 2-2v-1a3 3 0 0 0-3-3 5 5 0 0 0-10 0 3 3 0 0 0-3 3v1a2 2 0 0 0 2 2Z"/><path d="M8 7a3 3 0 0 1 4-2.83A3 3 0 0 1 16 7"/>',
  dashboard: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/>',
  clipboard: '<rect width="16" height="18" x="4" y="3" rx="2"/><path d="M9 3V2h6v1M8 9h8M8 13h6"/>',
  cooking: '<path d="M6 8h12v10H6zM9 8V5a3 3 0 0 1 6 0v3M3 11h3M18 11h3M12 2v2"/>',
  utensils: '<path d="M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 3v18M17 3c3 2 3 6 0 8"/>',
  package: '<path d="m16.5 9.4 3-1.7M3 7.7l9 5.1 9-5.1M12 22V12.8M20 12.5v5.1a2 2 0 0 1-1 1.7l-6 3.4a2 2 0 0 1-2 0l-6-3.4a2 2 0 0 1-1-1.7V12.5a2 2 0 0 1 1-1.7l6-3.4a2 2 0 0 1 2 0l6 3.4a2 2 0 0 1 1 1.7Z"/>',
  basket: '<path d="M3 10h18l-2 10H5L3 10ZM8 10l4-7 4 7M7 14h10M9 18h6"/>',
  settings: '<path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="m19.4 15 .1.1a2 2 0 0 1-2.8 2.8l-.1-.1a2 2 0 0 0-3.4 1.4v.2a2 2 0 0 1-4 0v-.2A2 2 0 0 0 5.8 18l-.1.1a2 2 0 0 1-2.8-2.8L3 15a2 2 0 0 0-1.4-3.4h-.2a2 2 0 0 1 0-4h.2A2 2 0 0 0 3 4.2l-.1-.1a2 2 0 0 1 2.8-2.8l.1.1A2 2 0 0 0 9.2 0h.2a2 2 0 0 1 4 0v.2A2 2 0 0 0 16.8 1l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1A2 2 0 0 0 21 7.2v.2a2 2 0 0 1 0 4h-.2A2 2 0 0 0 19.4 15Z" transform="translate(1 1) scale(.9)"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  edit: '<path d="m4 16-.8 4.8L8 20l11.2-11.2-4-4L4 16Z"/><path d="m13.8 6.2 4 4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3M21 3v18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  rotate: '<path d="M4 12a8 8 0 0 1 13.7-5.7L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.7 5.7L4 16m0 4v-4h4"/>',
}

export const iconPaths = paths

export function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = paths[name] || paths.arrow
  return svg
}
