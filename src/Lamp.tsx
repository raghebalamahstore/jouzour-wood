import { useEffect, useRef, useState } from 'react';
import type { LampScene } from './lampScene';
import type { Text } from './text';

// People who asked for less movement or less data keep the picture
function quiet() {
  const connection = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return (
    Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
    Boolean(connection?.saveData) ||
    /2g/.test(connection?.effectiveType ?? '')
  );
}

// The burnt block lamp, on its own page. First a picture, then the same lamp in 3D, which lights up by itself
export function Lamp({ t }: { t: Text }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<LampScene | null>(null);
  // Off at first, so people see it light up. Without 3D it is simply on
  const [on, setOn] = useState(quiet);

  useEffect(() => {
    const element = canvas.current;
    if (!element || quiet()) return;
    let current = true;
    let made: LampScene | undefined;
    let timer = 0;
    // On slow internet the picture is enough
    const late = setTimeout(() => {
      current = false;
      setOn(true);
    }, 8000);
    import('./lampScene')
      .then(({ startLamp }) => {
        clearTimeout(late);
        if (!current) return;
        made = startLamp({
          canvas: element,
          onTap: () => setOn((before) => !before),
          onLost: () => setScene(null),
        });
        setScene(made);
        timer = window.setTimeout(() => {
          setOn(true);
          made?.turn();
        }, 700);
      })
      // The picture is still there
      .catch(() => setOn(true));
    return () => {
      current = false;
      clearTimeout(late);
      clearTimeout(timer);
      made?.stop();
      setScene(null);
    };
  }, []);
  useEffect(() => scene?.light(on), [scene, on]);

  return (
    <div className={`wall ${on ? 'lit' : ''}`}>
      <div className="relative mx-auto aspect-square w-full max-w-lg">
        <img
          src={on ? '/lamp-on.webp' : '/lamp-off.webp'}
          width="900"
          height="900"
          alt={scene ? '' : t.lampLabel}
          className={`absolute inset-0 size-full ${scene ? 'invisible' : ''}`}
        />
        <canvas
          ref={canvas}
          role="img"
          aria-label={t.lampLabel}
          aria-hidden={!scene}
          className={`absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing ${scene ? '' : 'invisible'}`}
        />
      </div>
      <div className="flex flex-col items-center gap-1 pb-6">
        <button type="button" className="button second bg-page!  hover:bg-main!" onClick={() => setOn(!on)}>
          {on ? t.lightOff : t.lightOn}
        </button>
        <p className={`text-sm text-quiet ${scene ? '' : 'invisible'}`}>{t.turn}</p>
      </div>
    </div>
  );
}
