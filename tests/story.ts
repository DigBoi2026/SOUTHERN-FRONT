// A bare story mission for tests: nothing scripted, nothing to win. Units and supports shelved in skirmish still have to work in here.
import type { Mission } from '../src/sim/missiontypes';
export const story = (map = 'bigeast'): Mission => ({ id: 'test', title: 'Test', map, date: '', place: '', role: 'support', startRP: 9000, startCP: 99, allies: 0, enemies: 0, owners: [-1, -1, -1], limit: 6000, intro: [], goals: [{ id: 'g', text: '', kind: 'survive', seconds: 99999 }], events: [], outroWin: [], outroLose: [] });
