// Pieces for phone screens and menus, so they match the TV:
//   <cc-block text="LOCKED IN" look="teal"></cc-block>   chunky lettering (height set by CSS)
//   <cc-char av="3" mood="cheer"></cc-char>              a character that blinks and reacts
//   <cc-art kind="mascot" pick="smile"></cc-art>         mascot, token or crown
import { INK, mix, css } from './pixel.js';
import { animal, character } from './cast.js';
import { block, blockWidth, HEIGHT } from './block.js';
import { mascot, token, crown } from './props.js';

function copy(el, art) {
  const cv = el.firstChild ?? el.appendChild(document.createElement('canvas'));
  cv.width = art.width; cv.height = art.height;
  cv.getContext('2d').drawImage(art, 0, 0);
}
const label = (el, text) => { el.setAttribute('role', 'img'); el.setAttribute('aria-label', text); };

customElements.define('cc-block', class extends HTMLElement {
  static observedAttributes = ['text', 'look'];
  attributeChangedCallback() { if (this.isConnected) this.draw(); }
  connectedCallback() { this.draw(); }
  draw() {
    const text = this.getAttribute('text') ?? '', k = 4, cv = this.firstChild ?? this.appendChild(document.createElement('canvas'));
    cv.width = blockWidth(text) * k; cv.height = (HEIGHT + 3) * k;
    block(cv.getContext('2d'), text, cv.width / 2, HEIGHT * k / 2, HEIGHT * k, this.getAttribute('look') ?? 'gold');
    label(this, text);
  }
});

customElements.define('cc-char', class extends HTMLElement {
  static observedAttributes = ['av', 'mood'];
  attributeChangedCallback() { if (this.isConnected) this.draw(); }
  connectedCallback() {
    this.draw();
    const blink = () => {
      this.timer = setTimeout(() => {
        this.draw('blink');
        this.timer = setTimeout(() => { this.draw(); blink(); }, 130);
      }, 2200 + Math.random() * 2600);
    };
    blink();
  }
  disconnectedCallback() { clearTimeout(this.timer); }
  draw(face) {
    const mood = this.getAttribute('mood') ?? 'idle', av = Number(this.getAttribute('av'));
    const calm = mood === 'idle' || mood === 'hold';
    const look = { cheer: 'happy', sad: 'sad', wow: 'wow', sleep: 'blink' }[mood] ?? 'open';
    copy(this, character(av, calm && face ? face : look, mood === 'cheer' || mood === 'hold' ? 'up' : 'rest'));
    label(this, animal(av).name);
  }
});

customElements.define('cc-art', class extends HTMLElement {
  connectedCallback() {
    const pick = this.getAttribute('pick');
    copy(this, { mascot: () => mascot(pick), token: () => token(Number(pick)), crown }[this.getAttribute('kind')]());
    this.setAttribute('aria-hidden', 'true');
  }
});

/** Bold color steps behind a phone screen. During a game, they're the player's own color. */
export function backdrop(color = 0x7A2396) {
  const n = 9, steps = Array.from({ length: n }, (_, i) => `${css(mix(color, INK, 0.78 - i * 0.085))} ${i / n * 100}% ${(i + 1) / n * 100}%`);
  document.documentElement.style.setProperty('--backdrop', `linear-gradient(${steps.join(',')})`);
  document.documentElement.style.setProperty('--mine', css(mix(color, 0xFFFFFF, 0.45)));
  document.documentElement.style.setProperty('--mine-side', css(mix(mix(color, 0xFFFFFF, 0.45), INK, 0.45)));
}
