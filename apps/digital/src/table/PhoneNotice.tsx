/** On a phone, says once that a larger screen is better. The table still works, scaled down. */
import { useEffect, useRef } from 'react';
import { isPhone } from './phone';

const SEEN = 'table-phone-ok';

export function PhoneNotice() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (isPhone(screen.width, screen.height) && !localStorage.getItem(SEEN) && !ref.current?.open)
      ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="phone-notice"
      aria-labelledby="phone-notice-title"
      onClose={() => localStorage.setItem(SEEN, '1')}
    >
      <h2 id="phone-notice-title">Best on a tablet or computer</h2>
      <p>The table fits on a phone, but everything is very small.</p>
      <form method="dialog">
        <button>Continue anyway</button>
      </form>
    </dialog>
  );
}
