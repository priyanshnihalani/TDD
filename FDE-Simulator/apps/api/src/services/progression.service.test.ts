import { describe, expect, it } from 'vitest';
import { progressionService } from './progression.service.js';
import { storageService } from './storage.service.js';

describe('ProgressionService', () => {
  it('starts fresh users at Level 1 with only Foundation missions/scenarios and Business Owner unlocked', () => {
    storageService.resetAll();
    const state = progressionService.getProgression();

    expect(state.currentLevel).toBe(1);
    expect(state.level2Unlocked).toBe(false);
    expect(state.level3Unlocked).toBe(false);
    expect(state.unlockedPersonaIds).toEqual(['persona-business-owner']);
    expect(state.unlockedMissionIds).toContain('mission-knowledge-base-assistant');
    expect(state.unlockedMissionIds).not.toContain('mission-data-deletion-auditor');
  });

  it('supports toggling Unlock All mode for open exploration', () => {
    storageService.resetAll();
    const unlocked = progressionService.setUnlockAllMode(true);
    expect(unlocked.currentLevel).toBe(3);
    expect(unlocked.unlockedPersonaIds.length).toBe(4);

    const relocked = progressionService.setUnlockAllMode(false);
    expect(relocked.currentLevel).toBe(1);
  });
});
