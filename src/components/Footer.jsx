/**
 * Footer with original-prototype credit and compact keyboard tips.
 */

/**
 * Renders the site footer.
 */
export function Footer() {
  return (
    <footer className="site-footer">
      <p className="site-footer__credit">
        A React + Redux color-flow puzzle. Original 2019 prototype by Prasanga Dhakal.
      </p>
      <ul className="site-footer__keys" aria-label="Keyboard shortcuts">
        <li>
          <kbd>1</kbd>–<kbd>6</kbd> Charge species
        </li>
        <li>
          <kbd>U</kbd> Undo
        </li>
        <li>
          <kbd>H</kbd> Hint
        </li>
        <li>
          <kbd>R</kbd> Restart
        </li>
      </ul>
    </footer>
  );
}

export default Footer;
