import { useEffect } from 'react';

// Calls onOutside when the user clicks outside `ref` or presses Escape (only while active).
export default function useClickOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    function onPointer(e) {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    }
    function onKey(e) {
      if (e.key === 'Escape') onOutside();
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, onOutside, active]);
}
