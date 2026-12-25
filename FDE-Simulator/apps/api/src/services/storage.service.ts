import fs from 'node:fs';
import path from 'node:path';
import { EngagementSession, Mission } from '../types.js';
import { MISSIONS } from '../data/missions.js';

interface PersistedState {
  missions: Record<string, { status: Mission['status'] }>;
  sessions: Record<string, EngagementSession>;
  collections: Record<string, Record<string, unknown>>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'fde-simulator.json');

export class StorageService {
  private state: PersistedState;

  constructor() {
    this.state = this.load();
  }

  private load(): PersistedState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        return {
          missions: parsed.missions || {},
          sessions: parsed.sessions || {},
          collections: parsed.collections || {},
        };
      }
    } catch {
      // Corrupt or unreadable file — initialize fresh state
    }

    const initialMissions: Record<string, { status: Mission['status'] }> = {};
    for (const m of MISSIONS) {
      initialMissions[m.id] = { status: m.status };
    }
    return { missions: initialMissions, sessions: {}, collections: {} };
  }

  private save(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  getMissionStatus(missionId: string): Mission['status'] | undefined {
    return this.state.missions[missionId]?.status;
  }

  setMissionStatus(missionId: string, status: Mission['status']): void {
    this.state.missions[missionId] = { status };
    this.save();
  }

  listSessions(): EngagementSession[] {
    return Object.values(this.state.sessions).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  getSession(sessionId: string): EngagementSession | undefined {
    return this.state.sessions[sessionId];
  }

  getLatestSessionForMission(missionId: string): EngagementSession | undefined {
    return this.listSessions().find((s) => s.missionId === missionId);
  }

  saveSession(session: EngagementSession): void {
    this.state.sessions[session.id] = session;
    this.save();
  }

  getCollection<T>(name: string): Record<string, T> {
    if (!this.state.collections[name]) {
      this.state.collections[name] = {};
    }
    return this.state.collections[name] as Record<string, T>;
  }

  setCollectionItem<T>(name: string, key: string, value: T): void {
    if (!this.state.collections[name]) {
      this.state.collections[name] = {};
    }
    this.state.collections[name][key] = value;
    this.save();
  }

  resetAll(): void {
    const initialMissions: Record<string, { status: Mission['status'] }> = {};
    for (const m of MISSIONS) {
      initialMissions[m.id] = { status: 'not_started' };
    }
    this.state = { missions: initialMissions, sessions: {}, collections: {} };
    this.save();
  }
}

export const storageService = new StorageService();
