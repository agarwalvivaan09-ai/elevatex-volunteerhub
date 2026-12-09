import { useState } from 'react';
import { isIos, useInstall } from '../lib/install';
import { Modal } from './ui';

/** Step-by-step help for browsers with no install dialog (iPhone, Firefox). */
function InstallSteps({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Install the Hub" onClose={onClose} footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}>
      {isIos() ? (
        <ol className="stack-sm">
          <li>Tap the <b>Share</b> button: the square with an arrow pointing up (in Safari at the bottom, in Chrome at the top right).</li>
          <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        </ol>
      ) : (
        <ol className="stack-sm">
          <li>Open your browser's menu (<b>⋮</b> or <b>⋯</b>).</li>
          <li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li>
        </ol>
      )}
      <p className="muted small">The Hub then opens from your home screen like any other app, and you stay signed in.</p>
    </Modal>
  );
}

/** `start` opens the browser's install dialog, or the steps where there is none. Render `steps` once. */
export function useInstallButton() {
  const { installed, available, install } = useInstall();
  const [showSteps, setShowSteps] = useState(false);
  return {
    installed,
    available,
    start: async () => { if (!(await install())) setShowSteps(true); },
    steps: showSteps ? <InstallSteps onClose={() => setShowSteps(false)} /> : null,
  };
}
