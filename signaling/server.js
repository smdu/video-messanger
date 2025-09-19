const {createServer} = require('https');
const {readFileSync} = require('fs');
const {join} = require('path');
const express = require('express');
const socketIo = require('socket.io');
const {version, validate} = require('uuid');

const PORT = process.env.PORT || 9090;

const key = readFileSync('cert.key');
const cert = readFileSync('cert.crt');
const clientPath = join(__dirname, '..', 'video-client', 'build');

const app = express();
app.use(express.static(clientPath));

const server = createServer({cert, key}, app);
const io = socketIo(server);

const ACTIONS = {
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

// enum PeerType {
//     OFFER = 'offer',
//     ANSWER = 'answer',
// }

const PeerStatus = {
    NOTHING: 'nothing',
    WAITING: 'waiting-offer',
    JOINED: 'joined',
    ANSWERED: 'answered',
};

const roomMembers = new Map();

function getClientRooms() {
    const {rooms} = io.sockets.adapter;
    const roomsKeys = Array.from(rooms.keys()).filter((roomId) => validate(roomId) && version(roomId) === 4);
    const roomInfo = [];
    roomMembers.forEach((members, roomId) => {
        if (roomsKeys.includes(roomId)) {
            roomInfo.push({
                room: roomId,
                members,
            });
        }
    });

    return roomInfo;
}

function shareRoomsInfo() {
    io.emit(ACTIONS.SHARE_ROOMS, {
        rooms: getClientRooms(),
    });
}

function validateUsername(username) {
    if (['oper1', 'oper2', 'oper3'].includes(username)) {
        return {
            username,
            type: 'operator',
        };
    }

    return {
        username,
        type: 'kiosk',
    };
}

io.on('connection', (socket) => {
    shareRoomsInfo();

    socket.on(ACTIONS.VALIDATE_USERNAME, (username) => {
        socket.emit(ACTIONS.VALIDATE_USERNAME, validateUsername(username));
    });

    socket.on(ACTIONS.SHARE_ROOMS, () => {
        shareRoomsInfo();
    });

    socket.on(ACTIONS.JOIN, (config) => {
        const {room: roomId} = config;
        const {rooms: joinedRooms} = socket;

        // save connection
        let currentRoom = roomMembers.get(roomId);
        if (!currentRoom) {
            currentRoom = [];
        }
        // if has pair return
        else if (currentRoom.length > 1) {
            socket.emit(ACTIONS.ADD_PEER_ERROR, {
                message: `Комната ${roomId} заполнена`,
            });
            shareRoomsInfo();
            return console.warn(`Комната ${roomId} заполнена`);
        }

        currentRoom.push({
            ...config,
            peerId: socket.id,
            peerStatus: PeerStatus.JOINED,
        });

        roomMembers.set(roomId, currentRoom);

        if (Array.from(joinedRooms).includes(roomId)) {
            return console.warn(`Уже в комнате ${roomId}`);
        }

        const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);

        clients.forEach((clientId) => {
            // Notify existing peer
            io.to(clientId).emit(ACTIONS.ADD_PEER, {
                peerId: socket.id,
                createOffer: false,
                username: config.username,
            });

            // Create offer
            socket.emit(ACTIONS.ADD_PEER, {
                peerId: clientId,
                createOffer: true,
            });
        });

        socket.join(roomId);
        shareRoomsInfo();
    });

    function leaveRoom() {
        const {rooms} = socket;

        Array.from(rooms)
            // LEAVE ONLY CLIENT CREATED ROOM
            .filter((roomId) => validate(roomId) && version(roomId) === 4)
            .forEach((roomId) => {
                const clients = Array.from(io.sockets.adapter.rooms.get(roomId) || []);

                clients.forEach((clientId) => {
                    io.to(clientId).emit(ACTIONS.REMOVE_PEER, {
                        peerId: socket.id,
                    });

                    socket.emit(ACTIONS.REMOVE_PEER, {
                        peerId: clientId,
                    });
                });

                socket.leave(roomId);
            });

        shareRoomsInfo();
    }

    socket.on(ACTIONS.LEAVE, leaveRoom);
    socket.on('disconnecting', leaveRoom);

    socket.on(ACTIONS.RELAY_SDP, ({peerId, roomId, username, peerStatus, sessionDescription}) => {
        const currentRoom = roomMembers.get(roomId);
        if (currentRoom) {
            const peer = currentRoom.find((p) => p.peerId === peerId);

            if (sessionDescription.type === 'offer') {
                peer.peerStatus = PeerStatus.WAITING;
            } else if (sessionDescription.type === 'answer') {
                peer.peerStatus = PeerStatus.ANSWERED;
            }
            const newRoomMembers = currentRoom.filter((p) => p.peerId !== peerId);
            roomMembers.set(roomId, [...newRoomMembers, peer]);
        }

        io.to(peerId).emit(ACTIONS.SESSION_DESCRIPTION, {
            peerId: socket.id,
            sessionDescription,
        });

        shareRoomsInfo();
    });

    socket.on(ACTIONS.RELAY_ICE, ({peerId, username, peerStatus, iceCandidate}) => {
        io.to(peerId).emit(ACTIONS.ICE_CANDIDATE, {
            peerId: socket.id,
            iceCandidate,
        });

        shareRoomsInfo();
    });
});

// app.get('*', (req, res) => {
//     res.sendFile(clientPath);
// });

server.listen(PORT, () => {
    console.log(`Listening on port ${PORT}`);
});
