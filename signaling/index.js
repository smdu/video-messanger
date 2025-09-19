const {createServer} = require('https');
const {readFileSync} = require('fs');
const express = require('express');
const socketIo = require('socket.io');
const {join} = require('path');

const PORT = 9090;

const key = readFileSync('cert.key');
const cert = readFileSync('cert.crt');

const app = express();
app.use(express.static(join(__dirname, '..', 'client')));

const server = createServer({cert, key}, app);
const io = socketIo(server);

// type Offer {
//     offerUsername: string;
//     offer: any;
//     offerIceCandidates: any[];
//     answerUsername: string;
//     answer: any;
//     answerIceCandidates: any[];
// }
// const offer = {
//     offerUsername: '',
//     offer: null,
//     offerIceCandidates: [],
//     answerUsername: '',
//     answer: null,
//     answerIceCandidates: [],
// };
const offers = [];
const socketConnections = [];

io.on('connection', (socket) => {
    console.log('connection::socket', socket.id);
    const username = socket.handshake.auth.username;
    const password = socket.handshake.auth.password;

    // check client password
    if (password !== '1234') {
        console.log('connection::socket', 'wrong password');
        socket.disconnect(true);
        return;
    }

    socketConnections.push({
        username,
        socketId: socket.id,
    });

    if (offers.length) {
        socket.emit('availableOffers', offers);
    }

    socket.on('newOffer', (offer) => {
        offers.push({
            offer: offer,
            offerUsername: username,
            offerIceCandidates: [],
            answer: null,
            answerUsername: '',
            answerIceCandidates: [],
        });

        socket.broadcast.emit('newOfferAwaiting', offers.slice(-1));
    });

    socket.on('newAnswer', (offerItem, callback) => {
        const socketToAnswer = socketConnections.find((s) => s.username === offerItem.offerUsername);
        if (!socketToAnswer) {
            console.log('answer', 'no socket to answer');
            return;
        }

        const offerToUpdate = offers.find((o) => o.offerUsername === offerItem.offerUsername);
        if (!offerToUpdate) {
            console.log('answer', 'no offer to update');
            return;
        }

        callback(offerToUpdate.offerIceCandidates);
        offerToUpdate.answer = offerItem.answer;
        offerToUpdate.answerUsername = username;

        socket.to(socketToAnswer.socketId).emit('answerResponse', offerToUpdate);
    });

    socket.on('sendIceCandidateToServer', (candidateItem) => {
        const {didIOffer, iceCandidate, iceUsername} = candidateItem;

        if (didIOffer) {
            const offerToUpdate = offers.find((o) => o.offerUsername === iceUsername);
            if (offerToUpdate) {
                offerToUpdate.offerIceCandidates.push(iceCandidate);

                if (offerToUpdate.answerUsername) {
                    const socketToSend = socketConnections.find((s) => s.username === offerToUpdate.answerUsername);
                    if (socketToSend) {
                        socket.to(socketToSend.socketId).emit('receivedIceCandidateFromServer', iceCandidate);
                    } else {
                        console.log('candidate', 'Ice candidate recieved but could not find answere');
                    }
                }
            }
        } else {
            const offerToUpdate = offers.find((o) => o.answerUsername === iceUsername);
            const socketToSend = socketConnections.find((s) => s.username === offerToUpdate.offerUsername);
            if (socketToSend) {
                socket.to(socketToSend.socketId).emit('receivedIceCandidateFromServer', iceCandidate);
            } else {
                console.log('candidate', 'Ice candidate recieved but could not find offerer');
            }
        }
    });

    // TODO: clear offers and socketConnections
    socket.on('disconnect', () => {
        console.log('disconnect::socket', socket.id);
        const removed = socketConnections.splice(
            socketConnections.findIndex((s) => s.socketId === socket.id),
            1
        );
        console.log('removed', removed[0].username);

        // offers.splice(
        //     offers.findIndex((o) => o.offerUsername === removed[0].username),
        //     1
        // );
    });
});

server.listen(PORT, () => {
    console.log(`Listening on port ${PORT}`);
});
