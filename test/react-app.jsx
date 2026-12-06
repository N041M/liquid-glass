import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useGlassOverPicture, useGlassRim } from '../react.js';
import { drawCard, paintStripes } from './fixtures.js';

const area = { position: 'relative', isolation: 'isolate', width: 600, height: 300, overflow: 'hidden' };
const glass = { position: 'absolute', border: '1px solid #fff4', background: 'rgba(150,150,150,.06)' };

function Picture({ aberration }) {
  const areaRef = useRef(), source = useRef(), bar = useRef(), round = useRef();
  const [, rerender] = useState(0);
  window.rerenderPicture = () => rerender((n) => n + 1);
  useGlassOverPicture({ area: areaRef, source, glass: [bar, round], aberration });
  return (
    <div ref={areaRef} id="react-area" style={area}>
      <canvas ref={(el) => { source.current = el; if (el) drawCard(el); }} width="1200" height="600" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1 }} />
      <div ref={bar} style={{ ...glass, left: 20, top: 20, width: 560, height: 60, borderRadius: 999 }} />
      <div ref={round} style={{ ...glass, left: 200, top: 120, width: 160, height: 160, borderRadius: '50%' }} />
    </div>
  );
}

function Rim({ colour }) {
  const element = useRef();
  const [, rerender] = useState(0);
  window.rerenderRim = () => rerender((n) => n + 1);
  window.drawRim = useGlassRim({ element, paint: paintStripes(colour) });
  return <div ref={element} id="react-rim" style={{ position: 'fixed', left: 20, top: 360, width: 560, height: 60, borderRadius: 30 }} />;
}

const App = ({ aberration, colour }) => <><Picture aberration={aberration} /><Rim colour={colour} /></>;

window.mount = (props) => {
  window.root = createRoot(document.getElementById('app'));
  window.root.render(<StrictMode><App {...props} /></StrictMode>);
};
window.update = (props) => window.root.render(<StrictMode><App {...props} /></StrictMode>);
window.unmount = () => window.root.unmount();
window.ready = true;
