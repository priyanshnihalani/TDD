import path from 'node:path';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

const songDef = protoLoader.loadSync(path.resolve(import.meta.dirname, '../proto/song.proto'));
const artistDef = protoLoader.loadSync(path.resolve(import.meta.dirname, '../proto/artist.proto'));

const songProto = grpc.loadPackageDefinition(songDef).song;
const artistProto = grpc.loadPackageDefinition(artistDef).artist;

export const songClient = new songProto.SongService(
    'localhost:50051',
    grpc.credentials.createInsecure()
);

export const artistClient = new artistProto.ArtistService(
    'localhost:50052',
    grpc.credentials.createInsecure()
);

export const callGrpc = (client, method, payload = {}) =>
  new Promise((resolve, reject) => {
    client[method](payload, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });