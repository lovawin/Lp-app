"use client";
import { useState } from "react";
import { useFeeConfig } from "@/hooks/useFeeConfig";
import styles from "./FeeAdmin.module.css";

export default function FeeAdmin() {
  const { settings, update } = useFeeConfig();
  const [open, setOpen] = useState(false);
  const [recipientInput, setRecipientInput] = useState(settings.recipient);
  const [bpsInput, setBpsInput] = useState(String(settings.bps));
  const [saved, setSaved] = useState(false);

  function save() {
    const bps = Math.min(1000, Math.max(0, Number(bpsInput) || 0));
    update({ recipient: recipientInput, bps, enabled: settings.enabled });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!open) {
    return (
      <button className={styles.toggleBtn} onClick={() => setOpen(true)}>
        ⚙ Fee Config
      </button>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.title}>Protocol Fee Settings</span>
        <button className={styles.close} onClick={() => setOpen(false)}>✕</button>
      </div>

      <div className={styles.row}>
        <label className={styles.label}>Fee Recipient Address</label>
        <input
          className={styles.input}
          value={recipientInput}
          onChange={e => setRecipientInput(e.target.value)}
          placeholder="0x..."
          spellCheck={false}
        />
      </div>

      <div className={styles.row}>
        <label className={styles.label}>
          Fee Rate (basis points)
          <span className={styles.hint}> — {(Number(bpsInput) / 100).toFixed(2)}%</span>
        </label>
        <div className={styles.sliderRow}>
          <input
            type="range"
            min={0}
            max={1000}
            step={10}
            value={bpsInput}
            onChange={e => setBpsInput(e.target.value)}
            className={styles.slider}
          />
          <input
            className={styles.bpsInput}
            value={bpsInput}
            onChange={e => setBpsInput(e.target.value)}
            type="number"
            min={0}
            max={1000}
          />
          <span className={styles.unit}>bps</span>
        </div>
        <div className={styles.presets}>
          {[0, 100, 200, 300, 500].map(v => (
            <button
              key={v}
              className={`${styles.preset} ${Number(bpsInput) === v ? styles.presetActive : ""}`}
              onClick={() => setBpsInput(String(v))}
            >
              {v === 0 ? "Off" : `${v / 100}%`}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.row}>
        <label className={styles.label}>Fee Collection</label>
        <div className={styles.toggleRow}>
          <button
            className={`${styles.toggleOpt} ${settings.enabled ? styles.toggleActive : ""}`}
            onClick={() => update({ enabled: true })}
          >
            Enabled
          </button>
          <button
            className={`${styles.toggleOpt} ${!settings.enabled ? styles.toggleActive : ""}`}
            onClick={() => update({ enabled: false })}
          >
            Disabled
          </button>
        </div>
      </div>

      <div className={styles.preview}>
        <span>On a $1,000 deposit:</span>
        <span className={styles.previewFee}>
          Fee = ${(1000 * Number(bpsInput) / 10000).toFixed(2)}
          → Net = ${(1000 - 1000 * Number(bpsInput) / 10000).toFixed(2)}
        </span>
      </div>

      <button className={saved ? styles.savedBtn : styles.saveBtn} onClick={save}>
        {saved ? "✓ Saved" : "Save Changes"}
      </button>
    </div>
  );
}
