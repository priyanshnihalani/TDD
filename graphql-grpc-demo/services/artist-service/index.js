import path from 'node:path';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

const PROTO_PATH = path.resolve(import.meta.dirname, '../../proto/artist.proto');
const packageDef = protoLoader.loadSync(PROTO_PATH);
const artistProto = grpc.loadPackageDefinition(packageDef).artist;

const ARTISTS = [
  { id: 'a1', name: 'Arijit Singh', genre: 'Romantic' },
  { id: 'a2', name: 'Shreya Ghoshal', genre: 'Classical / Pop' },
  { id: 'a3', name: 'Sonu Nigam', genre: 'Bollywood' },
  { id: 'a4', name: 'A.R. Rahman', genre: 'Sufi / Fusion' },
];

// Single fetch (will be hit N times in N+1 mode)
function getArtist(call, callback) {
  const { id } = call.request;
  console.log(`👤 [Artists Service] GetArtist(${id}) called`);
  const artist = ARTISTS.find((a) => a.id === id);
  callback(null, artist || { id, name: 'Unknown', genre: 'Unknown' });
}

// Batch fetch (will be hit ONCE by DataLoader)
function getArtistsByIds(call, callback) {
  const { ids } = call.request;
  console.log(`📦 [Artists Service] GetArtistsByIds([${ids.join(', ')}]) called`);
  const artists = ARTISTS.filter((a) => ids.includes(a.id));
  callback(null, { artists });
}

const server = new grpc.Server();
server.addService(artistProto.ArtistService.service, {
  GetArtist: getArtist,
  GetArtistsByIds: getArtistsByIds,
});

server.bindAsync('0.0.0.0:50052', grpc.ServerCredentials.createInsecure(), () => {
  console.log('🚀 Artists gRPC Service running on port 50052');
});