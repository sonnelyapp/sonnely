/** Volume restored by unmuting when no mute button or shortcut muted the sound */
export const DEFAULT_UNMUTE_VOLUME = 0.8

export type MuteToggle = {
  volume: number
  /** Volume from the moment mute was pressed, or null if the volume reached 0 another way */
  remembered: number | null
}

/** Mutes, remembering the volume at that moment, or unmutes to the remembered volume */
export function toggleMuteVolume(volume: number, remembered: number | null): MuteToggle {
  if (volume > 0) return { volume: 0, remembered: volume }
  return { volume: remembered !== null && remembered > 0 ? remembered : DEFAULT_UNMUTE_VOLUME, remembered: null }
}

/** Volume set by the slider or volume keys: reaching 0 this way forgets any remembered volume */
export function rememberedAfterVolumeChange(volume: number, remembered: number | null): number | null {
  return volume <= 0 ? null : remembered
}
