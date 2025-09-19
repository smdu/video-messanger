import {io, Socket} from 'socket.io-client';
import {SOCKET_URL} from '../config';

export const SOCKET_ACTIONS = {
    JOIN: 'join',
    LEAVE: 'leave',
    SHARE_ROOMS: 'share-rooms',
    ADD_PEER: 'add-peer',
    ADD_PEER_ERROR: 'add-peer-error',
    REMOVE_PEER: 'remove-peer',
    RELAY_SDP: 'relay-sdp',
    RELAY_ICE: 'relay-ice',
    ICE_CANDIDATE: 'ice-candidate',
    SESSION_DESCRIPTION: 'session-description',
    VALIDATE_USERNAME: 'validate-username',
};

export const socket: Socket = io(SOCKET_URL, {
    transports: ['websocket'],
    reconnectionAttempts: Infinity,
    timeout: 10000,
    autoConnect: false,
});

socket.open();
