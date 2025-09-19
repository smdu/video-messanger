import {useState, useEffect} from 'react';
import {socket, SOCKET_ACTIONS} from '../../socket';
import {Link} from 'react-router';

export const Operator = () => {
    const [rooms, setRooms] = useState([]);

    useEffect(() => {
        socket.on(SOCKET_ACTIONS.SHARE_ROOMS, ({rooms}) => {
            console.log('rooms', rooms);

            setRooms(rooms);
        });
    }, []);

    return (
        <div className="sg-operator-view">
            <h1>Список звонков</h1>
            <ul>
                {rooms.map(({room, members}) => (
                    <li key={room}>
                        {members.length > 1 ? 'Идет разговор' : <Link to={`/room/${room}`}>Ожидает ответа</Link>}
                    </li>
                ))}
            </ul>
        </div>
    );
};
