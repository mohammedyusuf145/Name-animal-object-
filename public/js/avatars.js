// Flat painted characters. Rendered inside a rounded tile (CSS clips the bottom).
(function () {
  const INK = '#14163A', PAPER = '#FFF8E6';
  const eye = (x, y, r, dx = 0.22, dy = 0.05) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}"/><circle cx="${x + r * dx}" cy="${y + r * dy}" r="${r * 0.46}" fill="${INK}"/>`;
  const smile = (x1, x2, y, d = 10, w = 4) =>
    `<path d="M${x1} ${y} Q${(x1 + x2) / 2} ${y + d} ${x2} ${y}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
  const blush = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="4" fill="#FF8FA3" opacity=".7"/>`;

  const LIST = [
    { id: 'frog', name: 'ضفدع', bg: '#F5C518', svg: `
      <path d="M14 124 C10 76 20 50 60 50 C100 50 110 76 106 124Z" fill="#2F8F3A"/>
      <circle cx="38" cy="50" r="19" fill="#2F8F3A"/><circle cx="82" cy="50" r="19" fill="#2F8F3A"/>
      ${eye(38, 48, 13)}${eye(82, 48, 13)}
      <path d="M36 82 Q60 96 84 80" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="44" y="96" width="32" height="20" rx="3" fill="#1E2D9C" transform="rotate(-8 60 106)"/>
      <path d="M48 101 h24 M48 106 h24 M48 111 h24" stroke="${PAPER}" stroke-width="2" transform="rotate(-8 60 106)"/>` },
    { id: 'cat', name: 'قطوة', bg: '#1E2D9C', svg: `
      <path d="M22 54 L26 14 L54 36Z M98 54 L94 14 L66 36Z" fill="#FF6B1F"/>
      <path d="M28 46 L30 24 L46 38Z M92 46 L90 24 L74 38Z" fill="#FFB38A"/>
      <path d="M16 124 C14 60 30 34 60 34 C90 34 106 60 104 124Z" fill="#FF6B1F"/>
      ${eye(45, 66, 10)}${eye(75, 66, 10)}
      <path d="M55 80 L65 80 L60 86Z" fill="#FF8FA3"/>
      ${smile(52, 60, 88, 6, 3)}${smile(60, 68, 88, 6, 3)}
      <path d="M20 78 L40 82 M20 88 L40 86 M100 78 L80 82 M100 88 L80 86" stroke="${PAPER}" stroke-width="2" stroke-linecap="round"/>` },
    { id: 'bear', name: 'دبدوب', bg: '#F7D6E0', svg: `
      <circle cx="30" cy="38" r="15" fill="#8B5A2B"/><circle cx="90" cy="38" r="15" fill="#8B5A2B"/>
      <circle cx="30" cy="38" r="7" fill="#D9A06B"/><circle cx="90" cy="38" r="7" fill="#D9A06B"/>
      <path d="M14 124 C12 62 28 32 60 32 C92 32 108 62 106 124Z" fill="#8B5A2B"/>
      ${eye(44, 62, 8)}${eye(76, 62, 8)}
      <ellipse cx="60" cy="84" rx="20" ry="15" fill="#E8C49A"/>
      <ellipse cx="60" cy="78" rx="7" ry="5" fill="${INK}"/>
      ${smile(52, 68, 88, 6, 3)}${blush(32, 76)}${blush(88, 76)}` },
    { id: 'owl', name: 'بومة', bg: '#F5C518', svg: `
      <path d="M24 40 L30 16 L46 34Z M96 40 L90 16 L74 34Z" fill="#6C4BC1"/>
      <path d="M16 124 C12 60 26 28 60 28 C94 28 108 60 104 124Z" fill="#6C4BC1"/>
      <ellipse cx="60" cy="104" rx="28" ry="26" fill="#B9A3F0"/>
      <path d="M48 98 q4 5 8 0 M58 104 q4 5 8 0 M68 98 q4 5 8 0" stroke="#6C4BC1" stroke-width="2.5" fill="none"/>
      <circle cx="42" cy="58" r="17" fill="${PAPER}"/><circle cx="78" cy="58" r="17" fill="${PAPER}"/>
      <circle cx="44" cy="59" r="8" fill="${INK}"/><circle cx="80" cy="59" r="8" fill="${INK}"/>
      <path d="M53 70 L67 70 L60 82Z" fill="#FF6B1F"/>` },
    { id: 'ghost', name: 'شبوح', bg: '#FF6B1F', svg: `
      <path d="M22 124 V66 C22 40 38 26 60 26 C82 26 98 40 98 66 V124Z" fill="${PAPER}"/>
      <ellipse cx="46" cy="64" rx="7" ry="10" fill="${INK}"/><ellipse cx="74" cy="64" rx="7" ry="10" fill="${INK}"/>
      <circle cx="48" cy="60" r="2.5" fill="${PAPER}"/><circle cx="76" cy="60" r="2.5" fill="${PAPER}"/>
      <ellipse cx="60" cy="88" rx="7" ry="9" fill="${INK}"/>${blush(36, 80)}${blush(84, 80)}` },
    { id: 'alien', name: 'فضائي', bg: '#6C4BC1', svg: `
      <path d="M44 36 L34 10 M76 36 L86 10" stroke="#9BD13B" stroke-width="5" stroke-linecap="round"/>
      <circle cx="34" cy="10" r="7" fill="#F5C518"/><circle cx="86" cy="10" r="7" fill="#F5C518"/>
      <path d="M12 124 C8 66 24 30 60 30 C96 30 112 66 108 124Z" fill="#9BD13B"/>
      <ellipse cx="42" cy="64" rx="13" ry="16" fill="${INK}" transform="rotate(-18 42 64)"/>
      <ellipse cx="78" cy="64" rx="13" ry="16" fill="${INK}" transform="rotate(18 78 64)"/>
      <circle cx="46" cy="58" r="4" fill="${PAPER}"/><circle cx="82" cy="58" r="4" fill="${PAPER}"/>
      ${smile(50, 70, 92, 8, 4)}` },
    { id: 'robot', name: 'روبو', bg: '#F5C518', svg: `
      <path d="M60 30 V14" stroke="${INK}" stroke-width="4"/><circle cx="60" cy="12" r="7" fill="#FF6B1F"/>
      <rect x="10" y="56" width="12" height="26" rx="5" fill="#2E44B8"/><rect x="98" y="56" width="12" height="26" rx="5" fill="#2E44B8"/>
      <rect x="18" y="30" width="84" height="100" rx="20" fill="#4C6FD6"/>
      <rect x="28" y="46" width="64" height="36" rx="12" fill="${INK}"/>
      <rect x="38" y="56" width="14" height="14" rx="4" fill="#F5C518"/><rect x="68" y="56" width="14" height="14" rx="4" fill="#F5C518"/>
      <path d="M40 98 h40" stroke="${PAPER}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 9"/>` },
    { id: 'fox', name: 'ثعلوب', bg: '#2F8F3A', svg: `
      <path d="M18 60 L22 14 L52 42Z M102 60 L98 14 L68 42Z" fill="#E8551E"/>
      <path d="M26 48 L28 28 L42 42Z M94 48 L92 28 L78 42Z" fill="${INK}"/>
      <path d="M14 124 C12 70 26 38 60 38 C94 38 108 70 106 124Z" fill="#E8551E"/>
      <path d="M14 82 C30 76 46 84 60 106 C74 84 90 76 106 82 V124 H14Z" fill="${PAPER}"/>
      ${eye(44, 66, 8)}${eye(76, 66, 8)}
      <ellipse cx="60" cy="98" rx="7" ry="5" fill="${INK}"/>` },
    { id: 'penguin', name: 'بطريق', bg: '#7FC8F8', svg: `
      <path d="M16 124 C12 64 28 30 60 30 C92 30 108 64 104 124Z" fill="#1E2D9C"/>
      <path d="M60 52 C44 36 22 50 30 78 C34 96 48 110 60 124 C72 110 86 96 90 78 C98 50 76 36 60 52Z" fill="${PAPER}"/>
      ${eye(46, 64, 8)}${eye(74, 64, 8)}
      <path d="M50 78 L70 78 L60 90Z" fill="#FF6B1F"/>${blush(38, 82)}${blush(82, 82)}` },
    { id: 'monster', name: 'وحشون', bg: '#1E2D9C', svg: `
      <path d="M30 42 L22 12 L44 34Z M90 42 L98 12 L76 34Z" fill="${PAPER}"/>
      <path d="M12 124 C10 62 26 30 60 30 C94 30 110 62 108 124Z" fill="#F06BA8"/>
      <circle cx="60" cy="62" r="20" fill="${PAPER}"/><circle cx="64" cy="64" r="9" fill="${INK}"/>
      <path d="M36 94 Q60 112 84 94Z" fill="${INK}"/>
      <path d="M46 97 l4 7 l4 -5 M66 97 l4 6 l4 -7" fill="${PAPER}"/>
      <circle cx="30" cy="100" r="4" fill="#C94A87"/><circle cx="92" cy="86" r="5" fill="#C94A87"/>` },
    { id: 'chick', name: 'صوصو', bg: '#F06BA8', svg: `
      <path d="M54 30 C50 18 58 12 60 22 C62 12 72 16 66 30Z" fill="#FFD84D"/>
      <path d="M14 124 C10 66 26 30 60 30 C94 30 110 66 106 124Z" fill="#FFD84D"/>
      ${eye(44, 62, 9)}${eye(76, 62, 9)}
      <path d="M50 76 L70 76 L60 86Z" fill="#FF6B1F"/><path d="M52 86 L68 86 L60 92Z" fill="#E8551E"/>
      ${blush(32, 80)}${blush(88, 80)}` },
    { id: 'cactus', name: 'صبّار', bg: '#FF6B1F', svg: `
      <path d="M18 70 C18 54 32 54 32 70 V90 H38" fill="none" stroke="#2F8F3A" stroke-width="14" stroke-linecap="round"/>
      <path d="M102 62 C102 46 88 46 88 62 V80 H82" fill="none" stroke="#2F8F3A" stroke-width="14" stroke-linecap="round"/>
      <path d="M30 124 V54 C30 32 44 22 60 22 C76 22 90 32 90 54 V124Z" fill="#3FA34D"/>
      <path d="M46 30 V120 M74 30 V120" stroke="#2F8F3A" stroke-width="3"/>
      <circle cx="60" cy="20" r="8" fill="#F06BA8"/>
      ${eye(48, 58, 8)}${eye(72, 58, 8)}${smile(50, 70, 76, 8, 4)}` },
  ];

  const MAP = Object.fromEntries(LIST.map(a => [a.id, a]));
  function avatarSVG(id) {
    const a = MAP[id] || LIST[0];
    return `<svg viewBox="0 0 120 120" aria-hidden="true">${a.svg}</svg>`;
  }
  function avatarTile(id, cls = '') {
    const a = MAP[id] || LIST[0];
    return `<div class="av ${cls}" style="--av-bg:${a.bg}">${avatarSVG(id)}</div>`;
  }
  window.Avatars = { LIST, MAP, avatarSVG, avatarTile };
})();
