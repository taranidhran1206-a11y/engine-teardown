// Hand-drawn side views, facing right. Ground is y=140, wheels are centred on y=104, one unit is 10 mm.
export const ART = {
  m4: {
    wheels: [109, 395], tail: [-4, 118], caliper: '#1c62b7',
    body: 'M6 110C2 99 1 85 4 74C5 65 7 56 12 47C28 42 45 40 62 38.5C88 25 118 10 156 4.5C192-.5 234 .5 262 9C290 18 314 30 334 40C374 41 414 44 446 51C460 54 470 58 475 63C479 74 480 88 479 100L476 116L470 121H437A42 42 0 0 0 353 121H152A43 43 0 0 0 66 121H22C13 119 8 116 6 110Z',
    paint: <>
        {/* carbon roof, then shoulder light, sill and lower air dam */}
        <path d="M98 21C122 9 152 3 186 1.6C222 0 250 4 268 12L262 14C238 7 214 6 186 7.4C152 9 126 15 104 25Z" fill="#17191b" />
        <path d="M8 64C70 56 150 55 230 56C300 57 370 59 424 64L424 67C370 63 300 61 230 60.500C150 59.500 70 61 6 69Z" fill="#fff" opacity=".28" />
        <path d="M60 92C160 84 270 86 356 96L356 100C270 91 160 90 60 98Z" fill="#000" opacity=".2" />
        <path d="M146 113H360V128H146ZM0 108H70V128H0ZM432 110H486V128H432Z" fill="#141618" />
        <path d="M468 62L482 60V92L470 92C467 82 467 72 468 62Z" fill="#101214" /><path d="M470.5 64V90M474 63V91" stroke="#4a4e52" strokeWidth="1.2" />
        <path d="M448 97L482 94V112H440Z" fill="#141618" /><path d="M8 88L40 92L36 106H4Z" fill="#141618" />
        
</>,
    over: <>      {/* glasshouse with the kink at the rear pillar */}
      <path d="M112 39C128 26 150 16 184 12.6C218 9.6 246 11 262 17C282 25 300 34 312 42C250 43 176 43 124 44C116 44 109 42 112 39Z" fill="url(#glass)" stroke="#0e1011" strokeWidth="1.6" />
      <path d="M196 11.6L206 43.4" stroke="#0e1011" strokeWidth="4.5" />
      <path d="M284 27L292 42" stroke="#0e1011" strokeWidth="2.4" />
      <path d="M262 14L268 12C294 22 314 33 332 42.5L318 42C300 32 282 22 262 14Z" fill="#23292e" />
      <path d="M62 39C80 29 96 22 104 20L110 22C100 28 88 35 78 40Z" fill="#23292e" />
      {/* mirror, door, handle, gill, badge */}
      <path d="M286 41C286 34 294 32 302 34C306 36 306 41 302 43Z" fill="var(--car)" stroke="#000" strokeOpacity=".4" />
      <path d="M196 44C194 66 197 90 205 111M310 44C318 62 320 88 316 111" fill="none" stroke="#000" strokeOpacity=".42" strokeWidth="1.3" />
      <path d="M212 60h22v3.4h-22z" fill="#000" opacity=".35" /><path d="M328 68L350 71L348 76L330 73Z" fill="#141618" />
      <path d="M336 41C376 43 412 47 440 55" fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="1.2" />
      {/* lamps, boot lip */}
      <path d="M428 58C442 58 456 60 466 64L465 72C452 72 438 68 428 62Z" fill="#eef4f8" stroke="#0e1011" strokeWidth="1.4" /><path d="M438 62L449 64.500M453 65L463 67" stroke="#5c9bd0" strokeWidth="2" />
      <path d="M8 60C18 55 34 54 48 55L46 61C32 61 18 64 6 69Z" fill="#a30d14" stroke="#0e1011" strokeWidth="1" /><path d="M10 48C26 42 44 40 62 38.5L58 42C42 43 26 45 13 49Z" fill="#141618" />
</>,
    bay: <><rect x="338" y="47" width="82" height="50" rx="5" fill="var(--hot)" fillOpacity=".28" stroke="var(--hot)" strokeWidth="2.4" /><path transform="translate(12 -2)" d="M340 84V64h9v-5h12v5h7v-3h9v3h8l7 7v13z" fill="none" stroke="var(--hot)" strokeWidth="2.2" /></>,
  },
  gt3: {
    wheels: [120, 366], tail: [6, 116], caliper: '#e9c51c',
    body: 'M16 117C9 108 8 92 12 78C16 70 24 65 34 61C62 50 92 34 126 24C160 13 196 11 226 12C256 13 280 24 304 38C314 44 324 49 334 52C352 52 372 54 392 58C416 62 440 70 454 80C465 88 469 98 468 108L462 121H408A42 42 0 0 0 324 121H163A43 43 0 0 0 77 121H22Z',
    paint: <><path d="M12 78C70 68 160 66 240 67C320 68 400 70 462 86L464 90C400 74 320 72 240 71C160 70 70 72 10 83Z" fill="#fff" opacity=".28" /><path d="M164 113H324V128H164ZM0 106H76V128H0Z" fill="#141618" /><path d="M410 108L472 100V126H404Z" fill="#141618" /><path d="M432 92L468 92L466 102L426 102Z" fill="#101214" /><path d="M164 78C172 72 184 70 192 72L186 92C178 92 168 88 164 78Z" fill="#101214" opacity=".85" /><path d="M30 63C60 51 92 35 124 25L132 27C104 38 78 52 60 62Z" fill="#1b1f23" /><path d="M8 74L44 68V73L8 80Z" fill="#c4141c" /><path d="M14 92H52L48 104H12Z" fill="#141618" /></>,
    over: <><path d="M134 50C152 33 186 21 220 20C248 20 262 25 278 33C294 41 306 47 316 52C250 55 190 55 144 54C137 54 132 53 134 50Z" fill="url(#glass)" stroke="#0e1011" strokeWidth="1.6" /><path d="M192 21L186 54" stroke="#0e1011" strokeWidth="4" /><path d="M268 14C292 24 314 40 332 51L320 52C300 40 282 28 262 20Z" fill="#23292e" /><path d="M282 50C282 43 290 41 298 43C302 45 302 50 298 52Z" fill="var(--car)" stroke="#000" strokeOpacity=".4" /><path d="M200 54C196 74 198 96 206 111M308 53C318 70 320 90 314 111" fill="none" stroke="#000" strokeOpacity=".42" strokeWidth="1.3" /><path d="M214 68h20v3.200h-20z" fill="#000" opacity=".35" /><path d="M336 52C372 54 410 62 440 74" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="1.2" /><ellipse cx="428" cy="72" rx="11" ry="8.500" transform="rotate(24 428 72)" fill="#eef4f8" stroke="#0e1011" strokeWidth="1.5" /><path d="M422 70h4M429 70h4M423 75h4M430 75h4" stroke="#7aa7c9" strokeWidth="2" /><path d="M40 62C30 46 30 34 40 27M58 56C46 42 46 32 54 26" fill="none" stroke="#141618" strokeWidth="3.200" /><path d="M-2 33C18 27 44 25 68 26L70 30C46 31 20 33 0 39Z" fill="#141618" /><path d="M-3 24L4 24L6 42L-1 42Z" fill="var(--car)" stroke="#000" strokeOpacity=".5" /></>,
    bay: <><rect x="14" y="64" width="76" height="44" rx="5" fill="var(--hot)" fillOpacity=".28" stroke="var(--hot)" strokeWidth="2.4" /><path transform="translate(-321.0 12.0)" d="M352 86V66h9v-5h12v5h7v-3h9v3h8l7 7v13z" fill="none" stroke="var(--hot)" strokeWidth="2.2" /></>,
  },
  f488: {
    wheels: [93, 358], tail: [4, 112], caliper: '#e9c51c',
    body: 'M14 116C8 106 7 90 11 74C14 65 24 60 40 57C66 53 92 46 118 35C146 24 172 19 204 18.500C232 18 252 24 274 36C292 46 306 53 322 58C342 57 366 58 390 63C420 70 446 82 461 96C467 103 468 112 465 121H400A42 42 0 0 0 316 121H136A43 43 0 0 0 50 121H20Z',
    paint: <><path d="M10 76C70 66 130 64 176 66C240 70 330 70 440 92L442 96C330 75 240 75 176 71C130 69 70 71 9 82Z" fill="#fff" opacity=".28" /><path d="M138 113H314V128H138ZM0 104H48V128H0Z" fill="#141618" /><path d="M402 112L470 110V128H398Z" fill="#141618" /><path d="M136 70C156 60 184 58 204 64C198 78 180 90 152 92C142 86 136 78 136 70Z" fill="#0f1113" /><path d="M138 77C160 72 182 71 201 72L198 76C180 76 160 77 141 81Z" fill="var(--car)" /><path d="M204 92C250 98 290 98 316 90L314 96C286 104 246 104 204 98Z" fill="#000" opacity=".22" /><path d="M40 58C70 52 96 44 120 34L170 24L176 30C140 40 108 52 84 60Z" fill="#1a1e22" /><circle cx="24" cy="70" r="6.500" fill="#b30d15" stroke="#0e1011" strokeWidth="1.5" /><path d="M10 88H46L42 102H10Z" fill="#141618" /></>,
    over: <><path d="M190 52C194 38 206 28 226 25C250 25 274 38 300 56C264 60 226 60 196 58C190 58 188 56 190 52Z" fill="url(#glass)" stroke="#0e1011" strokeWidth="1.6" /><path d="M244 21C274 32 300 48 320 58L306 58C284 44 262 32 238 25Z" fill="#23292e" /><path d="M274 55C274 48 282 46 290 49C294 51 294 55 290 57Z" fill="var(--car)" stroke="#000" strokeOpacity=".4" /><path d="M206 59C200 76 202 96 210 111M300 58C312 74 316 94 310 111" fill="none" stroke="#000" strokeOpacity=".42" strokeWidth="1.3" /><path d="M322 58C352 60 392 70 424 84" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="1.2" /><path d="M384 68C400 68 424 78 438 90L428 91C410 84 394 76 384 68Z" fill="#eef4f8" stroke="#0e1011" strokeWidth="1.4" /><path d="M396 73L418 83" stroke="#7aa7c9" strokeWidth="2" /><path d="M318 74l12 1.500-1 8-10-1z" fill="#f2c60e" /></>,
    bay: <><rect x="110" y="46" width="84" height="46" rx="5" fill="var(--hot)" fillOpacity=".28" stroke="var(--hot)" strokeWidth="2.4" /><path transform="translate(-221.0 -5.0)" d="M352 86V66h9v-5h12v5h7v-3h9v3h8l7 7v13z" fill="none" stroke="var(--hot)" strokeWidth="2.2" /></>,
  },
  huracan: {
    wheels: [100, 362], tail: [4, 104], caliper: '#e9a21c',
    body: 'M18 117L10 98L13 72L24 60L62 55L118 40C148 29 178 23 206 23C230 23 250 29 270 39L322 60L392 72L446 94L464 108L460 121H404A42 42 0 0 0 320 121H143A43 43 0 0 0 57 121H24Z',
    paint: <><path d="M12 80L130 66L250 74L444 96L440 100L250 79L130 71L11 86Z" fill="#fff" opacity=".26" /><path d="M146 113H318V128H146ZM0 104H54V128H0Z" fill="#141618" /><path d="M408 104L468 106V128H402Z" fill="#141618" /><path d="M148 66L186 60L204 78L190 94L160 92Z" fill="#0f1113" /><path d="M158 70L186 66L196 78" fill="none" stroke="var(--car)" strokeWidth="2.500" /><path d="M206 90L316 98L314 104L206 98Z" fill="#000" opacity=".24" /><path d="M62 55L118 40L176 27L184 32L132 46L96 58Z" fill="#1a1e22" /><path d="M92 46L98 57M108 42L114 53M124 38L130 48M140 34L146 43" stroke="#3a4046" strokeWidth="2.400" /><path d="M10 74L40 68L36 75L11 80Z" fill="#b30d15" /><path d="M11 88L52 86L46 102L13 104Z" fill="#141618" /></>,
    over: <><path d="M180 54L200 35C216 29 236 30 254 38L302 60L188 61Z" fill="url(#glass)" stroke="#0e1011" strokeWidth="1.6" strokeLinejoin="round" /><path d="M248 28L322 60L306 61L242 32Z" fill="#23292e" /><path d="M276 58L284 49L298 53L296 60Z" fill="var(--car)" stroke="#000" strokeOpacity=".4" /><path d="M200 61L206 88L214 111M302 60L316 84L312 111" fill="none" stroke="#000" strokeOpacity=".42" strokeWidth="1.3" /><path d="M324 60L392 74L438 94" fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="1.2" /><path d="M394 74L436 91L424 93L402 86Z" fill="#eef4f8" stroke="#0e1011" strokeWidth="1.4" strokeLinejoin="round" /><path d="M408 81l6 4-6 1M420 86l6 3-6 1" fill="none" stroke="#7aa7c9" strokeWidth="1.800" /></>,
    bay: <><rect x="112" y="46" width="86" height="46" rx="5" fill="var(--hot)" fillOpacity=".28" stroke="var(--hot)" strokeWidth="2.4" /><path transform="translate(-218.0 -5.0)" d="M352 86V66h9v-5h12v5h7v-3h9v3h8l7 7v13z" fill="none" stroke="var(--hot)" strokeWidth="2.2" /></>,
  },
}
