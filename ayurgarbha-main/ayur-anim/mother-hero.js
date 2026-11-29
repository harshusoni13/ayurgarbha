/* AyurGarbha — MotherHero (Phase 1: month 1)
 * Vanilla JS + inline SVG. Usage: MotherHero.mount(element, { month: 1 })
 */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function dust(count) {
    var out = '';
    for (var i = 0; i < count; i++) {
      var x = 30 + Math.random() * 340;
      var y = 120 + Math.random() * 380;
      var r = (1.2 + Math.random() * 2.4).toFixed(1);
      var t = (5 + Math.random() * 5).toFixed(2) + 's';
      var d = (-Math.random() * 10).toFixed(2) + 's';
      var dx = Math.round(-25 + Math.random() * 50) + 'px';
      out += '<circle class="aa-dust" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) +
        '" r="' + r + '" style="--t:' + t + ';--d:' + d + ';--dx:' + dx + '"/>';
    }
    return out;
  }

  function babyBubble() {
    return '' +
      '<g class="aa-bubble">' +
        '<g class="aa-bubble-dots">' +
          '<circle class="aa-bubble-dot" cx="236" cy="128" r="4" fill="#FFFDF8"/>' +
          '<circle class="aa-bubble-dot" cx="252" cy="108" r="6" fill="#FFFDF8"/>' +
          '<circle class="aa-bubble-dot" cx="270" cy="86" r="8" fill="#FFFDF8"/>' +
        '</g>' +
        // cloud
        '<g fill="#FFFDF8">' +
          '<circle cx="300" cy="62" r="32"/>' +
          '<circle cx="332" cy="50" r="30"/>' +
          '<circle cx="358" cy="72" r="26"/>' +
          '<circle cx="330" cy="88" r="30"/>' +
          '<circle cx="294" cy="88" r="22"/>' +
        '</g>' +
        // womb (fetus-ref style): peach ring, coral fill, cream baby
        '<circle cx="328" cy="68" r="27" fill="var(--aa-womb-ring)"/>' +
        '<circle cx="328" cy="68" r="21" fill="var(--aa-womb)"/>' +
        '<g class="aa-baby">' +
          // curled body
          '<path d="M322 70 Q312 74 314 84 Q317 92 327 90 Q337 87 336 78 Q335 72 330 70 Z" fill="var(--aa-baby)"/>' +
          // head
          '<circle cx="330" cy="62" r="9" fill="var(--aa-baby)"/>' +
          // tucked arm & leg lines
          '<path d="M324 76 Q322 82 327 84" fill="none" stroke="var(--aa-womb)" stroke-width="1.3" stroke-linecap="round"/>' +
          '<path d="M318 86 Q324 82 331 85" fill="none" stroke="var(--aa-womb)" stroke-width="1.3" stroke-linecap="round"/>' +
          // closed eye
          '<path d="M332 61 Q334.5 59 337 61" fill="none" stroke="var(--aa-womb)" stroke-width="1.2" stroke-linecap="round"/>' +
          // cord
          '<path d="M322 84 Q316 88 315 80" fill="none" stroke="var(--aa-womb-ring)" stroke-width="1.6" stroke-linecap="round"/>' +
        '</g>' +
      '</g>';
  }

  function motherMonth1() {
    return '' +
      // soft backdrop
      '<circle cx="178" cy="330" r="160" fill="#EEF5EF"/>' +

      '<g class="aa-breathe">' +
        // hair bun (behind head)
        '<circle cx="140" cy="136" r="25" fill="var(--aa-hair)"/>' +
        // swaying strands from the bun and temple
        '<g class="aa-strands" fill="none" stroke="var(--aa-hair)" stroke-width="2.6" stroke-linecap="round">' +
          '<path class="aa-strand" d="M134 156 Q124 178 132 200"/>' +
          '<path class="aa-strand" d="M146 158 Q142 176 148 190"/>' +
          '<path class="aa-strand" d="M207 140 Q216 155 209 170"/>' +
        '</g>' +

        // neck
        '<path d="M166 196 L190 196 L192 250 L164 250 Z" fill="var(--aa-skin-shade)"/>' +

        // dress — slim, flat belly (month 1)
        '<path d="M140 255 Q176 238 212 252 Q232 262 230 300 Q226 340 232 380 L240 520 L110 520 L118 380 Q112 320 122 282 Q127 262 140 255 Z" fill="var(--aa-dress)"/>' +
        // neckline
        '<path d="M160 247 Q178 262 196 247" fill="none" stroke="var(--aa-dress-shade)" stroke-width="3" stroke-linecap="round"/>' +
        // waist tie
        '<path d="M120 372 Q176 384 233 372 L234 384 Q176 396 119 384 Z" fill="var(--aa-dress-shade)"/>' +

        // head
        '<ellipse cx="182" cy="168" rx="38" ry="44" fill="var(--aa-skin)"/>' +
        // nose
        '<path d="M217 158 Q229 174 218 181 Z" fill="var(--aa-skin)"/>' +
        // ear
        '<ellipse cx="165" cy="174" rx="7" ry="10" fill="var(--aa-skin-shade)"/>' +
        // hair cap
        '<path d="M214 142 Q204 112 172 116 Q140 120 139 160 Q139 192 160 208 Q154 178 168 160 Q188 148 214 142 Z" fill="var(--aa-hair)"/>' +

        // happy face: closed curved eye, blush, smile
        '<path d="M194 166 Q201 159 208 166" fill="none" stroke="var(--aa-hair)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M195 163 L192 160" fill="none" stroke="var(--aa-hair)" stroke-width="1.6" stroke-linecap="round"/>' +
        '<ellipse class="aa-blush" cx="199" cy="182" rx="9" ry="5" fill="var(--aa-blush)"/>' +
        '<path d="M205 191 Q212 197 219 189" fill="none" stroke="var(--aa-skin-deep)" stroke-width="2.4" stroke-linecap="round"/>' +

        // front arm: sleeve + forearm + hand on flat belly
        '<g class="aa-hand">' +
          '<path d="M194 282 Q190 322 200 346 L224 354" fill="none" stroke="var(--aa-skin)" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<ellipse cx="229" cy="352" rx="10" ry="14" fill="var(--aa-skin)"/>' +
          '<path d="M226 344 L234 344 M226 351 L235 351 M226 358 L233 358" stroke="var(--aa-skin-shade)" stroke-width="1.3" stroke-linecap="round"/>' +
        '</g>' +
        '<ellipse cx="195" cy="276" rx="20" ry="24" fill="var(--aa-dress-shade)"/>' +
      '</g>';
  }

  function build(month) {
    return '<svg xmlns="' + NS + '" viewBox="0 0 400 520" role="img" ' +
      'aria-label="Happy mother at month ' + month + ' with a hand on her belly, dreaming of her baby">' +
      '<rect width="400" height="520" fill="var(--aa-bg)"/>' +
      motherMonth1() +
      '<g class="aa-dust-layer">' + dust(22) + '</g>' +
      babyBubble() +
      '</svg>';
  }

  function mount(el, opts) {
    if (!el) return null;
    var month = (opts && opts.month) || 1;
    el.classList.add('aa-hero');
    el.setAttribute('data-month', month);
    el.innerHTML = build(month);
    return el;
  }

  window.MotherHero = { mount: mount };
})();
