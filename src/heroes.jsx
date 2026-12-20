// De sju karakterene, tegnet i kampstilling mot høyre. Har spilleren lagt inn et bilde, får figuren det ansiktet.
const O = '#0a0810'
// Lem: tykk strek med mørk kant. d = hele lemmen, e = ytterste del (støvel eller hanske)
const Limb = ({ d, e, c, b, w = 15 }) => <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={O} strokeWidth={w + 6} /><path d={e} stroke={O} strokeWidth={w + 9} /><path d={d} stroke={c} strokeWidth={w} /><path d={e} stroke={b} strokeWidth={w + 3} /></g>
const S = { stroke: O, strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' }
const L = {
  ki: { suit: '#5b2e9e', dark: '#3d1c73', trim: '#c79bff', skin: '#e8bd9b', cape: '#2c1456' },
  plan: { suit: '#2360ad', dark: '#17406f', trim: '#9fd0ff', skin: '#e2b08a' },
  ign: { suit: '#b3260f', dark: '#7d1608', trim: '#ffb02e', skin: '#f0c19c' },
  chaos: { suit: '#1d6b3a', dark: '#114524', trim: '#ffd24a', skin: '#d9a27c', cape: '#4a1560' },
  wild: { suit: '#c22a78', dark: '#1d1a2b', trim: '#ffe3f1', skin: '#f3c8a8' },
  esc: { suit: '#5d6b7d', dark: '#39434f', trim: '#e7eef7', skin: '#c98f68', cape: '#9b2335' },
  rev: { suit: '#8a6212', dark: '#553a08', trim: '#ffe08a', skin: '#8a5a3c' },
}
const BACK = {
  rev: <g className="wings" {...S}><path fill="#ffc933" d="M66 78C40 70 18 46 10 14 30 24 44 26 52 36 58 46 64 60 70 70Z" /><path fill="#ff8a1f" d="M62 86C38 88 14 76 2 54 22 58 34 54 46 60 56 66 62 74 68 80Z" /></g>,
  esc: <path className="cape" {...S} fill="#9b2335" d="M76 64C54 62 34 70 8 58 16 74 8 82 2 92 30 92 52 88 78 76Z" />,
}
const CHEST = {
  ki: <g {...S}><circle cx="86" cy="86" r="8" fill="#c79bff" /><path fill="none" stroke="#c79bff" strokeWidth="2.5" d="M86 94V112M78 86H68M94 86H98" /></g>,
  plan: <path {...S} fill="#9fd0ff" d="M86 74 98 80V94L86 101 74 94V80ZM86 88 98 80M86 88V101M86 88 74 80" />,
  ign: <path {...S} fill="#ffb02e" d="M87 72C92 82 99 86 97 96 95 104 77 104 76 95 76 88 82 86 82 79 86 82 88 78 87 72Z" />,
  chaos: <path {...S} fill="#ffd24a" d="M72 80 79 88 86 76 93 88 100 80 97 98H75Z" />,
  wild: <g {...S}><path fill="#1d1a2b" stroke="none" d="M86 66H101L98 118H86Z" /><path fill="#ffe3f1" d="M86 74 94 87 86 100 78 87Z" /></g>,
  esc: <path {...S} fill="none" stroke="#e7eef7" strokeWidth="5" d="M68 74 100 110M100 78 72 106" />,
  rev: <path {...S} fill="#ffe08a" d="M86 100V88C78 88 70 84 68 74 76 80 82 78 86 82 90 78 96 80 104 74 102 84 94 88 86 88" />,
}
// Hodeplagg. Ansiktet ligger i (86,44) med radius 19
const EYES = <g fill={O}><ellipse cx="90" cy="43" rx="2.6" ry="3.6" /><ellipse cx="100" cy="43" rx="2.4" ry="3.6" /></g>
const MOUTH = <path d="M90 54Q95 57 100 53" fill="none" stroke={O} strokeWidth="2.6" strokeLinecap="round" />
const HEAD = {
  ki: p => <><path {...S} fill="#5b2e9e" d="M64 46C62 20 80 14 92 17 108 20 112 34 108 40H78L76 58C68 58 64 54 64 46Z" /><path {...S} fill="#c79bff" d="M78 36H110V48H78Z" />{!p && <><circle cx="97" cy="42" r="4.5" fill="#fff" /><circle cx="97" cy="42" r="2" fill={O} /></>}<path {...S} fill="none" stroke="#c79bff" d="M76 22 70 10" /><circle {...S} cx="69" cy="9" r="4" fill="#c79bff" /></>,
  plan: p => <><path {...S} fill="#2360ad" d="M65 46C62 22 78 15 90 16 106 18 112 32 110 41L96 37 80 41 78 60C68 58 65 54 65 46Z" /><path {...S} fill="#9fd0ff" d="M84 14 92 4 98 20 90 28Z" />{!p && <path fill="#fff" stroke={O} strokeWidth="2" d="M85 41 95 43 86 48ZM98 43 107 41 105 47Z" />}</>,
  ign: () => <path className="flame" {...S} fill="#ff7a1a" d="M65 48C54 34 62 22 60 8 72 14 72 18 78 20 78 8 88 4 92 -6 98 4 96 12 100 18 106 14 108 10 108 6 116 20 114 32 107 38 100 28 88 32 80 30 78 40 72 42 72 54Z" />,
  chaos: () => <><path {...S} fill="#241a12" d="M66 50C62 30 74 24 88 25 102 25 108 32 107 38L80 36 76 54Z" /><path {...S} fill="#ffd24a" d="M64 30 58 4 74 16 84 -2 94 14 110 0 108 28C94 22 78 23 64 30Z" /><path {...S} fill="#35e06f" d="M70 28C70 38 76 38 76 27M88 24C88 36 95 36 95 24" /></>,
  wild: p => <><path {...S} fill="#ff4fa8" d="M64 50C58 28 74 22 88 24 100 24 108 30 108 36 96 32 84 36 80 36L74 56Z" /><path {...S} fill="#1d1a2b" d="M60 26C76 18 100 16 116 22L114 28C96 23 78 25 62 33ZM70 22 74 0 100 -3 106 17Z" /><path fill="#ff4fa8" d="M71 18 72 11 104 8 105 15Z" />{!p && <path {...S} fill="#1d1a2b" d="M80 38 110 37 106 48 96 46 86 50Z" />}{!p && <g fill="#fff"><circle cx="90" cy="43" r="2.6" /><circle cx="101" cy="42" r="2.6" /></g>}</>,
  esc: p => <><path {...S} fill="#39434f" d="M62 52C56 24 74 14 90 16 106 18 112 30 110 38L80 38 78 64C68 64 63 60 62 52Z" />{!p && <path {...S} fill="#39434f" d="M78 50H108C107 60 98 66 88 64 82 63 78 58 78 50Z" />}<path {...S} fill="#e7eef7" d="M80 26H110V37H80Z" /><path d="M86 29 94 34M96 28 104 34" stroke="#8ea2b8" strokeWidth="3" /></>,
  rev: p => <><path {...S} fill="#c7931d" d="M64 50C60 24 76 16 90 17 106 18 112 30 110 42L102 36 92 42 80 38 78 60C69 59 65 56 64 50Z" /><path {...S} fill="#ffe08a" d="M74 20C64 12 60 4 62 -6 72 0 80 4 84 -8 90 0 92 8 90 17Z" />{!p && null}</>,
}
// Det de holder i fremste hånd, rundt (132,78)
const PROP = {
  ki: <g className="pulse"><circle cx="136" cy="72" r="13" fill="#b36bff" opacity=".45" /><circle {...S} cx="136" cy="72" r="8" fill="#ecdcff" /></g>,
  plan: <path {...S} fill="#3d9bff" fillOpacity=".75" d="M136 50 152 60V88L136 98 120 88V60ZM136 62 144 67V80L136 86 128 80V67Z" />,
  ign: <path className="flame" {...S} fill="#ffb02e" d="M122 78C116 62 126 56 126 44 136 52 136 58 139 60 142 54 142 50 141 46 152 58 150 74 144 80Z" />,
  chaos: <g {...S}><path fill="#e9f6ff" fillOpacity=".5" d="M124 46H148L144 76H128Z" /><path fill="#35e06f" d="M126 58H146L144 74H128Z" /><circle cx="136" cy="48" r="4" fill="#35e06f" /></g>,
  wild: <g {...S}><path fill="#fff" d="M116 50 130 44 138 72 126 78Z" /><path fill="#ffe3f1" d="M128 42H143V72H130Z" /><path fill="#fff" d="M142 44 155 51 143 77 132 72Z" /><path fill="#ff4fa8" strokeWidth="1.5" d="M136 50 141 57 136 64 131 57Z" /></g>,
  esc: <g {...S}><path fill="#e7eef7" d="M136 54 142 70 158 76 142 82 136 98 130 82 114 76 130 70Z" /><circle cx="136" cy="76" r="5" fill="#39434f" /></g>,
  rev: <g {...S}><path fill="#fff3c4" d="M130 74 140 8 150 14 142 76Z" /><path fill="#c7931d" d="M120 72 152 78 150 86 118 80Z" /></g>,
}
export function Hero({ h, bust }) {
  const c = L[h.id], clip = `ansikt-${h.id}`
  return <svg className={'fig' + (bust ? ' emblem bust' : '')} viewBox={bust ? '46 -10 82 82' : '-4 -14 170 214'} aria-hidden="true">
    <g className="fig-all">
      {BACK[h.id]}{c.cape && h.id !== 'esc' && <path className="cape" {...S} fill={c.cape} d="M66 68C44 92 34 134 22 168 44 162 62 166 82 156L92 72Z" />}
      <g className="arm-b"><Limb d="M68 78 52 98 70 108" e="M66 106 71 108" c={c.dark} b={c.trim} w={14} /></g>
      <Limb d="M76 122 54 148 44 180" e="M47 170 43 184 52 184" c={c.dark} b={c.dark} w={17} /><Limb d="M90 122 110 148 106 180" e="M107 168 105 184 118 184" c={c.suit} b={c.trim} w={17} />
      <path {...S} fill={c.suit} d="M62 70C70 62 102 62 108 70L101 104 100 128C90 134 76 134 68 128L68 104Z" /><path {...S} fill={c.trim} d="M67 112H101V121H67Z" />{CHEST[h.id]}
      <g className="head"><circle {...S} cx="86" cy="44" r="20" fill={c.skin} />{h.img ? <><clipPath id={clip}><circle cx="88" cy="44" r="20" /></clipPath><image href={h.img} x="68" y="24" width="40" height="40" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} /><circle cx="88" cy="44" r="20" fill="none" stroke={O} strokeWidth="3" /></> : <>{!['ki', 'plan', 'wild'].includes(h.id) && EYES}{h.id !== 'esc' && MOUTH}</>}{HEAD[h.id](h.img)}</g>
      <g className="arm-f"><Limb d="M98 78 114 98 132 82" e="M127 87 133 81" c={c.suit} b={c.trim} w={14} />{PROP[h.id]}</g>
    </g></svg>
}
