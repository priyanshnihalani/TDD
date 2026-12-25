import path from 'node:path';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

const PROTO_PATH = path.resolve(import.meta.dirname, '../../proto/song.proto');
const packageDef = protoLoader.loadSync(PROTO_PATH);
const songProto = grpc.loadPackageDefinition(packageDef).song;

const SONGS = [
    { id: 's1', title: 'Tum Hi Ho', duration: '4:22', artistId: 'a1' },
    { id: 's2', title: 'Channa Mereya', duration: '4:49', artistId: 'a1' },
    { id: 's3', title: 'Kesariya', duration: '4:28', artistId: 'a1' },
    { id: 's4', title: 'Sun Raha Hai', duration: '6:30', artistId: 'a2' },
    { id: 's5', title: 'Teri Meri', duration: '5:25', artistId: 'a2' },
    { id: 's6', title: 'Kal Ho Naa Ho', duration: '5:21', artistId: 'a3' },
    { id: 's7', title: 'Abhi Mujh Mein Kahin', duration: '6:04', artistId: 'a3' },
    { id: 's8', title: 'Kun Faya Kun', duration: '7:53', artistId: 'a4' },
];

function listSongs(call, callback) {
    console.log('🎵 [Songs Service] ListSongs called');
    callback(null, { songs: SONGS });
}

const server = new grpc.Server();
server.addService(songProto.SongService.service, { ListSongs: listSongs });

server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), () => {
  console.log('🚀 Songs gRPC Service running on port 50051');
});