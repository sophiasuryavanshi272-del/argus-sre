import { describe, expect, it } from 'vitest';
import { getNodePalette, getWorkflowBadgeClass } from '../../src/constants/uiThemes';

describe('uiThemes palettes', () => {
  it('returns distinct accessible node palettes for every pipeline state across themes', () => {
    const states = ['ACTIVE', 'RUNNING', 'WATCHING', 'ALERT', 'FAILED', 'WAITING', 'DONE', 'IDLE'];
    for (const s of states) {
      const aurora = getNodePalette(s, true);
      const daylight = getNodePalette(s, false);
      expect(aurora.label).toBeTruthy();
      expect(daylight.label).toBeTruthy();
      expect(aurora.card).not.toBe(daylight.card);
    }
  });

  it('returns workflow badge classes for every workflow state', () => {
    const statuses = ['RUNNING', 'WATCHING', 'TRIGGERED', 'ADAPTING', 'DONE', 'STANDBY'];
    for (const st of statuses) {
      expect(getWorkflowBadgeClass(st, true)).toBeTruthy();
      expect(getWorkflowBadgeClass(st, false)).toBeTruthy();
    }
  });
});

