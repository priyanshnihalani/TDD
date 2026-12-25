import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { songClient, artistClient, callGrpc } from './grpcClients.js';
import { createArtistLoader } from './loaders.js';

const typeDefs = `#graphql
  type Artist {
    id: ID!
    name: String!
    genre: String!
  }

  type Song {
    id: ID!
    title: String!
    duration: String!
    artist: Artist!
  }

  type Query {
    songs(useBatching: Boolean = true): [Song!]!
  }
`;

const resolvers = {
  Query: {
    songs: async (_, { useBatching }, context) => {
      context.useBatching = useBatching;
      const { songs } = await callGrpc(songClient, 'ListSongs', {});
      return songs;
    },
  },

  Song: {
    artist: async (song, _, context) => {
      if (context.useBatching) {
        return context.artistLoader.load(song.artistId);
      }
      return callGrpc(artistClient, 'GetArtist', { id: song.artistId });
    },
  },
};

const server = new ApolloServer({ typeDefs, resolvers });

const { url } = await startStandaloneServer(server, {
  listen: { port: 4000 },
  context: async () => ({
    artistLoader: createArtistLoader(),
  }),
});

console.log(`🚀 GraphQL Gateway ready at ${url}`);