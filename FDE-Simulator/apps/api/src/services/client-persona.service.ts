import { CLIENT_PERSONAS } from '../data/personas.js';
import { ClientPersona } from '../types.js';

export class ClientPersonaService {
  listPersonas(): ClientPersona[] {
    return CLIENT_PERSONAS;
  }

  getPersonaById(id: string): ClientPersona | undefined {
    return CLIENT_PERSONAS.find((p) => p.id === id);
  }
}

export const clientPersonaService = new ClientPersonaService();
