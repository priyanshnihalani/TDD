import { MISSIONS } from '../data/missions.js';
import { Mission } from '../types.js';
import { storageService } from './storage.service.js';
import { missionGeneratorService } from './mission-generator.service.js';

export class MissionService {
  listMissions(filters?: { category?: string; difficulty?: string; search?: string }): Mission[] {
    const allMissions = [...MISSIONS, ...missionGeneratorService.listGeneratedMissions()];
    let list = allMissions.map((m) => ({
      ...m,
      status: storageService.getMissionStatus(m.id) ?? m.status,
    }));

    if (filters?.category && filters.category !== 'All') {
      list = list.filter((m) => m.category === filters.category);
    }
    if (filters?.difficulty && filters.difficulty !== 'All') {
      list = list.filter((m) => m.difficulty === filters.difficulty);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.businessScenario.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.architectureType.toLowerCase().includes(q)
      );
    }
    return list;
  }

  getMissionById(id: string): Mission | undefined {
    const found =
      MISSIONS.find((m) => m.id === id || m.slug === id) ||
      missionGeneratorService.getGeneratedMissionById(id);
    if (!found) return undefined;
    return {
      ...found,
      status: storageService.getMissionStatus(found.id) ?? found.status,
    };
  }

  updateMissionStatus(id: string, status: Mission['status']): Mission | undefined {
    const mission = this.getMissionById(id);
    if (!mission) return undefined;
    storageService.setMissionStatus(mission.id, status);
    return { ...mission, status };
  }
}

export const missionService = new MissionService();
