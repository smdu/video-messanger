import {useCallback, useEffect, useRef, useState} from 'react';
import useStateWithCallback from './useStateWithCallback';
import {SOCKET_ACTIONS, socket} from '../socket';
import {peerConfiguration} from '../config';

export const LOCAL_VIDEO = 'LOCAL_VIDEO';

interface PeerItem {
    peerId: string;
    username: string;
}

enum PeerStatus {
    NOTHING = 'nothing',
    WAITING = 'waiting-offer',
    JOINED = 'joined',
    ANSWERED = 'answered',
}

export default function useWebRTC(roomId: string) {
    const [clients, setClients] = useStateWithCallback<any>([]);
    const username = localStorage.getItem('username');
    const [errorMessage, setErrorMessage] = useState('');
    const [rooms, setRooms] = useState([]);

    const addNewClient = useCallback(
        (peer: PeerItem, cb: Function) => {
            setClients((clientList: any) => {
                const existPeer = clientList.find((p: PeerItem) => p.peerId === peer.peerId);
                if (!existPeer) {
                    return [...clientList, peer];
                }
                return clientList;
            }, cb);
        },
        [clients, setClients]
    );

    const peerConnections = useRef<any>({});
    const localMediaStream = useRef<any>(null);
    const peerMediaElements = useRef<any>({
        [LOCAL_VIDEO]: null,
    });

    useEffect(() => {
        socket.on(SOCKET_ACTIONS.SHARE_ROOMS, ({rooms}) => {
            setRooms(rooms);
        });
    }, []);

    // add peer
    useEffect(() => {
        socket.on(SOCKET_ACTIONS.ADD_PEER, async ({peerId, createOffer, username: peerUsername}) => {
            if (peerId in peerConnections.current) {
                return console.warn(`Пользователь ${peerId} уже в комнате ${roomId}`);
            }

            // create peer
            peerConnections.current[peerId] = new RTCPeerConnection(peerConfiguration);
            const pc: RTCPeerConnection = peerConnections.current[peerId];

            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    socket.emit(SOCKET_ACTIONS.RELAY_ICE, {
                        peerId,
                        peerStatus: PeerStatus.ANSWERED,
                        iceCandidate: event.candidate,
                    });
                }
            };

            pc.ontrack = (streams) => {
                addNewClient({peerId, username: peerUsername}, () => {
                    if (peerMediaElements.current[peerId]) {
                        peerMediaElements.current[peerId].srcObject = streams.streams[0];
                    }
                });
            };

            localMediaStream.current.getTracks().forEach((track: any) => {
                pc.addTrack(track, localMediaStream.current);
            });

            if (createOffer) {
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);

                socket.emit(SOCKET_ACTIONS.RELAY_SDP, {
                    peerId,
                    roomId,
                    peerStatus: PeerStatus.WAITING,
                    sessionDescription: offer,
                });
            }

            peerConnections.current[peerId] = pc;
        });

        socket.on(SOCKET_ACTIONS.ADD_PEER_ERROR, ({peerId, message}) => {
            // TODO: show error
            console.log('SOCKET_ACTIONS.ADD_PEER_ERROR', message);
        });

        return () => {
            socket.off(SOCKET_ACTIONS.ADD_PEER);
            socket.off(SOCKET_ACTIONS.ADD_PEER_ERROR);
        };
    }, []);

    // answer
    useEffect(() => {
        socket.on(
            SOCKET_ACTIONS.SESSION_DESCRIPTION,
            async ({peerId, sessionDescription: remoteSessionDescription}) => {
                const pc = peerConnections.current[peerId];
                await pc.setRemoteDescription(new RTCSessionDescription(remoteSessionDescription));

                if (remoteSessionDescription.type === 'offer') {
                    const answer = await pc.createAnswer();
                    await pc.setLocalDescription(answer);
                    socket.emit(SOCKET_ACTIONS.RELAY_SDP, {
                        peerId,
                        roomId,
                        sessionDescription: answer,
                    });
                }
            }
        );

        return () => {
            socket.off(SOCKET_ACTIONS.SESSION_DESCRIPTION);
        };
    }, []);

    // on ice
    useEffect(() => {
        socket.on(SOCKET_ACTIONS.ICE_CANDIDATE, ({peerId, iceCandidate}) => {
            peerConnections.current[peerId]?.addIceCandidate(new RTCIceCandidate(iceCandidate));
        });

        return () => {
            socket.off(SOCKET_ACTIONS.ICE_CANDIDATE);
        };
    }, []);

    // on leave
    useEffect(() => {
        socket.on(SOCKET_ACTIONS.REMOVE_PEER, ({peerId}) => {
            peerConnections.current[peerId]?.close();
            delete peerConnections.current[peerId];
            delete peerMediaElements.current[peerId];

            setClients((clientList: any[]) => {
                return clientList.filter((id: string) => id !== peerId);
            });
        });

        return () => {
            socket.off(SOCKET_ACTIONS.REMOVE_PEER);
        };
    }, []);

    // create media device
    useEffect(() => {
        const createUserMedia = async () => {
            setErrorMessage('');

            const userMedia = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: {
                    width: 854,
                    height: 480,
                },
            });

            localMediaStream.current = userMedia;

            const newClient: PeerItem = {
                peerId: LOCAL_VIDEO,
                username,
            };

            addNewClient(newClient, () => {
                const localVideoElement = peerMediaElements.current[LOCAL_VIDEO];
                if (localVideoElement) {
                    localVideoElement.muted = true;
                    localVideoElement.srcObject = userMedia;
                }
            });
        };

        createUserMedia()
            .then(() => {
                socket.emit(SOCKET_ACTIONS.JOIN, {
                    room: roomId,
                    peerStatus: 0,
                    username,
                });
            })
            .catch((error) => {
                console.error('Error creating user media', error);
                setErrorMessage('Устройство видеопередачи не доступно');
            });

        return () => {
            if (localMediaStream.current) {
                localMediaStream.current.getTracks().forEach((track: any) => {
                    track.stop();
                });
            }
            socket.emit(SOCKET_ACTIONS.LEAVE);
        };
    }, [roomId]);

    const provideMediaRef = useCallback((peer: PeerItem, ref: any) => {
        peerMediaElements.current[peer.peerId] = ref;
    }, []);

    return {
        clients,
        rooms,
        errorMessage,
        provideMediaRef,
    };
}
