import { useState } from "react";
import { IconButton, Tooltip } from "@radix-ui/themes";
import { Volume2, VolumeX } from "lucide-react";
import { isMuted, setMuted } from "../wrap/sound.ts";

export function useMuted() {
  const [muted, setMute] = useState(isMuted);
  return [
    muted,
    (m: boolean) => {
      setMuted(m);
      setMute(m);
    },
  ] as const;
}

// Paper and ribbon sounds, on or off.
export default function SoundToggle({ muted, onChange }: { muted: boolean; onChange: (muted: boolean) => void }) {
  const label = muted ? "Sound off" : "Sound on";
  return (
    <Tooltip content={label}>
      <IconButton variant="soft" color="gray" aria-label="Sound" aria-pressed={!muted} onClick={() => onChange(!muted)}>
        {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
      </IconButton>
    </Tooltip>
  );
}
