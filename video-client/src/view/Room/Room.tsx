import {useNavigate, useParams} from 'react-router';
import useWebRTC, {LOCAL_VIDEO} from '../../hooks/useWebRTC';
import {SOCKET_ACTIONS, socket} from '../../socket';
import {useEffect, useState} from 'react';

export const Room = () => {
    const {id: roomId} = useParams();
    const {clients, errorMessage, provideMediaRef} = useWebRTC(roomId);
    const navigate = useNavigate();
    const [currentUsername, setCurrentUsername] = useState('');

    useEffect(() => {
        setCurrentUsername(localStorage.getItem('username'));
    }, []);

    useEffect(() => {
        socket.on(SOCKET_ACTIONS.REMOVE_PEER, () => navigate('/'));
    }, []);

    const leaveRoom = () => {
        socket.emit(SOCKET_ACTIONS.LEAVE, {roomId, peerId: socket.id});
        // navigate('/');
    };

    return (
        <div className="sg-room-view">
            {errorMessage ? (
                <div className="error">
                    <h1>{errorMessage}</h1>
                    <button onClick={() => navigate('/')}>Назад</button>
                </div>
            ) : (
                <div className="video-wrapper">
                    <button className="end-call" onClick={leaveRoom}>
                        Завершить
                    </button>
                    <div className="video-container">
                        {clients.map((client: any) => (
                            <div
                                className={`peer-video ${client.peerId === LOCAL_VIDEO ? 'local-video' : ''}`}
                                key={client.peerId}>
                                <h4>{client.username || currentUsername}</h4>
                                <video
                                    ref={(instance) => provideMediaRef(client, instance)}
                                    autoPlay
                                    playsInline
                                    width={'100%'}
                                    height={'100%'}
                                    muted={client.peerId === LOCAL_VIDEO}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
