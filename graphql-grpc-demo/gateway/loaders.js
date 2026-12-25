import DataLoader from 'dataloader';
import { artistClient, callGrpc } from './grpcClients.js';

export function createArtistLoader(counter) {
    return new DataLoader(async (artistIds) => {
        const { artists } = await callGrpc(artistClient, 'GetArtistsByIds', {
            ids: artistIds,
        });
        // DataLoader requires results in the EXACT same order as artistIds
        const artistMap = new Map(artists.map((a) => [a.id, a]));
        return artistIds.map((id) => artistMap.get(id) || null);
    });
}