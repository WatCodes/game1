import { useState } from 'react';
import { useGame } from '../../store/gameStore';
import { backupInfo } from '../../store/save';
import { formatTime } from '../../engine/format';

/** Export / import / hard reset — lives at the bottom of the Ascend tab. */
export function DataControls() {
  const exportSaveString = useGame((s) => s.actions.exportSaveString);
  const importSaveString = useGame((s) => s.actions.importSaveString);
  const restoreFromBackup = useGame((s) => s.actions.restoreFromBackup);
  const hardReset = useGame((s) => s.actions.hardReset);
  const [field, setField] = useState('');
  const [armReset, setArmReset] = useState(false);
  const backup = backupInfo();

  const btn = 'btn px-2.5 pt-1.5 text-[13px]';

  return (
    <div className="card p-3">
      <h3 className="font-display text-[17px]">Save data</h3>
      <textarea
        className="mt-2 h-16 well w-full p-2 font-mono text-[12px] text-ink"
        placeholder="Paste a save string to import, or export to fill this box."
        value={field}
        onChange={(e) => setField(e.target.value)}
        aria-label="Save string"
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <button className={btn} onClick={() => setField(exportSaveString())}>
          Export
        </button>
        <button
          className={btn}
          onClick={() => {
            if (importSaveString(field)) setField('');
          }}
        >
          Import
        </button>
        {backup && (
          <button
            className={btn}
            title={`Backup from ${formatTime((Date.now() - backup.lastSaved) / 1000)} ago`}
            onClick={restoreFromBackup}
          >
            Restore backup
          </button>
        )}
        <span className="flex-1" />
        {armReset ? (
          <>
            <button className={`${btn} btn-terra`} onClick={() => { hardReset(); setArmReset(false); }}>
              Really reset
            </button>
            <button className={btn} onClick={() => setArmReset(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button className={btn} onClick={() => setArmReset(true)}>
            Hard reset
          </button>
        )}
      </div>
    </div>
  );
}
